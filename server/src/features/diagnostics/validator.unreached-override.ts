import { CancellationToken } from 'vscode-languageserver';
import * as l10n from '@vscode/l10n';
import {
    AbstractNode,
    AbstractNodeDocument,
    GroupNode,
    isAssignmentNode,
    isGroupNode,
    isListNode,
    ValueNode,
} from '../../core/ast/ast';
import { flattenGroup } from '../../semantics/effective-group';
import { memberPathOf } from '../../semantics/node-path';
import { memberNameOf, memberValueOf } from '../../document/reference-resolver';
import { filePathToUri, stripReferenceWhitespace } from '../../document/reference-path';
import { writeRefusalFor } from '../../mod/write-gate';
import { getStartOfAstNode } from '../../utils/ast.utils';
import { normalizeUri, uriToFsPath } from '../../utils/uri-path';
import { referenceNodesOf } from '../navigation/reference-nodes';
import {
    overrideReadersFix,
    ReadKeys,
    ReaderCopy,
    resolveReadTargets,
    sourceTextOf,
    targetKeyOf,
} from './unreached-override-fix';
import { ValidationError, ValidationErrorData } from './validator';

/** One base-file rewrite of the `virtualize` fix. */
type VirtualChange = NonNullable<ValidationErrorData['virtualize']>['changes'][number];

/** How many readers one finding names before it says "and N more". */
const MAX_NAMED_READERS = 3;

/** A base group of a frame, keyed for the "does the target sit under it" test. */
interface BaseKey {
    readonly uri: string;
    readonly path: string[];
    readonly fileName: string;
}

/** One group on the walk, with the bases it inherits. */
interface Frame {
    readonly container: GroupNode;
    readonly bases: readonly BaseKey[];
}

/** A reader together with the walk it was met on, which its copy is judged against. */
interface Reader extends ReaderCopy {
    readonly frames: readonly Frame[];
}

const sameSegment = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/**
 * Whether `prefix` addresses an ancestor of (or the same node as) `path`, names compared the way
 * the game compares them.
 *
 * @param prefix the shorter path.
 * @param path the longer path.
 * @returns true when `prefix` is where `path` starts.
 */
const startsWithPath = (prefix: readonly string[], path: readonly string[]): boolean =>
    path.slice(0, prefix.length).join('/').toLowerCase() === prefix.join('/').toLowerCase();

/**
 * The declaration a group writes itself at `path`, every hop down to it included.
 *
 * @param group the group to read from.
 * @param path the member names to follow.
 * @param token cancels the inheritance walk.
 * @returns the declaring node when the whole path is written locally, else undefined.
 */
const localDeclarationAt = async (
    group: GroupNode,
    path: readonly string[],
    token: CancellationToken
): Promise<AbstractNode | undefined> => {
    let current: AbstractNode = group;
    for (const segment of path) {
        if (!isGroupNode(current)) return undefined;
        const member = (await flattenGroup(current, token)).members.find((entry) => sameSegment(entry.name, segment));
        if (!member || member.origin.hop !== 0 || member.origin.injected) return undefined;
        current = member.value ?? member.origin.node;
    }
    return current;
};

/**
 * The element that declares a member value in its container: the group or list itself, or the
 * assignment binding a scalar.
 *
 * @param value the member's value.
 * @returns the declaring element, or undefined when no element of the container holds it.
 */
const declaringElementOf = (value: AbstractNode): AbstractNode | undefined =>
    (value.parent as GroupNode).elements.find((element) => memberValueOf(element) === value);

/**
 * Where a finding on a declaration is underlined: a group's name rather than its whole body, and a
 * scalar's whole `Name = value` rather than its value alone.
 *
 * @param node the declaring node.
 * @returns the node to anchor the finding on.
 */
const anchorOf = (node: AbstractNode): AbstractNode =>
    (node as GroupNode).identifier ?? declaringElementOf(node) ?? node;

