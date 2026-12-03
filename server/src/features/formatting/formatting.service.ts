import { Range, TextEdit } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

/**
 * Turn a formatter's full output into a single minimal replacement edit by trimming the common
 * prefix and suffix, so the editor keeps the cursor and view stable for the untouched parts.
 *
 * @param document the open document the formatter ran on.
 * @param formatted the formatter's full output text.
 * @returns the edits to apply, empty when the text is already formatted.
 */
export const minimalReplacementEdits = (document: TextDocument, formatted: string): TextEdit[] => {
    const original = document.getText();
    if (original === formatted) return [];
    const shorter = Math.min(original.length, formatted.length);
    let prefix = 0;
    while (prefix < shorter && original[prefix] === formatted[prefix]) prefix++;
    let suffix = 0;
    while (
        suffix < shorter - prefix &&
        original[original.length - 1 - suffix] === formatted[formatted.length - 1 - suffix]
    ) {
        suffix++;
    }
    const range = Range.create(document.positionAt(prefix), document.positionAt(original.length - suffix));
    return [TextEdit.replace(range, formatted.slice(prefix, formatted.length - suffix))];
};

/**
 * The lines of a formatter's output that each line of the original became: its rewritten text, or
 * undefined where the formatter dropped it. Both formatters rewrite only whitespace and drop only
 * blank lines, so lines are matched by their text with every whitespace character removed, in order.
 *
 * @param original the text the formatter ran on.
 * @param formatted the formatter's output.
 * @returns one entry per original line, or undefined when the two do not line up.
 */
const formattedLinesOf = (original: string, formatted: string): Array<string | undefined> | undefined => {
    const before = original.split(/\r?\n/);
    const after = formatted.split(/\r?\n/);
    const key = (line: string): string => line.replace(/\s+/g, '');
    const lines: Array<string | undefined> = [];
    let next = 0;
    for (const line of before) {
        if (next < after.length && key(after[next]) === key(line)) {
            lines.push(after[next++]);
        } else if (key(line) === '') {
            lines.push(undefined);
        } else {
            return undefined;
        }
    }
    // What is left can only be the final line ending whole-document formatting adds.
    return after.slice(next).every((line) => line === '') ? lines : undefined;
};

/**
 * The part of a formatter's output that falls inside the given ranges, as edits to the lines those
 * ranges touch. A range ending at the very start of a line leaves that line alone, the way an editor
 * selection of whole lines does.
 *
 * @param document the open document the formatter ran on.
 * @param formatted the formatter's full output text.
 * @param ranges the ranges to format.
 * @returns the edits, empty when nothing in the ranges changes or the output cannot be lined up.
 */
export const rangeFormattingEdits = (
    document: TextDocument,
    formatted: string,
    ranges: readonly Range[]
): TextEdit[] => {
    const original = document.getText();
    const lines = formattedLinesOf(original, formatted);
    if (!lines) return [];
    const written = original.split(/\r?\n/);
    const wanted = new Set<number>();
    for (const { start, end } of ranges) {
        const last = end.line > start.line && end.character === 0 ? end.line - 1 : end.line;
        for (let line = start.line; line <= last; line++) wanted.add(line);
    }
    const edits: TextEdit[] = [];
    for (const line of [...wanted].sort((a, b) => a - b)) {
        if (line >= written.length) continue;
        const rewritten = lines[line];
        if (rewritten === undefined) {
            edits.push(TextEdit.del(Range.create(line, 0, line + 1, 0)));
        } else if (rewritten !== written[line]) {
            edits.push(TextEdit.replace(Range.create(line, 0, line, written[line].length), rewritten));
        }
    }
    return edits;
};
