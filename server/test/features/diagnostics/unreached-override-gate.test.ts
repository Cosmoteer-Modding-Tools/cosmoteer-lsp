import { mkdirSync, mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CancellationToken, Connection, WorkDoneProgressReporter } from 'vscode-languageserver';
import { filePathToUri } from '../../../src/document/reference-path';
import { validateUnreachedOverrides } from '../../../src/features/diagnostics/validator.unreached-override';
import { crossFileFixActions } from '../../../src/lsp/handlers/code-action.handlers';
import { globalSettings } from '../../../src/settings';
import { parseText } from '../../../src/utils/ast.utils';
import { CosmoteerWorkspaceService } from '../../../src/workspace/cosmoteer-workspace.service';
import { writeRules } from './unreached-override.helpers';

// A Steam layout of its own: a base in the game's Data, one in somebody else's installed workshop mod,
// and the author's mod deriving from both.
const root = mkdtempSync(join(tmpdir(), 'unreached-override-gate-')).replace(/\\/g, '/');
const dataRoot = `${root}/steamapps/common/Cosmoteer/Data`;
const workshop = `${root}/steamapps/workshop/content/799600/1234`;
const mod = `${root}/work/mod`;
const BASE = `Part\n{\n\tF = 300\n\tStats\n\t{\n\t\tF = &~/Part/F\n\t}\n}\n`;
let wasAllowed = false;

beforeAll(async () => {
    mkdirSync(dataRoot, { recursive: true });
    mkdirSync(workshop, { recursive: true });
    mkdirSync(mod, { recursive: true });
    writeRules(`${dataRoot}/thruster.rules`, BASE);
    // Written before the workspace starts, since the game tree is read once when it does.
    writeRules(`${dataRoot}/shot.rules`, 'Speed = 1\n');
    writeRules(`${workshop}/thruster.rules`, BASE);
    writeRules(`${workshop}/mod.rules`, 'Mod\n{\n\tID = someones_mod\n}\n');
    writeRules(`${mod}/mod.rules`, 'Mod\n{\n\tID = my_mod\n}\n');
    const noop: WorkDoneProgressReporter = { begin: () => undefined, report: () => undefined, done: () => undefined };
    const service = CosmoteerWorkspaceService.instance;
    service.setConnection({
        languages: { diagnostics: { refresh: () => undefined } },
        window: { showWarningMessage: () => undefined },
    } as unknown as Connection);
    globalSettings.cosmoteerPath = dataRoot;
    await service.initialize(dataRoot, noop);
    wasAllowed = globalSettings.allowEditingVanillaFiles;
    globalSettings.allowEditingVanillaFiles = false;
});

afterAll(() => {
    globalSettings.allowEditingVanillaFiles = wasAllowed;
    rmSync(root, { recursive: true, force: true });
});

/**
 * Runs the pass over a part of the author's mod deriving from the given base file.
 *
 * @param basePath the base file as the part writes it.
 * @returns the first finding's fix payload.
 */
const dataFor = async (basePath: string) => {
    const text = `Part : <${basePath}>/Part\n{\n\tF = 500\n}\n`;
    writeRules(`${mod}/child.rules`, text);
    const errors = await validateUnreachedOverrides(
        parseText(text, `${mod}/child.rules`),
        text,
        CancellationToken.None
    );
    expect(errors).toHaveLength(1);
    return errors[0].data;
};

describe('the base-file rewrite and files the author does not own', () => {
    it('is not offered for a base in the game install, while the copy still is', async () => {
        const data = await dataFor('./Data/thruster.rules');
        expect(data?.virtualize).toBeUndefined();
        expect(data?.rewrite?.title).toBe('Override Stats/F here');
    });

    it("is not offered for a base in somebody else's installed mod", async () => {
        const data = await dataFor('../../steamapps/workshop/content/799600/1234/thruster.rules');
        expect(data?.virtualize).toBeUndefined();
        expect(data?.rewrite).toBeDefined();
    });

    it('is offered for a base in the mod being edited', async () => {
        writeRules(`${mod}/thruster.rules`, BASE);
        expect((await dataFor('thruster.rules'))?.virtualize?.changes).toHaveLength(1);
    });

    it('still reports the base when one of its readers names a whole game file', async () => {
        // A whole-file `./Data` path resolves to a file of the game tree rather than to a parsed
        // member, which once took the whole pass down and every finding of the file with it.
        writeRules(
            `${mod}/gun.rules`,
            `Part\n{\n\tF = 300\n\tComponents\n\t{\n\t\tGun { Bullet = &<./Data/shot.rules> }\n\t}\n\tStats\n\t{\n\t\tF = &~/Part/F\n\t}\n}\n`
        );
        const data = await dataFor('gun.rules');
        expect(data?.rewrite?.title).toBe('Override Stats/F here');
    });

    /**
     * The actions the code action offers for a rewrite of `&~/Part/F` in each of the given files.
     *
     * @param paths the base files the payload names, each holding {@link BASE}.
     * @returns the actions.
     */
    const actionsFor = (paths: string[]) => {
        const start = BASE.indexOf('&~/Part/F');
        return crossFileFixActions(
            {
                textDocument: { uri: filePathToUri(`${mod}/child.rules`) },
                range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
                context: { diagnostics: [] },
            },
            { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }, message: 'finding' },
            {
                virtualize: {
                    title: 'Make the bases read each inheritor',
                    changes: paths.map((path) => ({
                        uri: filePathToUri(path),
                        start,
                        end: start + 9,
                        oldText: '&~/Part/F',
                        newText: '&~/Part/:/F',
                    })),
                },
            },
            CancellationToken.None
        );
    };

    it('is applied by the code action to the mod files it names', async () => {
        writeRules(`${mod}/first.rules`, BASE);
        writeRules(`${mod}/second.rules`, BASE);
        const [action] = await actionsFor([`${mod}/first.rules`, `${mod}/second.rules`]);
        expect(Object.keys(action.edit!.changes!)).toHaveLength(2);
        expect(action.diagnostics).toHaveLength(1);
    });

    it('applies each rewrite to the file it belongs to', async () => {
        // The second file holds the reference one line further down, so an edit applied to the
        // wrong file would replace text that is not the reference.
        const moved = `// moved\n${BASE}`;
        writeRules(`${mod}/first.rules`, BASE);
        writeRules(`${mod}/second.rules`, moved);
        const change = (path: string, text: string) => {
            const start = text.indexOf('&~/Part/F');
            return { uri: filePathToUri(path), start, end: start + 9, oldText: '&~/Part/F', newText: '&~/Part/:/F' };
        };
        const [action] = await crossFileFixActions(
            {
                textDocument: { uri: filePathToUri(`${mod}/child.rules`) },
                range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
                context: { diagnostics: [] },
            },
            { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }, message: 'finding' },
            {
                virtualize: {
                    title: 'Make the bases read each inheritor',
                    changes: [change(`${mod}/first.rules`, BASE), change(`${mod}/second.rules`, moved)],
                },
            },
            CancellationToken.None
        );
        for (const edits of Object.values(action.edit!.changes!)) expect(edits).toHaveLength(1);
    });

    it('is refused whole by the code action when one file it names is in the game install', async () => {
        writeRules(`${mod}/first.rules`, BASE);
        expect(await actionsFor([`${mod}/first.rules`, `${dataRoot}/thruster.rules`])).toEqual([]);
    });

    it('is refused whole by the code action when one file it names is gone', async () => {
        writeRules(`${mod}/first.rules`, BASE);
        expect(await actionsFor([`${mod}/first.rules`, `${mod}/deleted.rules`])).toEqual([]);
    });
});
