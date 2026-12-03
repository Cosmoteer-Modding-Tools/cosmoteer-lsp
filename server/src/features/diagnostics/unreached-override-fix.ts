import { CancellationToken } from 'vscode-languageserver';
import {
    AbstractNode,
    AbstractNodeDocument,
    descendants,
    GroupNode,
    isDocumentNode,
    isGroupNode,
    ValueNode,
} from '../../core/ast/ast';
import { stripReferenceWhitespace } from '../../document/reference-path';
import { documentSourceOf } from '../../document/reference-location';
import { memberOrInherited, resolveReference } from '../../semantics/effective-member';
import { inheritanceBaseIndexDeclaring } from '../../semantics/inheritance-resolver';
import { navigate, relativeReferenceScope } from '../../semantics/navigate-reference';
import { memberPathOf } from '../../semantics/node-path';
import { getStartOfAstNode, parseText } from '../../utils/ast.utils';
import { FileTree, isFile } from '../../workspace/cosmoteer-workspace.service';
import { perfCount } from '../../utils/perf-counters';
import { normalizeUri } from '../../utils/uri-path';
import { referenceNodesOf } from '../navigation/reference-nodes';
import { lineEndingOf } from '../refactor/command-host';
import { memberSpanOf } from '../refactor/shared-base/member-record';
import { memberIndentAt } from './required-field-insert';

/** One inherited reader to write into the group that overrides what it reads. */
export interface ReaderCopy {
    /** The reader as the finding names it, such as `Stats/ThrusterForce`. */
    readonly name: string;
    /** The inheriting group of this document the copy is written into. */
    readonly container: GroupNode;
    /** Set when the reader sits one level down, such as `Stats` of `Stats/ThrusterForce`. The copy
     *  is then wrapped in `Stats : ^/N/Stats { … }` so the rest of the base's `Stats` stays. */
    readonly wrapper?: string;
    /** The member of the base to copy, in the base file. */
    readonly copied: AbstractNode;
}

/** A byte-offset insertion into the document. */
export interface Insertion {
    readonly start: number;
    readonly end: number;
    readonly newText: string;
}

/** The keys a reference reads, for the member its path names and for where that member leads. */
export type ReadKeys = readonly [string | undefined, string | undefined];

/**
 * The identity a reference target is compared by: its file and its member path.
 *
 * @param node the target.
 * @returns the key, or undefined when the node has no member path to compare.
 */
export const targetKeyOf = (node: AbstractNode): string | undefined => {
    const path = memberPathOf(node).segments;
    return path ? `${normalizeUri(getStartOfAstNode(node).uri)}#${path.join('/').toLowerCase()}` : undefined;
};

/**
 * What a reference reads: the member its path names, and where that member leads once an alias
 * value (`Alias = &Other`) is followed. Both matter, because an inheritor overriding either one is
 * not seen by a plain path. A whole-file target is no member and answers nothing.
 *
 * @param reference the reference.
 * @param token cancels the resolution.
 * @returns the named member and the final target, each undefined when it cannot be resolved.
 */
export const resolveReadTargets = async (
    reference: ValueNode,
    token: CancellationToken
): Promise<{ declared: AbstractNode | undefined; final: AbstractNode | undefined }> => {
    perfCount('unreached.resolve');
    const path = stripReferenceWhitespace(String(reference.valueType.value));
    const uri = getStartOfAstNode(reference).uri;
    const asMember = (found: unknown): AbstractNode | undefined =>
        found && !isFile(found as FileTree) ? (found as AbstractNode) : undefined;
    const final = asMember(await navigate(path, reference, uri, token).catch(() => null));

    // The path minus its last name, read without following the member the last name lands on. The
    // parser stores every reference with its leading `&`, an inheritance entry written without one
    // included.
    const segments = path.slice(1).split('/');
    const last = segments.pop()!;
    const container =
        segments.length > 0
            ? asMember(await navigate(`&${segments.join('/')}`, reference, uri, token).catch(() => null))
            : relativeReferenceScope(path, reference);
    const declared =
        isGroupNode(container) || isDocumentNode(container)
            ? await memberOrInherited(container as GroupNode, last, token).catch(() => undefined)
            : undefined;
    return { declared, final };
};

/**
 * The text a parsed document came from: the text in hand for the document being validated, and the
 * recorded parse text for any other.
 *
 * @param root the parsed document.
 * @param document the document being validated.
 * @param text that document's source.
 * @returns the text, or undefined when the parse did not record it.
 */
export const sourceTextOf = (
    root: AbstractNodeDocument,
    document: AbstractNodeDocument,
    text: string
): string | undefined => (root === document ? text : documentSourceOf(root));

