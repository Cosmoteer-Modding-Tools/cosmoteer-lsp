import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { writeRules } from './unreached-override.helpers';
import { join } from 'path';
import { afterAll, describe, expect, it } from 'vitest';
import { CancellationToken } from 'vscode-languageserver';
import { parseText } from '../../../src/utils/ast.utils';
import { noteDocumentSource } from '../../../src/document/reference-location';
import { AssignmentNode, GroupNode } from '../../../src/core/ast/ast';
import { overrideReadersFix, ReaderCopy, targetKeyOf } from '../../../src/features/diagnostics/unreached-override-fix';
import { validateUnreachedOverrides } from '../../../src/features/diagnostics/validator.unreached-override';

const dir = mkdtempSync(join(tmpdir(), 'unreached-override-fix-')).replace(/\\/g, '/');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

writeRules(
    `${dir}/thruster.rules`,
    `OVERCLOCK { FACTOR = 2 }
Part
{
\tThrusterForce = 300
\tComponents
\t{
\t\tThruster
\t\t{
\t\t\tForce = &~/Part/ThrusterForce
\t\t}
\t}
\tStats
\t{
\t\tThrusterForce = &~/Part/ThrusterForce
\t\tBoosted = (&~/Part/ThrusterForce) * (&~/OVERCLOCK/FACTOR)
\t}
}
`
);

/**
 * Runs the pass over a child file and applies the fix its finding carries.
 *
 * @param text the child file's source.
 * @returns the fix's title and the edited source, or undefined when no fix was offered.
 */
const applyFix = async (text: string): Promise<{ title: string; text: string } | undefined> => {
    const fsPath = `${dir}/child.rules`;
    writeRules(fsPath, text);
    const errors = await validateUnreachedOverrides(parseText(text, fsPath), text, CancellationToken.None);
    const rewrite = errors[0]?.data?.rewrite;
    if (!rewrite) return undefined;
    expect(rewrite.manual).toBe(true);
    let edited = text;
    for (const edit of [...rewrite.edits].sort((a, b) => b.start - a.start)) {
        edited = edited.slice(0, edit.start) + edit.newText + edited.slice(edit.end);
    }
    return { title: rewrite.title, text: edited };
};

describe('the quick fix for an override inherited members never see', () => {
    it('copies each reader into the overriding part, keeping the rest of the inherited group', async () => {
        const fix = await applyFix(`Part : <thruster.rules>/Part
{
\tThrusterForce = 500
}
`);
        expect(fix?.text).toBe(`Part : <thruster.rules>/Part
{
\tThrusterForce = 500
\tComponents : ^/0/Components
\t{
\t\tThruster
\t\t{
\t\t\tForce = &~/Part/ThrusterForce
\t\t}
\t}
\tStats : ^/0/Stats
\t{
\t\tThrusterForce = &~/Part/ThrusterForce
\t}
}
`);
    });

    it('leaves the copied readers with nothing left to flag', async () => {
        const fix = await applyFix(`Part : <thruster.rules>/Part
{
\tThrusterForce = 500
}
`);
        const fsPath = `${dir}/child.rules`;
        writeRules(fsPath, fix!.text);
        const errors = await validateUnreachedOverrides(
            parseText(fix!.text, fsPath),
            fix!.text,
            CancellationToken.None
        );
        // Boosted still reads the base, and its copy would read a constant this file does not have.
        expect(errors.map((error) => error.message).join('\n')).not.toMatch(
            /Components\/Thruster|Stats\/ThrusterForce/
        );
    });

    it('is not offered when a copy would read something the part does not have', async () => {
        // Stats/Boosted reads ~/OVERCLOCK/FACTOR, which only the base file declares.
        writeRules(
            `${dir}/boost.rules`,
            `OVERCLOCK { FACTOR = 2 }
Part
{
\tThrusterForce = 300
\tStats
\t{
\t\tBoosted = (&~/Part/ThrusterForce) * (&~/OVERCLOCK/FACTOR)
\t}
}
`
        );
        expect(
            await applyFix(`Part : <boost.rules>/Part
{
\tThrusterForce = 500
}
`)
        ).toBeUndefined();
    });

    it('is offered to every group inheriting the same sibling', async () => {
        const text = `Part
{
\tComponents
\t{
\t\tProvider
\t\t{
\t\t\tBuffType = Base
\t\t\tChainsFromBuffType = &BuffType
\t\t}
\t\tA : ~/Part/Components/Provider
\t\t{
\t\t\tBuffType = One
\t\t}
\t\tB : ~/Part/Components/Provider
\t\t{
\t\t\tBuffType = Two
\t\t}
\t}
}
`;
        const fsPath = `${dir}/siblings.rules`;
        writeRules(fsPath, text);
        const errors = await validateUnreachedOverrides(parseText(text, fsPath), text, CancellationToken.None);
        expect(errors.map((error) => error.data?.rewrite?.edits[0].newText)).toEqual([
            '\n\t\t\tChainsFromBuffType = &BuffType',
            '\n\t\t\tChainsFromBuffType = &BuffType',
        ]);
    });

    it('leaves out a reader whose copy would still lead through the base', async () => {
        // Stats/A reads Alias, which the part does not override, so a copy still reads the base's
        // `Alias = &Other` and never reaches the part's Other. Alias itself copies fine.
        writeRules(
            `${dir}/alias.rules`,
            `Part
{
\tOther = 7
\tAlias = &Other
\tStats
\t{
\t\tA = &~/Part/Alias
\t}
}
`
        );
        expect(
            (
                await applyFix(`Part : <alias.rules>/Part
{
	Other = 9
}
`)
            )?.title
        ).toBe('Override Alias here');
    });
});

