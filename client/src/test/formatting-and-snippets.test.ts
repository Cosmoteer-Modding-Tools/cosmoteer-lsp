import * as vscode from 'vscode';
import * as assert from 'assert';
import { activate, doc, editor, getDocUri } from './helper';

// Formatting a selection and the snippet a quick fix writes both go through the language client's
// own conversion of the protocol, so only a real editor shows whether they arrive the way the
// server means them.
suite('Selection formatting and snippet quick fixes', () => {
    test('formats only the selected lines', async () => {
        const docUri = getDocUri('formatting.rules');
        await activate(docUri);
        const edits = (await vscode.commands.executeCommand(
            'vscode.executeFormatRangeProvider',
            docUri,
            new vscode.Range(2, 0, 2, 3),
            { tabSize: 4, insertSpaces: false }
        )) as vscode.TextEdit[];
        const edit = new vscode.WorkspaceEdit();
        edit.set(docUri, edits);
        await vscode.workspace.applyEdit(edit);
        assert.strictEqual(doc.getText().replace(/\r\n/g, '\n'), 'Part\n{\n\tA = 1\n      B   =   2\nC = 3\n}\n');
    });

    test('a quick fix writes its snippet with the caret on the tab stop', async () => {
        const docUri = getDocUri('modifiable-mod/part.rules');
        await activate(docUri);
        const force = new vscode.Position(8, 4);
        const actions = (await vscode.commands.executeCommand(
            'vscode.executeCodeActionProvider',
            docUri,
            new vscode.Range(force, force)
        )) as vscode.CodeAction[];
        const action = actions.find((candidate) => candidate.title === "Make 'Force' modifiable");
        assert.ok(action?.edit, `no snippet edit among [${actions.map((candidate) => candidate.title).join(', ')}]`);
        assert.strictEqual(action.command, undefined);
        await vscode.workspace.applyEdit(action.edit);

        const text = doc.getText().replace(/\r\n/g, '\n');
        assert.ok(text.includes('\t\t\tForce\n\t\t\t{\n\t\t\t\tBaseValue = 4.5\n\t\t\t\tModifiers\n\t\t\t\t[\n'), text);
        assert.ok(!text.includes('$'), 'the tab stop was written as text');
        const caret = editor.selection.active;
        assert.strictEqual(doc.lineAt(caret.line - 1).text.trim(), '[');
        assert.strictEqual(doc.lineAt(caret.line + 1).text.trim(), ']');
    });
});
