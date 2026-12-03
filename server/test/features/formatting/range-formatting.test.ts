import { describe, expect, it } from 'vitest';
import { Range } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { rangeFormattingEdits } from '../../../src/features/formatting/formatting.service';
import { formatRulesDocument, isLexicallyEquivalent } from '../../../src/features/formatting/rules-formatter';
import { formatShaderDocument } from '../../../src/features/formatting/shader-formatter';

const TABS = { tabSize: 4, insertSpaces: false };

/**
 * Formats the given lines of a `.rules` text and applies the edits.
 *
 * @param text the document.
 * @param ranges the ranges to format.
 * @returns the document after the edits.
 */
const formatRules = (text: string, ranges: Range[]): string => {
    const document = TextDocument.create('file:///t.rules', 'rules', 1, text);
    const formatted = formatRulesDocument(text, TABS)!;
    return TextDocument.applyEdits(document, rangeFormattingEdits(document, formatted, ranges));
};

const MESSY = 'Part\n{\nA=1\n      B   =   2\n\n\n\n\nC = 3   \n}\n';

describe('formatting a selection of a .rules file', () => {
    it('rewrites the selected lines and leaves the others as written', () => {
        expect(formatRules(MESSY, [Range.create(2, 0, 2, 3)])).toBe(
            'Part\n{\n\tA = 1\n      B   =   2\n\n\n\n\nC = 3   \n}\n'
        );
    });

    it('drops the blank lines over the cap that fall inside the selection', () => {
        expect(formatRules(MESSY, [Range.create(4, 0, 8, 0)])).toBe('Part\n{\nA=1\n      B   =   2\n\n\nC = 3   \n}\n');
    });

    it('leaves a line alone that a selection only reaches the start of', () => {
        // A whole-line selection of A ends at column 0 of the line below, which is B.
        expect(formatRules(MESSY, [Range.create(2, 0, 3, 0)])).toBe(
            'Part\n{\n\tA = 1\n      B   =   2\n\n\n\n\nC = 3   \n}\n'
        );
    });

    it('formats several selections at once', () => {
        expect(formatRules(MESSY, [Range.create(2, 0, 2, 1), Range.create(8, 0, 8, 1)])).toBe(
            'Part\n{\n\tA = 1\n      B   =   2\n\n\n\n\n\tC = 3\n}\n'
        );
    });

    it('matches formatting the whole file when the selection covers it', () => {
        const all = formatRules(MESSY, [Range.create(0, 0, 10, 0)]);
        expect(all).toBe(formatRulesDocument(MESSY, TABS));
    });

    it('writes the line endings the file uses', () => {
        expect(formatRules(MESSY.replace(/\n/g, '\r\n'), [Range.create(2, 0, 3, 99)])).toBe(
            'Part\r\n{\r\n\tA = 1\r\n\tB = 2\r\n\r\n\r\n\r\n\r\nC = 3   \r\n}\r\n'
        );
    });

    it('offers nothing when the output does not line up with the file', () => {
        const document = TextDocument.create('file:///t.rules', 'rules', 1, 'Part\n{\nA = 1\n}\n');
        expect(rangeFormattingEdits(document, 'Part\n{\n\tA = 2\n}\n', [Range.create(2, 0, 2, 5)])).toEqual([]);
        expect(rangeFormattingEdits(document, 'Part\n{\n\tA = 1\n\tX\n}\n', [Range.create(2, 0, 2, 5)])).toEqual([]);
    });

    it('ignores a selection past the end of the file', () => {
        expect(formatRules(MESSY, [Range.create(40, 0, 41, 0)])).toBe(MESSY);
    });
});

describe('formatting a selection of a .shader file', () => {
    it('re-indents the selected lines only', () => {
        const text = 'void main()\n{\nfloat a = 1;\nfloat b = 2;\n}\n';
        const document = TextDocument.create('file:///t.shader', 'shader', 1, text);
        const formatted = formatShaderDocument(text, TABS);
        const edits = rangeFormattingEdits(document, formatted, [Range.create(3, 0, 3, 1)]);
        expect(TextDocument.applyEdits(document, edits)).toBe('void main()\n{\nfloat a = 1;\n\tfloat b = 2;\n}\n');
    });
});

describe('the lexical check a selection is held to', () => {
    it('accepts a rewrite of whitespace and refuses one that changes a token', () => {
        expect(isLexicallyEquivalent('Part\n{\nA=1\n}\n', 'Part\n{\n\tA = 1\n}\n')).toBe(true);
        expect(isLexicallyEquivalent('Part\n{\nA=1\n}\n', 'Part\n{\n\tA = 2\n}\n')).toBe(false);
        expect(isLexicallyEquivalent('Part\n{\nA=1 // note\n}\n', 'Part\n{\n\tA = 1 // other\n}\n')).toBe(false);
    });
});