describe('how the copy is written', () => {
    /**
     * The first finding's copy edits for a child file.
     *
     * @param text the child file's source.
     * @param name the child file's name in the scratch folder.
     * @returns the rewrite payload, or undefined when none was offered.
     */
    const rewriteFor = async (text: string, name = 'child.rules') => {
        const fsPath = `${dir}/${name}`;
        writeRules(fsPath, text);
        const errors = await validateUnreachedOverrides(parseText(text, fsPath), text, CancellationToken.None);
        expect(errors.length).toBeGreaterThan(0);
        return errors[0].data?.rewrite;
    };

    /**
     * Applies a rewrite payload to a text, back to front.
     *
     * @param text the source.
     * @param edits the insertions.
     * @returns the edited source.
     */
    const applied = (text: string, edits: ReadonlyArray<{ start: number; end: number; newText: string }>): string =>
        [...edits]
            .sort((a, b) => b.start - a.start)
            .reduce((out, edit) => out.slice(0, edit.start) + edit.newText + out.slice(edit.end), text);

    it('is not offered for a part written on one line', async () => {
        expect(await rewriteFor(`Part : <thruster.rules>/Part { ThrusterForce = 500 }\n`)).toBeUndefined();
    });

    it('writes the line endings the file uses', async () => {
        const text = `Part : <thruster.rules>/Part\r\n{\r\n\tThrusterForce = 500\r\n}\r\n`;
        const rewrite = await rewriteFor(text);
        expect(applied(text, rewrite!.edits)).toBe(
            'Part : <thruster.rules>/Part\r\n{\r\n\tThrusterForce = 500\r\n' +
                '\tComponents : ^/0/Components\r\n\t{\r\n\t\tThruster\r\n\t\t{\r\n\t\t\tForce = &~/Part/ThrusterForce\r\n\t\t}\r\n\t}\r\n' +
                '\tStats : ^/0/Stats\r\n\t{\r\n\t\tThrusterForce = &~/Part/ThrusterForce\r\n\t}\r\n}\r\n'
        );
    });

    it('indents with spaces in a file indented with spaces', async () => {
        const text = `Part : <thruster.rules>/Part\n{\n  ThrusterForce = 500\n}\n`;
        const rewrite = await rewriteFor(text);
        expect(applied(text, rewrite!.edits)).toBe(
            'Part : <thruster.rules>/Part\n{\n  ThrusterForce = 500\n' +
                '  Components : ^/0/Components\n  {\n    Thruster\n    {\n      Force = &~/Part/ThrusterForce\n    }\n  }\n' +
                '  Stats : ^/0/Stats\n  {\n    ThrusterForce = &~/Part/ThrusterForce\n  }\n}\n'
        );
    });

    it('names the base that supplies the group when the part has several', async () => {
        writeRules(`${dir}/size.rules`, `Part\n{\n\tSize = 1\n}\n`);
        const text = `Part : <size.rules>/Part, <thruster.rules>/Part\n{\n\tThrusterForce = 500\n}\n`;
        const rewrite = await rewriteFor(text);
        const written = applied(text, rewrite!.edits);
        expect(written).toContain('\tStats : ^/1/Stats\n');
        expect(written).toContain('\tComponents : ^/1/Components\n');
    });

    it('writes into each group that inherits a reader', async () => {
        // The part writes its own Components, so the component is copied into that group, wrapped in
        // its own name, and the stat into the part.
        const text = `Part : <thruster.rules>/Part
{
\tThrusterForce = 500
\tComponents : ^/0/Components
\t{
\t\tOther
\t\t{
\t\t\tX = 1
\t\t}
\t}
}
`;
        const rewrite = await rewriteFor(text);
        expect(rewrite!.edits).toHaveLength(2);
        expect(rewrite!.title).toBe('Override Stats/ThrusterForce, Components/Thruster/Force here');
        expect(applied(text, rewrite!.edits)).toBe(`Part : <thruster.rules>/Part
{
\tThrusterForce = 500
\tComponents : ^/0/Components
\t{
\t\tOther
\t\t{
\t\t\tX = 1
\t\t}
\t\tThruster : ^/0/Thruster
\t\t{
\t\t\tForce = &~/Part/ThrusterForce
\t\t}
\t}
\tStats : ^/0/Stats
\t{
\t\tThrusterForce = &~/Part/ThrusterForce
\t}
}
`);
    });

    // Every pairing of the indent styles a base and the part deriving from it can be written in.
    const UNITS = { tab: '\t', two: '  ', three: '   ', four: '    ' };
    const PAIRS = Object.entries(UNITS).flatMap(([fromName, from]) =>
        Object.entries(UNITS).map(([toName, to]) => [fromName, toName, from, to])
    );

    it.each(PAIRS)(
        'converts the indent of a base indented with %s into a part indented with %s',
        async (_from, _to, from, to) => {
            const u = from;
            writeRules(
                `${dir}/indent.rules`,
                `Part\n{\n${u}F = 1\n${u}Components\n${u}{\n${u}${u}Thruster\n${u}${u}{\n${u}${u}${u}Force = &~/Part/F\n${u}${u}}\n${u}}\n}\n`
            );
            const v = to;
            const text = `Part : <indent.rules>/Part\n{\n${v}F = 2\n}\n`;
            const rewrite = await rewriteFor(text);
            expect(applied(text, rewrite!.edits)).toBe(
                `Part : <indent.rules>/Part\n{\n${v}F = 2\n` +
                    `${v}Components : ^/0/Components\n${v}{\n${v}${v}Thruster\n${v}${v}{\n${v}${v}${v}Force = &~/Part/F\n${v}${v}}\n${v}}\n}\n`
            );
        }
    );

    it('reads the indent unit off the copied block for a member of the file root', async () => {
        writeRules(`${dir}/root.rules`, `F = 1\nValues\n[\n  {\n    X = &../../F\n  }\n]\n`);
        const text = `Comp : <root.rules>\n{\n\tF = 2\n}\n`;
        const rewrite = await rewriteFor(text);
        expect(applied(text, rewrite!.edits)).toBe(
            `Comp : <root.rules>\n{\n\tF = 2\n\tValues\n\t[\n\t\t{\n\t\t\tX = &../../F\n\t\t}\n\t]\n}\n`
        );
    });

    it('keeps the spaces that make up no whole level', async () => {
        // Force sits two spaces past its level in a base indented with four.
        writeRules(
            `${dir}/aligned.rules`,
            `Part\n{\n    F = 1\n    Components\n    {\n        Thruster\n        {\n              Force = &~/Part/F\n        }\n    }\n}\n`
        );
        const text = `Part : <aligned.rules>/Part\n{\n\tF = 2\n}\n`;
        const rewrite = await rewriteFor(text);
        expect(applied(text, rewrite!.edits)).toContain('\n\t\t\t  Force = &~/Part/F\n');
    });

    it('copies a list reader whole, since a list has no member to copy on its own', async () => {
        writeRules(`${dir}/list.rules`, `Part\n{\n\tF = 1\n\tValues [&~/Part/F, 2]\n}\n`);
        const text = `Part : <list.rules>/Part\n{\n\tF = 3\n}\n`;
        const rewrite = await rewriteFor(text);
        expect(applied(text, rewrite!.edits)).toBe(
            `Part : <list.rules>/Part\n{\n\tF = 3\n\tValues [&~/Part/F, 2]\n}\n`
        );
    });

    it('copies the text the base was parsed from, not the file on disk', async () => {
        // The parse holds `A` while the file on disk already holds `B`: an open base with unsaved
        // edits. The copy has to be what the offsets describe, and what the author sees.
        const base = `${dir}/moving.rules`;
        const parsed = `Part
{
	F = 1
	Stats
	{
		A = &~/Part/F
	}
}
`;
        writeRules(
            base,
            `Part
{
	F = 1
	Stats
	{
		B = &~/Part/F
	}
}
`
        );
        const text = `Part : <moving.rules>/Part
{
	F = 2
}
`;
        writeRules(`${dir}/child.rules`, text);
        const child = parseText(text, `${dir}/child.rules`);
        const part = child.elements[0] as GroupNode;
        const expected = targetKeyOf((part.elements[0] as AssignmentNode).right!)!;
        const copyOf = (record: boolean): ReaderCopy => {
            const document = parseText(parsed, base);
            if (record) noteDocumentSource(document, parsed);
            const stats = (document.elements[0] as GroupNode).elements[1] as GroupNode;
            return { name: 'Stats/A', container: part, wrapper: 'Stats', copied: stats.elements[0] };
        };
        const fix = (copy: ReaderCopy) =>
            overrideReadersFix(child, text, [copy], async () => [expected, expected], CancellationToken.None);

        expect((await fix(copyOf(true)))?.insertions[0].newText).toContain('A = &~/Part/F');
        // A parse whose text was never recorded has nothing to cut the copy from.
        expect(await fix(copyOf(false))).toBeUndefined();
    });
});