/**
 * How many group and list levels a node sits inside, which is how many indent units its line carries
 * in a file indented the usual way.
 *
 * @param node the node, which has to belong to a parsed document.
 * @returns the nesting depth, 0 for a member of the file root.
 */
const depthOf = (node: AbstractNode): number => {
    let depth = 0;
    for (let parent = node.parent; !isDocumentNode(parent); parent = parent!.parent) depth++;
    return depth;
};

/**
 * The indent unit a file uses, read off one member's line: a tab when the line is indented with tabs,
 * otherwise the line's spaces divided by how deep the member sits.
 *
 * @param indent the leading whitespace of the member's line.
 * @param depth how many levels the member sits inside.
 * @returns the unit, or undefined when the line does not tell.
 */
const unitOf = (indent: string, depth: number): string | undefined => {
    if (indent.includes('\t')) return '\t';
    return indent.length > 0 && indent.length % depth === 0 ? indent.slice(0, indent.length / depth) : undefined;
};

/**
 * The leading whitespace of a copied line, below the member it belongs to, rewritten from the base
 * file's indent unit into the target file's: each tab and each run of the base's unit of spaces is
 * one level. Spaces that make up no whole level are kept as written.
 *
 * @param line the line with the base member's own indent already removed.
 * @param from the base file's indent unit.
 * @param to the target file's indent unit.
 * @returns the line with its leading whitespace rewritten.
 */
const reindented = (line: string, from: string, to: string): string => {
    const lead = /^[ \t]*/.exec(line)![0];
    const tabs = lead.split('\t').length - 1;
    const spaces = lead.length - tabs;
    const width = from === '\t' ? 0 : from.length;
    const levels = tabs + (width > 0 ? Math.floor(spaces / width) : 0);
    const kept = width > 0 ? spaces % width : spaces;
    return to.repeat(levels) + ' '.repeat(kept) + line.slice(lead.length);
};

/**
 * The text of a base member, cut from the text its file was parsed from and re-indented to sit at
 * `indent`. Cutting from the parsed text rather than from disk means the copy is exactly what the
 * offsets describe, unsaved edits of an open base included. A member with no span, or whose parsed
 * text is not known, comes out empty, which the proof of the copy then refuses.
 *
 * @param copied the member in the base.
 * @param source the text the base was parsed from.
 * @param indent the leading whitespace of the line it is written on.
 * @param unit the target file's indent unit.
 * @param lineEnding the line ending of the file it is written into.
 * @returns the text.
 */
const copiedText = (copied: AbstractNode, source: string, indent: string, unit: string, lineEnding: string): string => {
    const span = memberSpanOf(copied);
    if (!span) return '';
    const baseIndent = memberIndentAt(source, span.start);
    const [first, ...rest] = source.slice(span.start, span.end).split(/\r?\n/);
    const below = rest.map((line) => (line.startsWith(baseIndent) ? line.slice(baseIndent.length) : line.trimStart()));
    // A member at the file root carries no indent to measure, so the block's own shallowest
    // space-indented line stands in for one level.
    const shallowest = Math.min(...below.map((line) => /^ */.exec(line)![0].length).filter((width) => width > 0));
    const from = unitOf(baseIndent, depthOf(copied)) ?? (Number.isFinite(shallowest) ? ' '.repeat(shallowest) : '\t');
    return [first, ...below.map((line) => indent + reindented(line, from, unit))].join(lineEnding);
};

/** One copied member in the text an insertion writes, by its offset there. */
interface Chunk {
    readonly start: number;
    readonly copy: ReaderCopy;
}

/**
 * Writes the given readers into the groups they belong to.
 *
 * @param document the document holding the override.
 * @param text the document's source.
 * @param copies the readers to write.
 * @param token cancels the base index lookups.
 * @returns one insertion per group, with where each copy starts in its text, or undefined when a
 * group cannot be written into.
 */
