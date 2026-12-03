import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { writeRules } from './unreached-override.helpers';
import { join } from 'path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { CancellationToken } from 'vscode-languageserver';
import { AbstractNode, AbstractNodeDocument, GroupNode, isGroupNode } from '../../../src/core/ast/ast';
import {
    registerMemberEnumerationSource,
    registerMemberExtensionSource,
} from '../../../src/document/reference-resolver';
import { invalidateEffectiveChainCache } from '../../../src/semantics/effective-group';
import { parseText } from '../../../src/utils/ast.utils';
import { ParserResultRegistrar } from '../../../src/document/parser-result-registrar';
import { perfReset, perfSnapshot } from '../../../src/utils/perf-counters';
import { validateUnreachedOverrides } from '../../../src/features/diagnostics/validator.unreached-override';
import { findingSpanOf } from '../../../src/features/diagnostics/validator';

const dir = mkdtempSync(join(tmpdir(), 'unreached-override-')).replace(/\\/g, '/');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// The shape of the Discord report: a part file whose Stats read the part's own values through `~`.
writeRules(
    `${dir}/thruster.rules`,
    `Part
{
    ThrusterForce = 300
    FuelUsage = 2000
    Components
    {
        Thruster { Force = &~/Part/ThrusterForce }
    }
    Stats
    {
        ThrusterForce = &~/Part/ThrusterForce
        ThrusterPowerUsage = (&~/Part/FuelUsage) / 1000
        Virtual = &../:/FuelUsage
    }
}
`
);

const validate = async (text: string): Promise<{ text: string; findings: string[]; messages: string[] }> => {
    const fsPath = `${dir}/child.rules`;
    writeRules(fsPath, text);
    const errors = await validateUnreachedOverrides(parseText(text, fsPath), text, CancellationToken.None);
    return {
        text,
        findings: errors.map((error) => {
            const span = findingSpanOf(error)!;
            return text.slice(span.start, span.end);
        }),
        messages: errors.map((error) => error.message),
    };
};