describe('copies the fix refuses', () => {
    /**
     * Sets up a base and a child with `F = 2`, and calls the fix directly for one reader of the base.
     *
     * @param onDisk the base file's text on disk.
     * @param parsed the base text the reader is cut from, the text on disk unless a case says otherwise.
     * @param wrapper the group the reader is wrapped in.
     * @returns the fix, undefined when refused.
     */
    const fixFor = async (onDisk: string, parsed: string, wrapper: string) => {
        const base = `${dir}/direct.rules`;
        writeRules(base, onDisk);
        const text = `Part : <direct.rules>/Part\n{\n\tF = 2\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const child = parseText(text, `${dir}/child.rules`);
        const part = child.elements[0] as GroupNode;
        const expected = targetKeyOf((part.elements[0] as AssignmentNode).right!)!;
        const document = parseText(parsed, base);
        noteDocumentSource(document, parsed);
        const stats = (document.elements[0] as GroupNode).elements[1] as GroupNode;
        const copy: ReaderCopy = { name: 'Stats/S', container: part, wrapper, copied: stats.elements[0] };
        return overrideReadersFix(child, text, [copy], async () => [expected, expected], CancellationToken.None);
    };
    const BASE_TEXT = `Part\n{\n\tF = 1\n\tStats\n\t{\n\t\tS = &~/Part/F\n\t}\n}\n`;

    it('copies a reader wrapped in a group the base declares', async () => {
        expect(await fixFor(BASE_TEXT, BASE_TEXT, 'Stats')).toBeDefined();
    });

    it('refuses a wrapper no base of the part declares', async () => {
        expect(await fixFor(BASE_TEXT, BASE_TEXT, 'Nowhere')).toBeUndefined();
    });

    it('refuses a copy that would read something the base reference never reached', async () => {
        // `&~/Part/Nope` reads nothing in the base, and the part happens to declare Nope.
        writeRules(
            `${dir}/nope.rules`,
            `Part\n{\n\tF = 1\n\tStats\n\t{\n\t\tS = (&~/Part/F) + (&~/Part/Nope)\n\t}\n}\n`
        );
        const text = `Part : <nope.rules>/Part\n{\n\tF = 2\n\tNope = 3\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const errors = await validateUnreachedOverrides(
            parseText(text, `${dir}/child.rules`),
            text,
            CancellationToken.None
        );
        expect(errors).toHaveLength(1);
        expect(errors[0].data?.rewrite).toBeUndefined();
    });

    it('reads a root-level alias through a whole-file base', async () => {
        // `S = &A` names the file-level A, which the inheriting group overrides, while A itself leads to F.
        writeRules(`${dir}/rootalias.rules`, `F = 1\nA = &F\nS = &A\n`);
        const text = `Comp : <rootalias.rules>\n{\n\tA = 2\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const errors = await validateUnreachedOverrides(
            parseText(text, `${dir}/child.rules`),
            text,
            CancellationToken.None
        );
        expect(errors.map((error) => error.message)).toEqual([
            expect.stringContaining("Overriding 'A' does not reach S,"),
        ]);
    });
});

describe('the copy in the remaining shapes', () => {
    /**
     * Runs the pass over a child file.
     *
     * @param text the child file's source.
     * @param token cancels the pass.
     * @returns the findings.
     */
    const findingsFor = async (text: string, token = CancellationToken.None) => {
        writeRules(`${dir}/child.rules`, text);
        return validateUnreachedOverrides(parseText(text, `${dir}/child.rules`), text, token);
    };

    /**
     * The child text with the first finding's copy applied.
     *
     * @param text the child file's source.
     * @returns the edited text, or undefined when no copy was offered.
     */
    const copied = async (text: string): Promise<string | undefined> => {
        const rewrite = (await findingsFor(text))[0]?.data?.rewrite;
        return rewrite
            ? [...rewrite.edits]
                  .sort((a, b) => b.start - a.start)
                  .reduce((out, edit) => out.slice(0, edit.start) + edit.newText + out.slice(edit.end), text)
            : undefined;
    };

    it('follows a bare alias to the member it names', async () => {
        writeRules(`${dir}/barealias.rules`, `Part\n{\n\tOther = 7\n\tAlias = &Other\n\tS = &Alias\n}\n`);
        const errors = await findingsFor(`Part : <barealias.rules>/Part\n{\n\tAlias = 9\n}\n`);
        expect(errors.map((error) => error.message)).toEqual([
            expect.stringContaining("Overriding 'Alias' does not reach S,"),
        ]);
    });

    it('skips a reference whose leading path resolves to nothing', async () => {
        writeRules(
            `${dir}/nocontainer.rules`,
            `Part\n{\n\tF = 1\n\tStats\n\t{\n\t\tBroken = &~/Nope/X\n\t\tGood = &~/Part/F\n\t}\n}\n`
        );
        const errors = await findingsFor(`Part : <nocontainer.rules>/Part\n{\n\tF = 2\n}\n`);
        expect(errors.map((error) => error.message)).toEqual([expect.stringContaining('reach Stats/Good,')]);
    });

    it('flags an inheritance entry written without its ampersand, and rewrites it in place', async () => {
        const base = `Part\n{\n\tHitOperational { D = 1 }\n\tHitStructural : HitOperational { }\n}\n`;
        writeRules(`${dir}/noamp.rules`, base);
        const errors = await findingsFor(`Part : <noamp.rules>/Part\n{\n\tHitOperational\n\t{\n\t\tD = 2\n\t}\n}\n`);
        expect(errors.map((error) => error.message)).toEqual([expect.stringContaining('reach HitStructural,')]);
        expect(errors[0].data?.virtualize?.changes.map((change) => [change.oldText, change.newText])).toEqual([
            ['HitOperational', '&~/Part/:/HitOperational'],
        ]);
    });

    it('indents with tabs in a part whose members are not indented', async () => {
        writeRules(`${dir}/plain.rules`, `Part\n{\n\tF = 1\n\tStats\n\t{\n\t\tS = &~/Part/F\n\t}\n}\n`);
        expect(await copied(`Part : <plain.rules>/Part\n{\nF = 2\n}\n`)).toBe(
            `Part : <plain.rules>/Part\n{\nF = 2\nStats : ^/0/Stats\n{\n\tS = &~/Part/F\n}\n}\n`
        );
    });

    it('keeps the spaces a tab-indented base aligns with', async () => {
        writeRules(
            `${dir}/tabaligned.rules`,
            `Part\n{\n\tF = 1\n\tComponents\n\t{\n\t\tThruster\n\t\t{\n\t\t\t  Force = &~/Part/F\n\t\t}\n\t}\n}\n`
        );
        expect(await copied(`Part : <tabaligned.rules>/Part\n{\n  F = 2\n}\n`)).toContain(
            '\n        Force = &~/Part/F\n'
        );
    });

    it('reads a member line indented with a tab and a stray space as tab-indented', async () => {
        writeRules(`${dir}/stray.rules`, `Part\n{\n\tF = 1\n\t Values\n\t [\n\t   &~/Part/F\n\t ]\n}\n`);
        expect(await copied(`Part : <stray.rules>/Part\n{\n\tF = 2\n}\n`)).toBe(
            `Part : <stray.rules>/Part\n{\n\tF = 2\n\tValues\n\t[\n\t  &~/Part/F\n\t]\n}\n`
        );
    });

    it('places a continuation line that sits left of its member at the copy indent', async () => {
        writeRules(`${dir}/continued.rules`, `Part\n{\n\tF = 1\n\tValues\n\t[\n&~/Part/F\n\t]\n}\n`);
        expect(await copied(`Part : <continued.rules>/Part\n{\n\tF = 2\n}\n`)).toBe(
            `Part : <continued.rules>/Part\n{\n\tF = 2\n\tValues\n\t[\n\t&~/Part/F\n\t]\n}\n`
        );
    });

    it('does not write into a group with no member to line up with, and still copies the rest', async () => {
        const errors = await findingsFor(
            `Part : <thruster.rules>/Part\n{\n\tThrusterForce = 500\n\tComponents : ^/0/Components\n\t{\n\t}\n}\n`
        );
        expect(errors[0].data?.rewrite?.title).toBe('Override Stats/ThrusterForce here');
    });

    it('writes into three groups in the order they appear', async () => {
        writeRules(
            `${dir}/three-groups.rules`,
            `Part\n{\n\tF = 1\n\tGun { G = &~/Part/F }\n\tComponents\n\t{\n\t\tT { Force = &~/Part/F }\n\t}\n\tStats\n\t{\n\t\tS = &~/Part/F\n\t}\n}\n`
        );
        const text = `Part : <three-groups.rules>/Part\n{\n\tF = 2\n\tComponents : ^/0/Components\n\t{\n\t\tOther { X = 1 }\n\t}\n\tStats : ^/0/Stats\n\t{\n\t\tExtra = 1\n\t}\n}\n`;
        expect(await copied(text)).toBe(
            `Part : <three-groups.rules>/Part\n{\n\tF = 2\n\tComponents : ^/0/Components\n\t{\n\t\tOther { X = 1 }\n\t\tT : ^/0/T\n\t\t{\n\t\t\tForce = &~/Part/F\n\t\t}\n\t}\n\tStats : ^/0/Stats\n\t{\n\t\tExtra = 1\n\t\tS = &~/Part/F\n\t}\n\tGun : ^/0/Gun\n\t{\n\t\tG = &~/Part/F\n\t}\n}\n`
        );
    });

    it('refuses a reader whose member was left open in the base', async () => {
        writeRules(
            `${dir}/open.rules`,
            'Part\n{\n\tF = 1\n\tStats\n\t{\n\t\tS = &~/Part/F\n\t}\n\tValues\n\t[\n\t\t&~/Part/F\n'
        );
        const errors = await findingsFor(`Part : <open.rules>/Part\n{\n\tF = 2\n}\n`);
        expect(errors).toHaveLength(1);
        expect(errors[0].data?.rewrite?.title).toBe('Override Stats/S here');
    });

    it('measures the indent of a member three levels down in a file indented with spaces', async () => {
        writeRules(
            `${dir}/deep3.rules`,
            'Part\n{\n  F = 1\n  Components\n  {\n    Thruster\n    {\n      Inner\n      {\n        Force = &~/Part/F\n      }\n    }\n  }\n}\n'
        );
        expect(
            await copied(
                'Part : <deep3.rules>/Part\n{\n  F = 2\n  Components : ^/0/Components\n  {\n    Other { X = 1 }\n  }\n}\n'
            )
        ).toBe(
            'Part : <deep3.rules>/Part\n{\n  F = 2\n  Components : ^/0/Components\n  {\n    Other { X = 1 }\n' +
                '    Thruster : ^/0/Thruster\n    {\n      Inner\n      {\n        Force = &~/Part/F\n      }\n    }\n  }\n}\n'
        );
    });

    it('places a continuation line left of its member, but still indented, at the copy indent', async () => {
        writeRules(`${dir}/lessindented.rules`, 'Part\n{\n\tF = 1\n\tStats\n\t{\n\t\tS = [1,\n\t&~/Part/F]\n\t}\n}\n');
        expect(await copied('Part : <lessindented.rules>/Part\n{\n\tF = 2\n}\n')).toBe(
            'Part : <lessindented.rules>/Part\n{\n\tF = 2\n\tStats : ^/0/Stats\n\t{\n\t\tS = [1,\n\t\t&~/Part/F]\n\t}\n}\n'
        );
    });

    it('writes after the last named member when an unnamed one follows it', async () => {
        const text = 'Part : <thruster.rules>/Part\n{\n\tThrusterForce = 500\n\t{\n\t}\n}\n';
        expect(await copied(text)).toContain('\tThrusterForce = 500\n\tComponents : ^/0/Components\n');
    });
});