const written = async (
    document: AbstractNodeDocument,
    text: string,
    copies: readonly ReaderCopy[],
    token: CancellationToken
): Promise<Array<Insertion & { readonly chunks: Chunk[] }> | undefined> => {
    const lineEnding = lineEndingOf(text);
    const insertions: Array<Insertion & { readonly chunks: Chunk[] }> = [];

    for (const container of new Set(copies.map((copy) => copy.container))) {
        const last = container.elements
            .map(memberSpanOf)
            .filter((span): span is { start: number; end: number } => span !== undefined)
            .at(-1);
        // A group written on one line, left open, or with nothing in it to line up with, is left to
        // the author.
        const groupEnd = container.position.end;
        if (!last || !text.slice(last.end, groupEnd).includes('\n')) return undefined;
        const indent = memberIndentAt(text, last.start);
        // The members of the group sit one level deeper than the group itself.
        const unit = unitOf(indent, depthOf(container) + 1) ?? '\t';

        let newText = '';
        const chunks: Chunk[] = [];
        const write = (copy: ReaderCopy, at: string): void => {
            const source = sourceTextOf(getStartOfAstNode(copy.copied), document, text) ?? '';
            newText += lineEnding + at;
            chunks.push({ start: newText.length, copy });
            newText += copiedText(copy.copied, source, at, unit, lineEnding);
        };
        const mine = copies.filter((copy) => copy.container === container);
        for (const copy of mine) if (!copy.wrapper) write(copy, indent);
        for (const wrapper of new Set(mine.flatMap((copy) => (copy.wrapper ? [copy.wrapper] : [])))) {
            const index = await inheritanceBaseIndexDeclaring(container, wrapper, resolveReference, token);
            if (index === undefined) return undefined;
            newText += `${lineEnding}${indent}${wrapper} : ^/${index}/${wrapper}${lineEnding}${indent}{`;
            for (const copy of mine) if (copy.wrapper === wrapper) write(copy, indent + unit);
            newText += `${lineEnding}${indent}}`;
        }
        insertions.push({ start: last.end, end: last.end, newText, chunks });
    }
    return insertions;
};

/**
 * Whether one reader's copy reads what it should. The edited file is parsed again, the copied member
 * is found there by its offset, and every reference in it is resolved in its new place. Each has to
 * land on the declarations `expectedKeysOf` names for the same reference in the base.
 *
 * @param document the document holding the override.
 * @param text that document's source.
 * @param copy the reader to write.
 * @param expectedKeysOf the {@link targetKeyOf} pair a reference of the base's copy should read once
 * copied.
 * @param token cancels the resolution.
 * @returns true when the copy can be written and reads what it should.
 */
const readsTheOverride = async (
    document: AbstractNodeDocument,
    text: string,
    copy: ReaderCopy,
    expectedKeysOf: (reference: ValueNode, copy: ReaderCopy) => Promise<ReadKeys>,
    token: CancellationToken
): Promise<boolean> => {
    const [insertion] = (await written(document, text, [copy], token)) ?? [];
    if (!insertion) return false;
    const edited = text.slice(0, insertion.start) + insertion.newText + text.slice(insertion.start);
    const reparsed = parseText(edited, document.uri);
    const at = insertion.start + insertion.chunks[0].start;
    const node = [...descendants(reparsed)].find((candidate) => memberSpanOf(candidate)?.start === at);
    const placed = [...referenceNodesOf(node)];
    const original = [...referenceNodesOf(copy.copied)];
    if (placed.length !== original.length) return false;
    for (let index = 0; index < placed.length; index++) {
        const expected = await expectedKeysOf(original[index], copy);
        const { declared, final } = await resolveReadTargets(placed[index], token);
        const got = [declared, final].map((target) => (target ? targetKeyOf(target) : undefined));
        if (got[0] !== expected[0] || got[1] !== expected[1]) return false;
    }
    return true;
};

/**
 * The quick fix for an override inherited members never see: each of them is copied from the base
 * into the group that overrides, where its plain `&` paths now resolve against that group.
 *
 * A reader is only copied when the copy provably means what the author wants (see
 * {@link readsTheOverride}): the overriding group's declaration where the group writes one, the
 * base's otherwise, both for the member the path names and for where it leads. A reader whose copy
 * would read anything else, such as a constant only the base file declares, is left out.
 *
 * @param document the document holding the override.
 * @param text that document's source.
 * @param copies the readers to write, in the order they are listed.
 * @param expectedKeysOf the {@link targetKeyOf} pair a reference of the base's copy should read once
 * copied.
 * @param token cancels the resolution.
 * @returns the readers that could be copied and the insertions writing them, or undefined for none.
 */
export const overrideReadersFix = async (
    document: AbstractNodeDocument,
    text: string,
    copies: readonly ReaderCopy[],
    expectedKeysOf: (reference: ValueNode, copy: ReaderCopy) => Promise<ReadKeys>,
    token: CancellationToken
): Promise<{ copies: ReaderCopy[]; insertions: Insertion[] } | undefined> => {
    const safe: ReaderCopy[] = [];
    for (const copy of copies) {
        if (await readsTheOverride(document, text, copy, expectedKeysOf, token)) safe.push(copy);
    }
    if (safe.length === 0) return undefined;
    // Each copy was written on its own already, so writing them together cannot fail.
    const insertions = (await written(document, text, safe, token))!;
    return { copies: safe, insertions: insertions.map(({ start, end, newText }) => ({ start, end, newText })) };
};
