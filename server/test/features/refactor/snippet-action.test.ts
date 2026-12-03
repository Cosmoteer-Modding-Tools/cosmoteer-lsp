import { afterEach, describe, expect, it } from 'vitest';
import { ClientCapabilities, CodeActionKind, Range, TextDocumentEdit } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { readClientCapabilities } from '../../../src/capabilities';
import { snippetCodeAction } from '../../../src/features/refactor/snippet-action';

// The workspace edit capabilities each client announces, copied from its own source: VS Code's
// language client, and LSP4IJ's `ClientCapabilitiesFactory` in the JetBrains plugin's oldest
// supported version and in the current one.
const VSCODE: ClientCapabilities = {
    workspace: { workspaceEdit: { documentChanges: true, snippetEditSupport: true } },
};
const LSP4IJ_0_21: ClientCapabilities = { workspace: { workspaceEdit: { documentChanges: true } } };
const LSP4IJ_0_30: ClientCapabilities = {
    workspace: { workspaceEdit: { documentChanges: true, snippetEditSupport: true } },
};

const URI = 'file:///part.rules';
const DOCUMENT = TextDocument.create(URI, 'rules', 0, 'Part\n{\n\tthruster\n\t{\n\t\tForce = 4.5\n\t}\n}\n');
// `Force = 4.5`, behind the two tabs of its line.
const RANGE = Range.create(4, 2, 4, 13);
const SNIPPET = 'Force\n\t\t{\n\t\t\tModifiers\n\t\t\t[\n\t\t\t\t$0\n\t\t\t]\n\t\t}';

/**
 * The quick fix as the server builds it for a client announcing the given capabilities.
 *
 * @param capabilities what the client announces at initialize.
 * @param range the span the snippet replaces.
 * @param snippet the snippet to write.
 * @returns the code action.
 */
const actionFor = (capabilities: ClientCapabilities, range = RANGE, snippet = SNIPPET) => {
    readClientCapabilities(capabilities);
    return snippetCodeAction(
        { title: 'Make modifiable', kind: CodeActionKind.RefactorRewrite, uri: URI },
        DOCUMENT,
        range,
        snippet
    );
};

/**
 * The snippet edit an action carries.
 *
 * @param capabilities what the client announces at initialize.
 * @param range the span the snippet replaces.
 * @param snippet the snippet to write.
 * @returns the edits of its one document change.
 */
const snippetEditsFor = (capabilities: ClientCapabilities, range = RANGE, snippet = SNIPPET) =>
    (actionFor(capabilities, range, snippet).edit!.documentChanges![0] as TextDocumentEdit).edits;

afterEach(() => readClientCapabilities({}));

describe('a code action that writes a snippet', () => {
    it('carries the snippet to VS Code as a snippet edit starting at its line, indentation included', () => {
        // VS Code indents a snippet's further lines by what stands in front of the edit on its line.
        // Nothing does, so the lines land exactly as written.
        const action = actionFor(VSCODE);
        expect(action.command).toBeUndefined();
        expect(action.edit).toEqual({
            documentChanges: [
                {
                    textDocument: { uri: URI, version: null },
                    edits: [
                        { range: Range.create(4, 0, 4, 13), snippet: { kind: 'snippet', value: `\t\t${SNIPPET}` } },
                    ],
                },
            ],
        });
    });

    it('carries the same edit to LSP4IJ 0.30, which writes a snippet with the indentation it is given', () => {
        expect(snippetEditsFor(LSP4IJ_0_30)).toEqual(snippetEditsFor(VSCODE));
    });

    it('writes plain text for LSP4IJ 0.21, which announces no snippet edits', () => {
        const action = actionFor(LSP4IJ_0_21);
        expect(action.command).toBeUndefined();
        expect(action.edit).toEqual({
            changes: {
                [URI]: [{ range: RANGE, newText: 'Force\n\t\t{\n\t\t\tModifiers\n\t\t\t[\n\t\t\t\t\n\t\t\t]\n\t\t}' }],
            },
        });
    });

    it('writes a one-line snippet behind other text where it stands', () => {
        // `4.5`, behind `Force = ` on its line.
        const value = Range.create(4, 10, 4, 13);
        expect(snippetEditsFor(VSCODE, value, '${1:4.5}')).toEqual([
            { range: value, snippet: { kind: 'snippet', value: '${1:4.5}' } },
        ]);
    });

    it('writes plain text for a multi-line snippet behind other text, which the editors would indent apart', () => {
        const value = Range.create(4, 10, 4, 13);
        expect(actionFor(VSCODE, value, '{\n\t$0\n}').edit?.changes?.[URI]).toEqual([
            { range: value, newText: '{\n\t\n}' },
        ]);
    });

    it('writes plain text for a client that takes snippet edits but no document changes to carry them', () => {
        expect(
            actionFor({ workspace: { workspaceEdit: { snippetEditSupport: true } } }).edit?.changes?.[URI]
        ).toHaveLength(1);
    });

    it('writes plain text for a client that announces nothing', () => {
        expect(actionFor({}).edit?.changes?.[URI]).toHaveLength(1);
    });
});
