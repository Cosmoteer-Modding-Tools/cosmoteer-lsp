import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { writeRules } from './unreached-override.helpers';
import { join } from 'path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { CancellationToken } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { parseText } from '../../../src/utils/ast.utils';
import { validateUnreachedOverrides } from '../../../src/features/diagnostics/validator.unreached-override';
import { ValidationErrorData } from '../../../src/features/diagnostics/validator';
import { crossFileFixActions } from '../../../src/lsp/handlers/code-action.handlers';

// The open editor buffers the code action reads before disk, keyed by lower-cased path.
const openBuffers = vi.hoisted(() => new Map<string, string>());
vi.mock('../../../src/lsp/open-documents', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../src/lsp/open-documents')>()),
    openBufferReadOverride: () => (absPath: string) => openBuffers.get(absPath.replace(/\\/g, '/').toLowerCase()),
}));

const dir = mkdtempSync(join(tmpdir(), 'unreached-override-virtual-')).replace(/\\/g, '/');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const BASE = `OVERCLOCK { FACTOR = 2 }
Part
{
\tThrusterForce = 300
\tStats
\t{
\t\tThrusterForce = &~/Part/ThrusterForce
\t\tBoosted = (&~/Part/ThrusterForce) * (&~/OVERCLOCK/FACTOR)
\t}
}
`;

const CHILD = `Part : <thruster.rules>/Part
{
\tThrusterForce = 500
}
`;

/**
 * Runs the pass over the child file.
 *
 * @param child the child file's source.
 * @returns the first finding's fix payload.
 */
const dataFor = async (child: string): Promise<ValidationErrorData | undefined> => {
    const fsPath = `${dir}/child.rules`;
    writeRules(fsPath, child);
    const errors = await validateUnreachedOverrides(parseText(child, fsPath), child, CancellationToken.None);
    return errors[0]?.data;
};

/**
 * Applies byte-offset changes to a text, back to front.
 *
 * @param text the source.
 * @param changes the changes to apply.
 * @returns the edited source.
 */
const apply = (text: string, changes: ReadonlyArray<{ start: number; end: number; newText: string }>): string =>
    [...changes]
        .sort((a, b) => b.start - a.start)
        .reduce((edited, change) => edited.slice(0, change.start) + change.newText + edited.slice(change.end), text);

describe('the fix that makes a base read each inheritor', () => {
    it('rewrites every plain reader in the base to its virtual form', async () => {
        writeRules(`${dir}/thruster.rules`, BASE);
        const data = await dataFor(CHILD);
        expect(data?.virtualize?.title).toContain('thruster.rules');
        expect(apply(BASE, data!.virtualize!.changes)).toBe(`OVERCLOCK { FACTOR = 2 }
Part
{
\tThrusterForce = 300
\tStats
\t{
\t\tThrusterForce = &~/Part/:/ThrusterForce
\t\tBoosted = (&~/Part/:/ThrusterForce) * (&~/OVERCLOCK/FACTOR)
\t}
}
`);
    });

    it('leaves nothing to flag once applied', async () => {
        writeRules(`${dir}/thruster.rules`, BASE);
        const data = await dataFor(CHILD);
        writeRules(`${dir}/thruster.rules`, apply(BASE, data!.virtualize!.changes));
        expect(await dataFor(CHILD)).toBeUndefined();
    });

    it('is not offered when a reader only reaches the override through an alias', async () => {
        // Stats/A reads Alias, and rewriting it would still land on the base's `Alias = &Other`.
        writeRules(
            `${dir}/thruster.rules`,
            `Part
{
\tOther = 7
\tAlias = &Other
\tStats { A = &~/Part/Alias }
}
`
        );
        expect((await dataFor(`Part : <thruster.rules>/Part\n{\n\tOther = 9\n}\n`))?.virtualize).toBeUndefined();
    });

    it('is refused by the code action once the base no longer holds the text it replaces', async () => {
        writeRules(`${dir}/thruster.rules`, BASE);
        const data = await dataFor(CHILD);
        const actionsFor = () =>
            crossFileFixActions(
                {
                    textDocument: { uri: data!.virtualize!.changes[0].uri },
                    range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
                    context: { diagnostics: [] },
                },
                { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }, message: 'finding' },
                data,
                CancellationToken.None
            );

        const [action] = await actionsFor();
        const uri = data!.virtualize!.changes[0].uri;
        const base = TextDocument.create(uri, 'rules', 0, readFileSync(`${dir}/thruster.rules`, 'utf-8'));
        expect(TextDocument.applyEdits(base, action.edit!.changes![uri])).toContain('&~/Part/:/ThrusterForce');

        writeRules(`${dir}/thruster.rules`, `// moved\n${BASE}`);
        expect(await actionsFor()).toEqual([]);
    });
});