/**
 * Whole-document pass for an override the base never sees. A plain reference (`&~/Part/X`,
 * `&../X`) is resolved in the file and group it is written in, so when a part inherits its `Stats`
 * from a base and overrides `X`, the inherited stat still reads the base's `X`. The game shows the
 * old number and nothing says why. Only `&:/` paths follow the inheritor, and a base in the game's
 * own data cannot be rewritten to use one, so the finding sits on the override and asks for the
 * reader to be overridden as well.
 *
 * Every group is walked through its effective members. Every reference inside an inherited member
 * is resolved where it is written, and when its target sits under one of the group's bases and the
 * group writes its own declaration at the same path, the override is flagged. A target inside a list
 * is judged by the list holding it, since an element can only be named by its index.
 *
 * Each finding carries a quick fix copying the readers into the overriding group, limited to the
 * readers whose copy provably reads the override (see `unreached-override-fix.ts`). It is never part
 * of the file-wide fix-all, since a base reading its own value can be what the author meant. When
 * the base is the author's own, a second fix rewrites its references to the `:` form instead.
 *
 * @param document the parsed document to validate.
 * @param text that document's source, which the quick fix is written against.
 * @param cancellationToken cancels the walk and the base-file reads.
 * @returns one finding per override, naming the inherited members that do not see it.
 */