describe('an override an inherited member never sees', () => {
    it('is flagged when the inherited Stats read the base value through a plain path', async () => {
        const { findings, messages } = await validate(`Part : <thruster.rules>/Part
{
    ThrusterForce = 500
}
`);
        expect(findings).toEqual(['ThrusterForce = 500']);
        expect(messages[0]).toContain('Stats/ThrusterForce');
        expect(messages[0]).toContain('Components');
        expect(messages[0]).toContain('thruster.rules');
    });

    it('is left alone once the part overrides the reader as well', async () => {
        const { findings } = await validate(`Part : <thruster.rules>/Part
{
    ThrusterForce = 500
    Components : ^/0/Components
    {
        Thruster { Force = &~/Part/ThrusterForce }
    }
    Stats : ^/0/Stats
    {
        ThrusterForce = &~/Part/ThrusterForce
    }
}
`);
        expect(findings).toEqual([]);
    });

    it('is left alone when the base reads through a virtual path', async () => {
        // Only Stats/ThrusterPowerUsage reads FuelUsage plainly. Stats/Virtual follows the inheritor.
        const { messages } = await validate(`Part : <thruster.rules>/Part
{
    FuelUsage = 1000
}
`);
        expect(messages).toHaveLength(1);
        expect(messages[0]).toContain('Stats/ThrusterPowerUsage');
        expect(messages[0]).not.toContain('Virtual');
    });

    it('follows a group the part writes itself into its inherited members', async () => {
        // A sibling read inside an inherited group binds to the base's sibling too.
        writeRules(
            `${dir}/gate.rules`,
            `Part
{
    Components
    {
        Provider { BuffType = Base; ChainsFromBuffType = &BuffType }
    }
}
`
        );
        const { findings } = await validate(`Part : <gate.rules>/Part
{
    Components : ^/0/Components
    {
        Provider : ^/0/Provider
        {
            BuffType = Other
        }
    }
}
`);
        expect(findings).toEqual(['BuffType = Other']);
    });

    it('is left alone for a list entry inheriting its own file root', async () => {
        const { findings } = await validate(`Tags = [civilian]
Ships
[
    :~{ File="a.ship.png"; Tags : ~/Tags [trade] }
]
`);
        expect(findings).toEqual([]);
    });

    it('does not read the sibling entries a list entry inherits along with its own file root', async () => {
        // Every entry inherits the whole list, so reading those copies made the pass quadratic in the
        // list length. The reads are counted rather than timed.
        const entries = Array.from(
            { length: 40 },
            (_, index) => `    :~{ File="${index}.ship.png"; Tags : ~/Tags [trade] }`
        );
        perfReset();
        await validate(`Tags = [civilian]\nShips\n[\n${entries.join('\n')}\n]\n`);
        expect(perfSnapshot().counters['unreached.resolve'] ?? 0).toBe(0);
    });

    it('still reports the rest of the file when a reader names a whole file', async () => {
        writeRules(`${dir}/shot.rules`, `Speed = 1\n`);
        writeRules(
            `${dir}/gun.rules`,
            `Part
{
    Damage = 10
    Components
    {
        Gun { Bullet = &<shot.rules> }
    }
    Stats { Damage = &~/Part/Damage }
}
`
        );
        const { findings } = await validate(`Part : <gun.rules>/Part
{
    Damage = 20
}
`);
        expect(findings).toEqual(['Damage = 20']);
    });

    it('is flagged when the override replaces an alias the reader names', async () => {
        writeRules(
            `${dir}/alias.rules`,
            `Part
{
    Other = 7
    Alias = &Other
    Stats { A = &~/Part/Alias }
}
`
        );
        expect((await validate(`Part : <alias.rules>/Part\n{\n    Alias = 9\n}\n`)).findings).toEqual(['Alias = 9']);
        // The alias still leads to the base's Other, so overriding Other is not seen either.
        expect((await validate(`Part : <alias.rules>/Part\n{\n    Other = 9\n}\n`)).findings).toEqual(['Other = 9']);
    });

    it('names a reader from the group holding the override', async () => {
        const { messages } = await validate(`Part : <thruster.rules>/Part
{
    ThrusterForce = 500
    Stats : ^/0/Stats
    {
        Extra = 1
    }
}
`);
        expect(messages[0]).toContain(', Stats/ThrusterForce, inherited');
    });

    it('finds an inheriting group written as an assignment', async () => {
        const { findings } = await validate(`Part = <thruster.rules>/Part
Copy = { Inner : <thruster.rules>/Part { ThrusterForce = 500 } }
`);
        expect(findings).toEqual(['ThrusterForce = 500']);
    });
});