describe('which base references the rewrite covers', () => {
    it('names every base file it rewrites', async () => {
        writeRules(`${dir}/near-base.rules`, `Part\n{\n\tF = 1\n\tA = &~/Part/F\n}\n`);
        writeRules(`${dir}/far-base.rules`, `Part : <near-base.rules>/Part\n{\n\tF = 1\n\tC = &~/Part/F\n}\n`);
        const data = await dataFor(`Part : <far-base.rules>/Part\n{\n\tF = 2\n}\n`);
        expect(data?.virtualize?.title).toContain('near-base.rules, far-base.rules');
        expect(data?.virtualize?.changes).toHaveLength(2);
    });

    it('writes a bare member reference from the file root', async () => {
        writeRules(`${dir}/armor.rules`, `Part\n{\n\tIPR = 100\n\tCPR = &IPR\n}\n`);
        const data = await dataFor(`Part : <armor.rules>/Part\n{\n\tIPR = 200\n}\n`);
        expect(data?.virtualize?.changes.map((change) => [change.oldText, change.newText])).toEqual([
            ['&IPR', '&~/Part/:/IPR'],
        ]);
    });

    it('rewrites a reference in an inheritance list too', async () => {
        const base = `Part\n{\n\tHitOperational { D = 1 }\n\tHitStructural : &HitOperational { }\n}\n`;
        writeRules(`${dir}/hit.rules`, base);
        const child = `Part : <hit.rules>/Part\n{\n\tHitOperational\n\t{\n\t\tD = 2\n\t}\n}\n`;
        const data = await dataFor(child);
        expect(apply(base, data!.virtualize!.changes)).toBe(
            `Part\n{\n\tHitOperational { D = 1 }\n\tHitStructural : &~/Part/:/HitOperational { }\n}\n`
        );
        writeRules(`${dir}/hit.rules`, apply(base, data!.virtualize!.changes));
        expect(await dataFor(child)).toBeUndefined();
    });

    it('is not offered for a base that is a whole file, while the copy still is', async () => {
        // A `:` after the file root is not a form the game was seen to follow.
        writeRules(`${dir}/whole.rules`, `F = 1\nS = &F\n`);
        const data = await dataFor(`Comp : <whole.rules>\n{\n\tF = 2\n}\n`);
        expect(data?.virtualize).toBeUndefined();
        expect(data?.rewrite?.title).toBe('Override S here');
    });

    it('measures its offsets in a base written with Windows line endings', async () => {
        const base = BASE.replace(/\n/g, '\r\n');
        writeRules(`${dir}/thruster.rules`, base);
        const data = await dataFor(CHILD);
        expect(apply(base, data!.virtualize!.changes)).toBe(
            BASE.replace(/&~\/Part\/ThrusterForce/g, '&~/Part/:/ThrusterForce').replace(/\n/g, '\r\n')
        );
    });
});

describe('the code action applying the rewrite', () => {
    it('reads the base from its open buffer rather than from disk', async () => {
        writeRules(`${dir}/thruster.rules`, BASE);
        const data = await dataFor(CHILD);
        // Disk has moved on, the open buffer still holds what the pass saw.
        writeRules(`${dir}/thruster.rules`, `// moved\n${BASE}`);
        openBuffers.set(`${dir}/thruster.rules`.toLowerCase(), BASE);
        try {
            const [action] = await crossFileFixActions(
                {
                    textDocument: { uri: data!.virtualize!.changes[0].uri },
                    range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
                    context: { diagnostics: [] },
                },
                { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }, message: 'finding' },
                data,
                CancellationToken.None
            );
            const uri = data!.virtualize!.changes[0].uri;
            const buffer = TextDocument.create(uri, 'rules', 0, BASE);
            expect(TextDocument.applyEdits(buffer, action.edit!.changes![uri])).toBe(
                BASE.replace(/&~\/Part\/ThrusterForce/g, '&~/Part/:/ThrusterForce')
            );
        } finally {
            openBuffers.clear();
        }
    });
});
