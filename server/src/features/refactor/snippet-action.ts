import { CodeAction, CodeActionKind, Diagnostic, Range, SnippetTextEdit, TextEdit } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { hasSnippetEditCapability } from '../../capabilities';

/**
 * The plain text a snippet body stands for, so a client that cannot place a tab stop still gets the
 * edit. A choice writes its first option, a placeholder writes its default, a bare stop writes
 * nothing, and an escaped `$` or `}` becomes the character it stands for.
 *
 * @param snippet the snippet body.
 * @returns the same text with every tab stop resolved to what it would start out as.
 */
export const plainTextOf = (snippet: string): string => {
    let text = '';
    for (let index = 0; index < snippet.length; index++) {
        const character = snippet[index];
        if (character === '\\' && index + 1 < snippet.length) {
            text += snippet[++index];
            continue;
        }
        if (character !== '$') {
            text += character;
            continue;
        }
        const bare = /^\$(\d+)/.exec(snippet.slice(index));
        if (bare) {
            index += bare[0].length - 1;
            continue;
        }
        const braced = /^\$\{(\d+)(?:([:|])([\s\S]*?)\|?)?\}/.exec(snippet.slice(index));
        if (!braced) {
            text += character;
            continue;
        }
        index += braced[0].length - 1;
        if (braced[2] === ':') text += plainTextOf(braced[3] ?? '');
        else if (braced[2] === '|') text += (braced[3] ?? '').split(',')[0] ?? '';
    }
    return text;
};

/**
 * A code action that writes a snippet where the client can place tab stops, and the same text
 * without them where it cannot. A client that applies snippet edits gets the snippet as a
 * `SnippetTextEdit`, which VS Code and LSP4IJ start in the editor the action runs in. Any other
 * client gets the plain text.
 *
 * The two editors disagree about the further lines of a snippet: VS Code indents each by the
 * whitespace in front of the edit on its first line, LSP4IJ writes them as given. An edit starting at
 * the beginning of its line, with that line's indentation written into the snippet, reads the same in
 * both. A multi-line snippet behind other text on its line cannot be written that way, so it goes out
 * as plain text.
 *
 * @param action the title, kind, target file and diagnostics the offer carries.
 * @param document the open document the edit is written into.
 * @param range the span the snippet replaces, empty for a pure insertion.
 * @param snippet the snippet body, in the tab-stop syntax both clients read.
 * @returns the offer, in whichever form this client can apply.
 */
export const snippetCodeAction = (
    action: { title: string; kind: CodeActionKind; uri: string; diagnostics?: Diagnostic[]; isPreferred?: boolean },
    document: TextDocument,
    range: Range,
    snippet: string
): CodeAction => {
    const { title, kind, uri, diagnostics, isPreferred } = action;
    const lead = document.getText(Range.create(range.start.line, 0, range.start.line, range.start.character));
    const indented = lead.trim() === '';
    if (!hasSnippetEditCapability || (!indented && snippet.includes('\n'))) {
        const edit: TextEdit = { range, newText: plainTextOf(snippet) };
        return { title, kind, diagnostics, isPreferred, edit: { changes: { [uri]: [edit] } } };
    }
    const edit: SnippetTextEdit = indented
        ? {
              range: Range.create(range.start.line, 0, range.end.line, range.end.character),
              snippet: { kind: 'snippet', value: lead + snippet },
          }
        : { range, snippet: { kind: 'snippet', value: snippet } };
    return {
        title,
        kind,
        diagnostics,
        isPreferred,
        edit: { documentChanges: [{ textDocument: { uri, version: null }, edits: [edit] }] },
    };
};