describe('which overrides and readers the walk reaches', () => {
    it('reports a reader that names the override as its base, on the overriding group name', async () => {
        writeRules(
            `${dir}/hit.rules`,
            `Part
{
    HitOperational { D = 1 }
    HitStructural : &HitOperational { }
}
`
        );
        const { findings, messages } = await validate(`Part : <hit.rules>/Part
{
    HitOperational
    {
        D = 2
    }
}
`);
        expect(findings).toEqual(['HitOperational']);
        expect(messages[0]).toContain('reach HitStructural,');
    });

    it('reports each level of a chain only for the overrides it writes itself', async () => {
        writeRules(`${dir}/chain_base.rules`, `Part\n{\n    F = 1\n    S = &~/Part/F\n}\n`);
        writeRules(`${dir}/chain_mid.rules`, `Part : <chain_base.rules>/Part\n{\n    F = 2\n}\n`);
        expect((await validate(`Part : <chain_base.rules>/Part\n{\n    F = 2\n}\n`)).findings).toEqual(['F = 2']);
        // The leaf writes nothing, so the middle level's finding is not repeated on it.
        expect((await validate(`Part : <chain_mid.rules>/Part\n{\n}\n`)).findings).toEqual([]);
        const leaf = await validate(`Part : <chain_mid.rules>/Part\n{\n    F = 3\n}\n`);
        expect(leaf.findings).toEqual(['F = 3']);
        expect(leaf.messages[0]).toContain('chain_base.rules');
    });

    it('walks an inheriting group inside a list the inheriting group writes', async () => {
        const { findings } = await validate(`Holder : <thruster.rules>/Part
{
    Things
    [
        { Inner : <thruster.rules>/Part { ThrusterForce = 500 } }
    ]
}
`);
        expect(findings).toEqual(['ThrusterForce = 500']);
    });

    it('names three readers and counts the rest', async () => {
        writeRules(
            `${dir}/many.rules`,
            `Part
{
    F = 1
    Stats
    {
        A = &~/Part/F
        B = &~/Part/F
        C = &~/Part/F
        D = &~/Part/F
        E = &~/Part/F
    }
}
`
        );
        const { messages } = await validate(`Part : <many.rules>/Part\n{\n    F = 2\n}\n`);
        expect(messages[0]).toContain('reach Stats/A, Stats/B, Stats/C and 2 more,');
    });

    it('quotes the override the way the part spells it', async () => {
        const { messages } = await validate(`Part : <thruster.rules>/Part\n{\n    thrusterforce = 500\n}\n`);
        expect(messages[0]).toMatch(/^Overriding 'thrusterforce'/);
    });

    it('skips a reader whose reference resolves to nothing and keeps the others', async () => {
        writeRules(
            `${dir}/broken.rules`,
            `Part
{
    F = 1
    Stats
    {
        Broken = &~/Part/Nope
        Good = &~/Part/F
    }
}
`
        );
        const { findings, messages } = await validate(`Part : <broken.rules>/Part\n{\n    F = 2\n}\n`);
        expect(findings).toEqual(['F = 2']);
        expect(messages[0]).toContain('reach Stats/Good,');
        expect(messages[0]).not.toContain('Broken');
    });

    it('leaves a value outside the base alone, even when the part file declares the same name', async () => {
        writeRules(
            `${dir}/constant.rules`,
            `OVERCLOCK { FACTOR = 2 }
Part
{
    Stats { Boosted = &~/OVERCLOCK/FACTOR }
}
`
        );
        const { findings } = await validate(`OVERCLOCK { FACTOR = 5 }\nPart : <constant.rules>/Part\n{\n}\n`);
        expect(findings).toEqual([]);
    });

    it('stops when cancelled', async () => {
        const text = `Part : <thruster.rules>/Part\n{\n    ThrusterForce = 500\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const errors = await validateUnreachedOverrides(parseText(text, `${dir}/child.rules`), text, {
            isCancellationRequested: true,
            onCancellationRequested: CancellationToken.None.onCancellationRequested,
        });
        expect(errors).toEqual([]);
    });

    it('stops between members once cancelled mid-walk', async () => {
        writeRules(
            `${dir}/members.rules`,
            `Part\n{\n    F = 1\n    M1 = &~/Part/F\n    M2 = &~/Part/F\n    M3 = &~/Part/F\n    M4 = &~/Part/F\n}\n`
        );
        const text = `Part : <members.rules>/Part\n{\n    F = 2\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        perfReset();
        // Cancelled as soon as the first reference has been resolved.
        const token = {
            get isCancellationRequested() {
                return (perfSnapshot().counters['unreached.resolve'] ?? 0) > 0;
            },
            onCancellationRequested: CancellationToken.None.onCancellationRequested,
        };
        await validateUnreachedOverrides(parseText(text, `${dir}/child.rules`), text, token);
        expect(perfSnapshot().counters['unreached.resolve']).toBe(1);
    });
});

describe('members a mod manifest merges in', () => {
    afterEach(() => {
        registerMemberEnumerationSource(undefined);
        registerMemberExtensionSource(undefined);
        invalidateEffectiveChainCache();
    });

    /**
     * Makes the manifest merge `member` into the part group of `document`, replacing what it holds.
     *
     * @param document the parsed part file.
     * @param name the member name.
     * @param member the merged declaration, from another file.
     */
    const inject = (document: AbstractNodeDocument, name: string, member: AbstractNode): void => {
        const part = document.elements.find((element) => isGroupNode(element));
        registerMemberEnumerationSource((node) =>
            node === part ? [{ name, precedence: 'replaces', value: member }] : []
        );
        registerMemberExtensionSource((node, wanted) => (node === part && wanted === name ? member : undefined));
        invalidateEffectiveChainCache();
    };

    it('does not flag an override the manifest writes rather than this file', async () => {
        const text = `Part : <thruster.rules>/Part\n{\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const document = parseText(text, `${dir}/child.rules`);
        const manifest = parseText(`Mod\n{\n    ThrusterForce = 500\n}\n`, `${dir}/mod.rules`);
        inject(document, 'ThrusterForce', (manifest.elements[0] as GroupNode).elements[0]);
        expect(await validateUnreachedOverrides(document, text, CancellationToken.None)).toEqual([]);
    });

    it('does not walk an inheriting group the manifest merges in', async () => {
        // Its members live in the manifest, so a finding on them would point into another file.
        const text = `Part : <thruster.rules>/Part
{
}
`;
        writeRules(`${dir}/child.rules`, text);
        const document = parseText(text, `${dir}/child.rules`);
        const manifest = parseText(
            `Mod
{
    Sub : <thruster.rules>/Part { ThrusterForce = 500 }
}
`,
            `${dir}/mod.rules`
        );
        inject(document, 'Sub', (manifest.elements[0] as GroupNode).elements[0]);
        expect(await validateUnreachedOverrides(document, text, CancellationToken.None)).toEqual([]);
    });

    it('does not read a merged-in group as an inherited reader', async () => {
        const text = `Part : <thruster.rules>/Part\n{\n    ThrusterForce = 500\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const document = parseText(text, `${dir}/child.rules`);
        const manifest = parseText(
            `Mod\n{\n    Stats { ThrusterForce = &~/Part/ThrusterForce }\n}\n`,
            `${dir}/mod.rules`
        );
        inject(document, 'Stats', (manifest.elements[0] as GroupNode).elements[0]);
        const errors = await validateUnreachedOverrides(document, text, CancellationToken.None);
        expect(errors.map((error) => error.message).join('\n')).not.toContain('Stats/');
        expect(errors[0].message).toContain('reach Components/Thruster,');
    });
});

describe('which targets count as the base value', () => {
    it('leaves a value in another group of the base file alone, even under the same name', async () => {
        writeRules(`${dir}/consts.rules`, `Consts { F = 1 }\nPart\n{\n    Stats { A = &~/Consts/F }\n}\n`);
        expect((await validate(`Part : <consts.rules>/Part\n{\n    F = 2\n}\n`)).findings).toEqual([]);
    });

    it('leaves a reference to the base group itself alone', async () => {
        writeRules(`${dir}/self.rules`, `Part\n{\n    F = 1\n    Stats { Me = &~/Part }\n}\n`);
        expect((await validate(`Part : <self.rules>/Part\n{\n    F = 2\n}\n`)).findings).toEqual([]);
    });

    it('leaves a group the part replaces with a plain value alone', async () => {
        writeRules(`${dir}/scalar.rules`, `Part\n{\n    Stats { X = 1 }\n    Other = &~/Part/Stats/X\n}\n`);
        expect((await validate(`Part : <scalar.rules>/Part\n{\n    Stats = 5\n}\n`)).findings).toEqual([]);
    });

    it('leaves a group the part replaces without the member read', async () => {
        writeRules(`${dir}/replaced.rules`, `Part\n{\n    Stats { X = 1 }\n    Other = &~/Part/Stats/X\n}\n`);
        expect((await validate(`Part : <replaced.rules>/Part\n{\n    Stats { Y = 2 }\n}\n`)).findings).toEqual([]);
    });

    it('flags an override written as a bare name', async () => {
        writeRules(`${dir}/bare.rules`, `Part\n{\n    F = 1\n    S = &~/Part/F\n}\n`);
        expect((await validate(`Part : <bare.rules>/Part\n{\n    F\n}\n`)).findings).toEqual(['F']);
    });

    it('underlines the name of a list the part overrides', async () => {
        writeRules(`${dir}/vals.rules`, `Part\n{\n    Values [1, 2]\n    S = &~/Part/Values\n}\n`);
        expect((await validate(`Part : <vals.rules>/Part\n{\n    Values [3]\n}\n`)).findings).toEqual(['Values']);
    });

    it('judges a reference into a list by the list, and offers no fix for it', async () => {
        // An element can only be named by its index, so the copy cannot be proven and the virtual
        // form has no member to name.
        writeRules(`${dir}/element.rules`, `Part\n{\n    Values [1, 2]\n    S = &~/Part/Values/0\n}\n`);
        const text = `Part : <element.rules>/Part\n{\n    Values [3]\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const errors = await validateUnreachedOverrides(
            parseText(text, `${dir}/child.rules`),
            text,
            CancellationToken.None
        );
        expect(errors.map((error) => error.message)).toEqual([
            expect.stringContaining("Overriding 'Values' does not reach S,"),
        ]);
        expect(errors[0].data).toBeUndefined();
    });

    it('reads through a reference whose path names a file of its own', async () => {
        // The middle level reads the base explicitly by file, so the `~` rewrite would name the wrong
        // file and the copy still reads the base: the finding stands without a fix.
        writeRules(`${dir}/far.rules`, `Part\n{\n    F = 1\n}\n`);
        writeRules(`${dir}/near.rules`, `Part : <far.rules>/Part\n{\n    S = &<far.rules>/Part/F\n}\n`);
        const text = `Part : <near.rules>/Part\n{\n    F = 2\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const errors = await validateUnreachedOverrides(
            parseText(text, `${dir}/child.rules`),
            text,
            CancellationToken.None
        );
        expect(errors.map((error) => error.message)).toEqual([expect.stringContaining('inherited from far.rules')]);
        expect(errors[0].data).toBeUndefined();
    });

    it('names exactly three readers without a count', async () => {
        writeRules(
            `${dir}/three.rules`,
            `Part\n{\n    F = 1\n    Stats\n    {\n        A = &~/Part/F\n        B = &~/Part/F\n        C = &~/Part/F\n    }\n}\n`
        );
        const { messages } = await validate(`Part : <three.rules>/Part\n{\n    F = 2\n}\n`);
        expect(messages[0]).toContain('reach Stats/A, Stats/B, Stats/C,');
    });

    it('copies a group member without a name of its own whole', async () => {
        writeRules(
            `${dir}/anon.rules`,
            `Part\n{\n    F = 1\n    Effects\n    {\n        { R = &~/Part/F }\n    }\n}\n`
        );
        const { messages } = await validate(`Part : <anon.rules>/Part\n{\n    F = 2\n}\n`);
        expect(messages[0]).toContain('reach Effects,');
    });

    it('skips a member the base declares without a value', async () => {
        writeRules(`${dir}/void.rules`, `Part\n{\n    F = 1\n    v_Void\n    S = &~/Part/F\n}\n`);
        expect((await validate(`Part : <void.rules>/Part\n{\n    F = 2\n}\n`)).findings).toEqual(['F = 2']);
    });
});

describe('where the inheriting group sits', () => {
    it('reads a base in the same file from a group inside a list', async () => {
        const { findings } = await validate(
            `Base\n{\n    F = 1\n    S = &~/Base/F\n}\nThings\n[\n    { Inner : ~/Base { F = 2 } }\n]\n`
        );
        expect(findings).toEqual(['F = 2']);
    });

    it('tells a base at the depth of an ancestor from the ancestor itself', async () => {
        const { findings } = await validate(
            `Base\n{\n    F = 1\n    S = &~/Base/F\n}\nHolder\n{\n    Child : ~/Base { F = 2 }\n}\n`
        );
        expect(findings).toEqual(['F = 2']);
    });

    it('cannot address a base that is a list element, and says nothing rather than guessing', async () => {
        const { findings } = await validate(`List\n[\n    { F = 1; S = &F }\n]\nChild : ~/List/0 { F = 2 }\n`);
        expect(findings).toEqual([]);
    });

    it('reads a base of another file next to one the group inherits from its own file root', async () => {
        writeRules(`${dir}/ext.rules`, `X = 1\nR = &X\n`);
        const { findings } = await validate(`F = 1\nList\n[\n    : ~, <ext.rules> { X = 2 }\n]\n`);
        expect(findings).toEqual(['X = 2']);
    });

    it('names a reader through a group the part writes without inheriting', async () => {
        writeRules(
            `${dir}/wrap.rules`,
            `Part\n{\n    F = 1\n    Wrap\n    {\n        Comp { R = &~/Part/F }\n    }\n}\n`
        );
        const { messages } = await validate(
            `Part : <wrap.rules>/Part\n{\n    F = 2\n    Wrap\n    {\n        Comp : <wrap.rules>/Part/Wrap/Comp { X = 1 }\n    }\n}\n`
        );
        expect(messages[0]).toContain('reach Wrap/Comp/R,');
    });

    it('resolves a base member read by several inheritors once', async () => {
        writeRules(
            `${dir}/once.rules`,
            `Part\n{\n    Components\n    {\n        P { BuffType = Base; Chains = &BuffType }\n        A : ~/Part/Components/P { BuffType = One }\n        B : ~/Part/Components/P { BuffType = Two }\n    }\n}\n`
        );
        perfReset();
        const errors = await validateUnreachedOverrides(
            parseText(readFileSync(`${dir}/once.rules`, 'utf-8'), `${dir}/once.rules`),
            readFileSync(`${dir}/once.rules`, 'utf-8'),
            CancellationToken.None
        );
        expect(errors).toHaveLength(2);
        // Both inheritors are written on one line, so no copy is attempted, and the shared reference
        // is resolved once for the two of them.
        expect(perfSnapshot().counters['unreached.resolve']).toBe(1);
    });
});

describe('the last shapes the mutation sweep found untested', () => {
    /**
     * Runs the pass over a child file.
     *
     * @param text the child file's source.
     * @returns the findings with their underlined text.
     */
    const run = async (text: string) => {
        writeRules(`${dir}/child.rules`, text);
        const errors = await validateUnreachedOverrides(
            parseText(text, `${dir}/child.rules`),
            text,
            CancellationToken.None
        );
        return errors.map((error) => {
            const span = findingSpanOf(error)!;
            return { text: text.slice(span.start, span.end), message: error.message, data: error.data };
        });
    };

    it('reads a member written with nothing after its equals sign', async () => {
        // `E =` in the base binds no value, and the part's `F =` overrides with none.
        writeRules(`${dir}/empty.rules`, `Part\n{\n    F = 1\n    S = &~/Part/F\n    E =\n}\n`);
        const findings = await run(`Part : <empty.rules>/Part\n{\n    F =\n}\n`);
        expect(findings.map((finding) => finding.text)).toEqual(['F']);
    });

    it('offers no base rewrite when the base was parsed from text nobody recorded', async () => {
        const base = `${dir}/unrecorded.rules`;
        const source = `Part\n{\n    F = 1\n    S = &~/Part/F\n}\n`;
        writeRules(base, source);
        ParserResultRegistrar.instance.setResult(base, parseText(source, base));
        try {
            const findings = await run(`Part : <unrecorded.rules>/Part\n{\n    F = 2\n}\n`);
            expect(findings.map((finding) => finding.text)).toEqual(['F = 2']);
            expect(findings[0].data).toBeUndefined();
        } finally {
            ParserResultRegistrar.instance.removeResult(base);
        }
    });

    it('leaves the name of an anonymous group out of the reader it holds', async () => {
        writeRules(
            `${dir}/anonframe.rules`,
            `Part\n{\n    F = 1\n    Wrap\n    {\n        Comp { R = &~/Part/F }\n    }\n}\n`
        );
        const findings = await run(
            `Part : <anonframe.rules>/Part\n{\n    F = 2\n    Things\n    [\n        { Comp : <anonframe.rules>/Part/Wrap/Comp { X = 1 } }\n    ]\n}\n`
        );
        // The base's own Wrap/Comp is read too. The reader in the list entry carries no leading slash.
        expect(findings[0].message).toContain(', Comp/R,');
    });

    it('offers the base rewrite on its own when no copy can be written', async () => {
        writeRules(`${dir}/rewriteonly.rules`, `Part\n{\n    F = 1\n    S = &~/Part/F\n}\n`);
        const [finding] = await run(`Part : <rewriteonly.rules>/Part { F = 2 }\n`);
        expect(finding.data?.rewrite).toBeUndefined();
        expect(finding.data?.virtualize?.changes).toHaveLength(1);
    });

    it('falls back to tabs when the part indents its members unevenly', async () => {
        // The part sits inside another group, so the reader climbs with `..` rather than naming the
        // file root, and the copy reads the part's own F from there.
        writeRules(`${dir}/uneven.rules`, `Part\n{\n\tF = 1\n\tStats\n\t{\n\t\tS = &../F\n\t}\n}\n`);
        const text = `Holder\n{\n  Part : <uneven.rules>/Part\n  {\n     F = 2\n  }\n}\n`;
        const [finding] = await run(text);
        expect(finding.data?.rewrite?.edits[0].newText).toBe(
            '\n     Stats : ^/0/Stats\n     {\n     \tS = &../F\n     }'
        );
    });

    it('does not write into a part left open', async () => {
        const findings = await run(`Part : <thruster.rules>/Part\n{\n    ThrusterForce = 500\n`);
        expect(findings.map((finding) => finding.text)).toEqual(['ThrusterForce = 500']);
        expect(findings[0].data?.rewrite).toBeUndefined();
    });

    it('refuses a copy whose named member stays the base one even though it leads to the same value', async () => {
        // S names the base file outright, so a copy still names the base's X, which the part
        // overrides, even though both lead on to the base's Y.
        writeRules(`${dir}/explicit.rules`, `Part\n{\n    Y = 1\n    X = &Y\n    S = &<explicit.rules>/Part/X\n}\n`);
        const [finding] = await run(`Part : <explicit.rules>/Part\n{\n    X = &~/Part/Y\n}\n`);
        expect(finding.message).toContain('reach S,');
        expect(finding.data?.rewrite).toBeUndefined();
    });

    it('does not rewrite a reference to a member of a list entry, which the rewrite cannot name', async () => {
        writeRules(`${dir}/entryfield.rules`, `Part\n{\n    Things [ { F = 1 } ]\n    S = &~/Part/Things/0/F\n}\n`);
        const [finding] = await run(`Part : <entryfield.rules>/Part\n{\n    Things [ { F = 2 } ]\n}\n`);
        expect(finding.message).toContain("Overriding 'Things' does not reach S,");
        expect(finding.data?.virtualize).toBeUndefined();
    });

    it('follows a bare alias written inside a list to the member it names', async () => {
        writeRules(`${dir}/listalias.rules`, `Part\n{\n    Other = 7\n    Alias = &Other\n    Values [ &Alias ]\n}\n`);
        const findings = await run(`Part : <listalias.rules>/Part\n{\n    Alias = 9\n}\n`);
        expect(findings.map((finding) => finding.message)).toEqual([
            expect.stringContaining("Overriding 'Alias' does not reach Values,"),
        ]);
    });
});

describe('how a finding reads', () => {
    it('is information, since a base reading its own value can be meant', async () => {
        writeRules(`${dir}/severity.rules`, `Part\n{\n    F = 1\n    S = &~/Part/F\n}\n`);
        const text = `Part : <severity.rules>/Part\n{\n    F = 2\n}\n`;
        writeRules(`${dir}/child.rules`, text);
        const [error] = await validateUnreachedOverrides(
            parseText(text, `${dir}/child.rules`),
            text,
            CancellationToken.None
        );
        expect(error.severity).toBe('information');
    });

    it('names the override from the group writing it, however deep that group sits', async () => {
        writeRules(`${dir}/deep.rules`, `Part\n{\n    F = 1\n    Stats { S = &../F }\n}\n`);
        const { messages } = await validate(
            `Holder\n{\n    Part : <deep.rules>/Part\n    {\n        F = 2\n    }\n}\n`
        );
        expect(messages[0]).toMatch(/^Overriding 'F' /);
    });

    it('names an override several levels down by its path', async () => {
        writeRules(
            `${dir}/forcereader.rules`,
            `Part\n{\n    Components\n    {\n        Thruster { Force = 1 }\n    }\n    Stats { F = &~/Part/Components/Thruster/Force }\n}\n`
        );
        const deeper = await validate(
            `Part : <forcereader.rules>/Part\n{\n    Components : ^/0/Components\n    {\n        Thruster : ^/0/Thruster\n        {\n            Force = 9\n        }\n    }\n}\n`
        );
        expect(deeper.messages[0]).toMatch(/^Overriding 'Components\/Thruster\/Force' /);
    });

    it('names every base file the readers come from', async () => {
        writeRules(`${dir}/first-base.rules`, `Part\n{\n    F = 1\n    A = &~/Part/F\n}\n`);
        writeRules(`${dir}/third-base.rules`, `Part : <first-base.rules>/Part\n{\n    F = 1\n    C = &~/Part/F\n}\n`);
        const both = await validate(`Part : <third-base.rules>/Part\n{\n    F = 2\n}\n`);
        expect(both.messages[0]).toContain('inherited from first-base.rules, third-base.rules:');
    });
});
