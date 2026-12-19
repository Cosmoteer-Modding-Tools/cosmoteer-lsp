import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { CancellationToken } from 'vscode-languageserver';
import { parseText } from '../../src/utils/ast.utils';
import { filePathToUri } from '../../src/document/reference-path';
import { ParserResultRegistrar } from '../../src/document/parser-result-registrar';
import { PROJECT_INDEXES } from '../../src/lsp/project-indexes';
import { WorkspaceSymbolService } from '../../src/features/navigation/workspace-symbol.service';
import { SchemaIdIndex } from '../../src/features/completion/schema-id.index';
import { LocalizationKeyIndex } from '../../src/features/completion/localization-key.index';
import { TemplateBaseIndex } from '../../src/workspace/template-base.index';
import { ReverseIncludeIndex } from '../../src/mod/reverse-include.index';
import { globalSettings } from '../../src/settings';
import { initWorkspace, WORKSPACE_DATA_DIR } from '../workspace-helper';

// A file opened from outside the workspace folders, another mod's say, reaches every project index
// through the same dirty mark an edit sends. None of them may take it: its ids, keys, symbols and
// includes would answer for this mod, and they stayed after the tab closed.
const token = CancellationToken.None;
let root: string;
let folders: string[];

const PROBES: Array<{
    name: string;
    file: string;
    text: string;
    present: () => Promise<boolean>;
}> = [
    {
        name: 'workspace symbols',
        file: 'misc/sym.rules',
        text: 'StraySymbol\n{\n    X = 1\n}\n',
        present: async () =>
            (await WorkspaceSymbolService.instance.getWorkspaceSymbols('StraySymbol', folders, token)).length > 0,
    },
    {
        name: 'ids',
        file: 'resources/res.rules',
        text: 'ID = stray.resource\nMaxStackSize = 1\n',
        present: async () =>
            (await SchemaIdIndex.instance.idsForClass('Cosmoteer.Resources.ResourceRules', folders, token)).has(
                'stray.resource'
            ),
    },
    {
        name: 'localization keys',
        file: 'strings/en.rules',
        text: '__Name = "English"\nStray { Key = "x" }\n',
        present: async () => (await LocalizationKeyIndex.instance.allKeys(folders, token)).has('Stray/Key'),
    },
    {
        name: 'template base names',
        file: 'misc/tmpl.rules',
        text: 'Thing : STRAY_BASE\n{\n}\n',
        present: async () => (await TemplateBaseIndex.instance.baseNames(folders, token)).has('STRAY_BASE'),
    },
    {
        name: 'includes',
        file: 'effects/eff.rules',
        text: 'Type = Particles\nDef = &<stray_def.rules>\n',
        present: async () => {
            await ReverseIncludeIndex.instance.ensureBuilt(folders, token);
            return ReverseIncludeIndex.instance.includeTargetUris().some((uri) => uri.includes('stray_def'));
        },
    },
];

const write = (path: string, text: string): void => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
};

beforeAll(async () => {
    await initWorkspace();
    globalSettings.cosmoteerPath = WORKSPACE_DATA_DIR;
    root = mkdtempSync(join(tmpdir(), 'index-scope-'));
    write(join(root, 'ModA', 'mod.rules'), 'ID = test.moda\n');
    for (const probe of PROBES) write(join(root, 'ModB', probe.file), probe.text);
    for (const mod of ['ModA', 'ModB']) write(join(root, mod, 'effects', 'stray_def.rules'), 'EmitPerSecond = 0\n');
    folders = [WORKSPACE_DATA_DIR, filePathToUri(join(root, 'ModA'))];
    for (const index of PROJECT_INDEXES) index.reset?.();
});

afterAll(() => {
    for (const probe of PROBES)
        ParserResultRegistrar.instance.removeResult(filePathToUri(join(root, 'ModB', probe.file)));
    for (const index of PROJECT_INDEXES) index.reset?.();
    rmSync(root, { recursive: true, force: true });
});

describe('a file opened from another mod', () => {
    it.each(PROBES)('stays out of the $name index', async (probe) => {
        await probe.present();
        const uri = filePathToUri(join(root, 'ModB', probe.file));
        ParserResultRegistrar.instance.setResult(uri, parseText(probe.text, uri));
        for (const index of PROJECT_INDEXES) index.markDirty?.(uri);
        expect(await probe.present()).toBe(false);
    });

    // The same buffer inside the mod is taken, so the cases above are not an index that answers nothing.
    it.each(PROBES)('leaves the $name index taking a file of the mod', async (probe) => {
        const uri = filePathToUri(join(root, 'ModA', probe.file));
        ParserResultRegistrar.instance.setResult(uri, parseText(probe.text, uri));
        for (const index of PROJECT_INDEXES) index.markDirty?.(uri);
        try {
            expect(await probe.present()).toBe(true);
        } finally {
            ParserResultRegistrar.instance.removeResult(uri);
            for (const index of PROJECT_INDEXES) index.markDirty?.(uri);
            await probe.present();
        }
    });
});