export const validateUnreachedOverrides = async (
    document: AbstractNodeDocument,
    text: string,
    cancellationToken: CancellationToken
): Promise<ValidationError[]> => {
    const readers = new Map<
        AbstractNode,
        {
            target: string;
            names: Set<string>;
            files: Set<string>;
            copies: Map<string, Reader>;
            virtual: Map<number, VirtualChange>;
            unvirtual: boolean;
        }
    >();
    const targets = new Map<
        AbstractNode,
        Promise<{ declared: AbstractNode | undefined; final: AbstractNode | undefined }>
    >();
    const ownUri = normalizeUri(document.uri);

    const targetsOf = (reference: ValueNode) => {
        let found = targets.get(reference);
        if (!found) targets.set(reference, (found = resolveReadTargets(reference, cancellationToken)));
        return found;
    };

    /**
     * The bases of an inheriting group, split into the ones whose members are read and the ancestors
     * of the group itself. A group inheriting one of its own ancestors (the `:~{ … }` entries of a
     * builtin ship list) inherits its own siblings along with it, and nothing reads those copies.
     *
     * @param container the inheriting group.
     * @param bases the bases its flattening folded in.
     * @returns the bases to read, and the member paths of the ancestors among them.
     */
    const basesOf = (
        container: GroupNode,
        bases: readonly { node: AbstractNode }[]
    ): { keys: BaseKey[]; ancestors: string[][] } => {
        const lexical: string[][] = [];
        for (let node = container.parent; node; node = node.parent) {
            const path = memberPathOf(node).segments;
            if (path) lexical.push(path);
        }
        const keys: BaseKey[] = [];
        const ancestors: string[][] = [];
        for (const { node } of bases) {
            const path = memberPathOf(node).segments;
            if (!path) continue;
            const uri = getStartOfAstNode(node).uri;
            const key = normalizeUri(uri);
            if (key === ownUri && lexical.some((own) => own.length === path.length && startsWithPath(own, path))) {
                ancestors.push(path);
            } else {
                keys.push({ uri: key, path, fileName: uri.split(/[\\/]/).pop()! });
            }
        }
        return { keys, ancestors };
    };

    /**
     * The declaration an inheriting group writes over a target one of its bases holds. A target with
     * no member path of its own, an element of a list, is judged by the nearest node holding it that
     * has one.
     *
     * @param target the node a reference reads, in the base.
     * @param frames the groups the reference was met under, outermost first.
     * @returns the overriding declaration with where it was found, or undefined when no base holds it.
     */
    const place = async (target: AbstractNode, frames: readonly Frame[]) => {
        let held = target;
        let targetPath = memberPathOf(held).segments;
        while (!targetPath) {
            held = held.parent!;
            targetPath = memberPathOf(held).segments;
        }
        const targetUri = normalizeUri(getStartOfAstNode(target).uri);
        // The innermost inheriting group whose base holds the target is the one that overrides it.
        for (let index = frames.length - 1; index >= 0; index--) {
            const base = frames[index].bases.find(
                (key) =>
                    key.uri === targetUri && key.path.length < targetPath.length && startsWithPath(key.path, targetPath)
            );
            if (!base) continue;
            const relative = targetPath.slice(base.path.length);
            const local = await localDeclarationAt(frames[index].container, relative, cancellationToken);
            return { local, relative, base, index, exact: held === target };
        }
        return undefined;
    };

    /**
     * The rewrite making a base reference read each inheritor's own value: its path written from the
     * file root with a `:` after the base, `&~/Part/:/ThrusterForce`, which the game follows to the
     * most-derived inheritor of `Part`, in a value and in an inheritance list alike. Offered only in a
     * base file the author may write, and only where the path's own member is what was overridden,
     * since a reference reaching the override through an alias needs the alias rewritten instead.
     *
     * @param reference the reference in the base.
     * @param base the base holding what it reads.
     * @param relative the member path of that target under the base.
     * @returns the rewrite, or undefined when the reference is not one this form can fix.
     */
    const virtualChange = (
        reference: ValueNode,
        base: BaseKey,
        relative: readonly string[]
    ): VirtualChange | undefined => {
        const root = getStartOfAstNode(reference);
        if (base.path.length === 0 || normalizeUri(root.uri) !== base.uri) return undefined;
        if (writeRefusalFor(uriToFsPath(root.uri))) return undefined;
        const source = sourceTextOf(root, document, text) ?? '';
        const { start } = reference.position;
        const stored = stripReferenceWhitespace(String(reference.valueType.value));
        // The parser stores an inheritance entry written without its `&` with one, so both spellings
        // are what the file may hold. A reference closing a parenthesized operand has the `)` inside
        // its span, so the span is narrowed back to the reference as written before anything is
        // replaced.
        const spellings = [stored, stored.slice(1)];
        let end = reference.position.end;
        while (end > start && !spellings.includes(stripReferenceWhitespace(source.slice(start, end)))) end--;
        if (end === start) return undefined;
        const newText = `&~/${[...base.path, ':', ...relative].join('/')}`;
        return { uri: filePathToUri(root.uri), start, end, oldText: source.slice(start, end), newText };
    };

    const check = async (reference: ValueNode, reader: ReaderCopy, frames: readonly Frame[]): Promise<void> => {
        // A `:` path follows the inheritor already, which is the fix rather than the problem.
        if (/(^&|\/):\//.test(String(reference.valueType.value))) return;
        const { declared, final } = await targetsOf(reference);
        for (const target of new Set([declared, final])) {
            if (!target) continue;
            const placed = await place(target, frames);
            if (!placed?.local) continue;
            // The reader is named from the group holding the override, so a reader inside the
            // part's own `Stats : ^/0/Stats` reads `Stats/ThrusterForce` rather than `ThrusterForce`.
            const between = frames.slice(placed.index + 1).flatMap((frame) => memberNameOf(frame.container) ?? []);
            const shown: Reader = { ...reader, name: [...between, reader.name].join('/'), frames };
            const written = memberPathOf(placed.local).segments;
            const entry = readers.get(placed.local) ?? {
                target: (written?.slice(-placed.relative.length) ?? placed.relative).join('/'),
                names: new Set(),
                files: new Set(),
                copies: new Map(),
                virtual: new Map(),
                unvirtual: false,
            };
            const change =
                target === declared && placed.exact
                    ? virtualChange(reference, placed.base, placed.relative)
                    : undefined;
            if (change) entry.virtual.set(change.start, change);
            else entry.unvirtual = true;
            entry.names.add(shown.name);
            entry.files.add(placed.base.fileName);
            entry.copies.set(shown.name, shown);
            readers.set(placed.local, entry);
        }
    };

    const expectedKeysOf = async (reference: ValueNode, copy: ReaderCopy): Promise<ReadKeys> => {
        const { frames } = copy as Reader;
        const { declared, final } = await targetsOf(reference);
        const keyOf = async (target: AbstractNode | undefined) =>
            target ? targetKeyOf((await place(target, frames))?.local ?? target) : undefined;
        return [await keyOf(declared), await keyOf(final)];
    };

    const walkFrame = async (container: GroupNode, outer: readonly Frame[]): Promise<void> => {
        const flattened = await flattenGroup(container, cancellationToken);
        const { keys, ancestors } = basesOf(container, flattened.bases);
        const frames = [...outer, { container, bases: keys }];
        for (const member of flattened.members) {
            if (cancellationToken.isCancellationRequested) return;
            // A member a mod manifest merges in is written in another file, so it is not this one's.
            if (member.origin.injected) continue;
            const value = member.value;
            if (!member.origin.inherited) {
                await visit(value, frames);
                continue;
            }
            if (!value) continue;
            const fromAncestor =
                normalizeUri(member.origin.uri) === ownUri &&
                ancestors.some((ancestor) => startsWithPath(ancestor, memberPathOf(value).segments ?? []));
            if (fromAncestor) continue;
            // Readers are named one level down, so a finding says `Stats/ThrusterForce` rather than
            // the whole `Stats`, and such a reader is copied wrapped in its group. Anything else is
            // named and copied whole.
            const whole: ReaderCopy = { name: member.name, container, copied: declaringElementOf(value)! };
            const parts: Array<[ReaderCopy, AbstractNode]> = isGroupNode(value)
                ? [
                      ...(value.inheritance ?? []).map((base): [ReaderCopy, AbstractNode] => [whole, base]),
                      ...value.elements.map((element): [ReaderCopy, AbstractNode] => {
                          const name = memberNameOf(element);
                          return [
                              name
                                  ? { name: `${member.name}/${name}`, container, wrapper: member.name, copied: element }
                                  : whole,
                              element,
                          ];
                      }),
                  ]
                : [[whole, value]];
            for (const [reader, part] of parts) {
                for (const reference of referenceNodesOf(part)) await check(reference, reader, frames);
            }
        }
    };

    const visit = async (node: AbstractNode | null, outer: readonly Frame[]): Promise<void> => {
        if (isGroupNode(node)) return walkFrame(node, outer);
        if (isAssignmentNode(node)) return visit(node.right, outer);
        if (isListNode(node)) for (const child of node.elements) await visit(child, outer);
    };
    for (const element of document.elements) await visit(element, []);

    const fixFor = async (
        copies: Map<string, Reader>,
        virtual: Map<number, VirtualChange>,
        unvirtual: boolean,
        files: Set<string>
    ): Promise<Pick<ValidationError, 'data'>> => {
        const data: ValidationErrorData = {};
        const fix = await overrideReadersFix(document, text, [...copies.values()], expectedKeysOf, cancellationToken);
        if (fix) {
            const title = l10n.t('Override {0} here', fix.copies.map((copy) => copy.name).join(', '));
            data.rewrite = { title, edits: fix.insertions, manual: true };
        }
        // Rewriting only some of the readers would leave the finding standing, so the base-file fix
        // is offered only when it covers every one of them.
        if (!unvirtual) {
            const title = l10n.t("Make {0} read each inheritor's own value through '&:/'", [...files].join(', '));
            data.virtualize = { title, changes: [...virtual.values()] };
        }
        return data.rewrite || data.virtualize ? { data } : {};
    };

    const errors: ValidationError[] = [];
    for (const [node, { target, names, files, copies, virtual, unvirtual }] of readers) {
        const more = names.size - MAX_NAMED_READERS;
        const listed =
            [...names].slice(0, MAX_NAMED_READERS).join(', ') + (more > 0 ? l10n.t(' and {0} more', more) : '');
        errors.push({
            message: l10n.t(
                "Overriding '{0}' does not reach {1}, inherited from {2}: a plain '&' path reads the file it is written in, so it still sees the base's '{0}'. Override {1} here as well.",
                target,
                listed,
                [...files].join(', ')
            ),
            node: anchorOf(node),
            severity: 'information',
            ...(await fixFor(copies, virtual, unvirtual, files)),
        });
    }
    return errors;
};
