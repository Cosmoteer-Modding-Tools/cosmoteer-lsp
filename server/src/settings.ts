// Must match the `cosmoteerLSPRules.maxNumberOfProblems` default in package.json and the JetBrains
// default in CosmoteerSettings.kt. A client that does not answer `workspace/configuration` falls back
// to this number, so a lower value here silently truncates the Problems panel with no explanation.
export const MAX_NUMBER_OF_PROBLEMS = 100;

// The settings contributed by the extension (see package.json `cosmoteerLSPRules.*`).
export interface CosmoteerSettings {
    maxNumberOfProblems: number;
    cosmoteerPath: string;
    trace: {
        server: 'off' | 'messages' | 'verbose';
    };
    ignorePaths: string[];
    diagnostics: {
        // When true (the default), validate every `.rules` file the scope below covers, not just the
        // files open in the editor, so the Problems panel describes the mod rather than the tabs.
        // The scan is cached on disk per file, so only the first open of a project pays for it.
        // Turn it off on a low-memory machine: the pass holds every scanned file's AST while it runs.
        validateWholeWorkspace: boolean;
        // Which files the whole-workspace pass covers. 'modRulesReachable' (the default) restricts
        // it to the files the game can actually load: the closure of the mod.rules action sources,
        // their includes and inheritance, plus the strings folder, so backups, templates and other
        // dead content stop flooding the Problems panel. 'allFiles' validates every `.rules` under
        // the workspace folders instead. A workspace with no manifest to scope by is unrestricted
        // either way, and files open in the editor always validate either way.
        workspaceValidationScope: 'allFiles' | 'modRulesReachable';
        // When true (the default), flag a component `ID<…>` reference (e.g. `OperationalToggle =
        // IsOperational`) whose id names no component anywhere in the part, its inherited bases, or
        // its include-valued components blocks. Only runs once the game `Data` tree is indexed
        // (inherited vanilla bases must resolve). Runtime-injected engine components and fields with
        // non-sibling semantics are excluded.
        validateComponentReferences: boolean;
        // When true (the default), flag a cross-file `ID<…>` reference (a GUI toggle/color/targeter/
        // trigger id) whose id names no declaration of that kind anywhere in the project. Only runs
        // once the game `Data` tree is indexed, since a reference to a vanilla-declared id would
        // otherwise be a false positive.
        validateCrossFileReferences: boolean;
        // When true (the default), flag a group that is missing a schema-required field, checking the
        // inheritance chain so a field supplied by a base does not count as missing. The schema's
        // required flag is derived from real C# signals and cross-file templates are absorbed by a
        // project-wide index. Can be turned off to skip the one-time project index build it performs.
        validateRequiredFields: boolean;
        // When true (the default), flag an inline `_`-prefixed shader constant a material sets that the
        // referenced `.shader` declares no uniform for (a typo such as `_hotColr`), and one whose value
        // is the wrong shape for its type. Only fires when the shader resolves on disk (otherwise the
        // names cannot be judged). The handful of dead constant keys the game itself ships are skipped.
        validateShaderConstants: boolean;
        // When true (the default), run lightweight diagnostics on `.shader` files themselves: an
        // `#include` whose target does not exist, a `_`-prefixed uniform read that no file in the
        // include chain declares, and a call to a function that is neither an HLSL intrinsic nor
        // defined in scope. It is a lexical check (not an HLSL compiler) built to stay false-positive-
        // free: the undeclared-symbol checks only run when the whole include chain is readable, so a
        // shader whose base include lives in an unconfigured game path is left unchecked.
        validateShaderCode: boolean;
        // When true (the default), flag a localization key (`NameKey = "Parts/Foo"`, a C# `KeyString`)
        // whose path is declared in no language strings file in the project. Only literal key paths are
        // checked (reference-valued keys `&<…>/NameKey` are validated as references), and matching is
        // case-insensitive (the game resolves keys case-folded). Only runs once the game `Data` tree is
        // indexed, since a mod's reference to a vanilla key would otherwise false-positive.
        validateLocalizationKeys: boolean;
        // When true (the default), hint at a `,`/`;` separator that a line break already makes
        // redundant (ObjectText ends every entry at an unsuppressed newline, so separators are only
        // needed between entries on the same line). Hint severity keeps it out of the Problems
        // panel. Vanilla itself ships hundreds of such separators.
        validateRedundantSeparators: boolean;
        // When true (the default), warn about a block comment the game leaves open: its ObjectText
        // scanner closes a comment only when the run of `*` before the closing `/` is odd, so a
        // banner such as `/**** X ****/` runs on to the next `*/` and swallows everything in
        // between. Warning severity, since the file silently loses content when the mod loads.
        validateUnclosedComments: boolean;
        // When true (the default), hint at a field the game provably ignores: its group resolves to
        // a schema class that does not declare the name, and no reference in the file reads it (so
        // the constant idiom `X = foo.png` + `&X` stays untouched). Comes with a remove quick fix.
        // Hint severity keeps it out of the Problems panel.
        validateIgnoredFields: boolean;
        // When true (the default), fade a field that restates the game's own default, so deleting it
        // is a no-op. Only judged inside groups with no inheritance list: a base can set a non-default
        // value that an explicitly-written default deliberately overrides. Required fields, fields the
        // game never reads, and fields any reference in the file reads are left alone. Hint severity
        // keeps it out of the Problems panel.
        validateDefaultValues: boolean;
        // When true (the default), fade a SCREAMING_CASE constant that nothing reads, including a
        // chain of constants that only read each other and never reach a field. Only judged when no
        // other file in the project spells the name, so a constant read from another file (or by a
        // mod that ships a `.dll`) is left alone. Hint severity keeps it out of the Problems panel.
        validateUnusedConstants: boolean;
        // When true (the default), hint at a group whose fields several other files of the same mod
        // write word for word, which could live in one shared base file all of them inherit, the way
        // the game's own data and the larger mods are written. Carries the "extract shared base"
        // refactoring, so turning it off removes both the hint and the offer. Only fields that mean
        // the same thing from a base file are counted, and only the files of the mod being edited are
        // ever rewritten. Hint severity keeps it out of the Problems panel.
        validateDuplicateFields: boolean;
        // When true (the default), fade a field whose value the group already inherits, so writing it
        // leaves the game exactly where deleting it would. Carries a remove quick fix. Only judged
        // when the whole inheritance chain could be read and neither copy carries a reference that
        // means something different from where it is written. Hint severity keeps it out of the
        // Problems panel.
        validateRedundantOverrides: boolean;
        // When true (the default), flag an override that an inherited member never sees: the base
        // reads the value through a plain `&` path, which resolves in the base's own file, so a part
        // overriding `ThrusterForce` still shows the base's number in its inherited `Stats`.
        validateUnreachedOverrides: boolean;
        // When true (the default), check a `mod.rules` manifest against the metadata the game reads
        // from it: a missing or malformed `ID`/`Name`, which stops the mod loading at all, a field
        // name that is a near miss of a real one, and a declared `StringsFolder`, `Logo` or
        // ship-library folder that is not on disk. Field names are matched ignoring case, the way
        // the game binds them. A name the game does not know but that is nothing like a real field
        // is left alone, since mods keep their own keys in the manifest for loaders that ship a
        // `.dll`.
        validateModManifest: boolean;
        // When true (the default), fade a part-grid value the part own size puts out of the game
        // reach: a door location that is not a cell beside the part, a blocked-travel cell or a
        // per-cell map key outside it. A PhysicalRect that leaves the part and a door presence
        // toggle whose cell is inside the part are errors instead, since the game throws on the
        // first while reading the part and on the second when the part is created. Only values
        // written on a part that declares its own ID are judged, and Size is read through the
        // inheritance chain. The resource checks warn instead: a storage access point or a resource
        // grid rect that lands on cells the part does not own, and a resource sink on a part crew
        // cannot walk through, all of which can end a resource search with an index error.
        validatePartGeometry: boolean;
        // When true (the default), flag a galaxy generator whose `Spawners` list builds a map the
        // game cannot use: a career generator running no `RandomSectorTypes`, which silently puts
        // every system on the first sector type; a `ProgressionNodeTiers` priority reaching past
        // the array its own `DesiredTierDeltas` sizes; a `ConnectionRadius` at or below the node
        // spacing, which leaves the galaxy with no routes; and a `StartingNodePicker` window or
        // candidate count that keeps no node. A list whose elements cannot all be resolved is left
        // alone rather than half judged.
        validateGalaxyGenerators: boolean;
        // When true (the default), flag a resource storage composed out of itself. A
        // `MultiResourceStorage` asks every storage it names how much it holds and an
        // `InlineResourceConverter` asks the one it converts from, neither carrying a visited
        // set, so a ring is unbounded recursion the first time the part is built and the process
        // disappears without a dialog. The graph is the part's folded `Components` dictionary, and
        // a part whose components could not be read in full is left alone.
        validateStorageCycles: boolean;
        // When true (the default), flag a number the class reading it cannot survive, which the
        // schema cannot express and the division check cannot see because the value is well formed
        // where it stands. A continuous beam with no positive `HitInterval` loops without advancing
        // its clock, an `InlineResourceConverter` quantity below one is divided by, a
        // `ShipIconGlowShipScale` of zero sizes a render target from an infinity, and nugget art
        // sliced into more tiers than `MaxPerNugget` divides by an empty tier. Read through the
        // inheritance fold, and silent on a chain it could not read to the end.
        validateNumericDomains: boolean;
        // When true (the default), flag a storage whose `MaxResourcesPickUp` or `InitPickUp` is
        // above the `MaxPerNugget` of the resource it hands out. The storage subtracts the whole
        // amount from itself and the crew's setter clamps what arrives to one stack, so the
        // difference is destroyed. The stack is read out of the resource file the id names, with a
        // manifest replacement of that member applied. Two files declaring one id, or a resource
        // that writes no stack at all, are left unjudged. Needs the game `Data` tree indexed.
        validateResourcePickups: boolean;
        // When true (the default), report a weapon's `DefaultWeaponCoverage` or
        // `MatchWeaponCoverage` written in a way the game silently ignores or that breaks the
        // weapon: an arc missing the turret's physical arc, a negative width, a range of zero or
        // less, a `RestPosition` outside 0 to 1, and a match naming the weapon itself, a component
        // that is not a weapon, or a weapon that matches another one. Fields the weapon kind never
        // reads are faded. Read through the inheritance fold, and silent on a chain it could not
        // read to the end.
        validateWeaponCoverage: boolean;
        // When true (the default), report a music or codex script the game's compiler refuses. Since
        // 0.30.5 these fields are a small expression language rather than Python, and a script that
        // does not compile stops the rules from loading. The message is the game's own.
        validateScripts: boolean;
        // When true (the default), flag an id two files of one mod both register for the same game
        // collection, which the game resolves by keeping one entry and dropping the rest. Only a
        // declaration the mod actually wires in through a manifest action or a game-root alias
        // counts, so an inheritance template carrying a leftover ID is left alone, as is a mod that
        // ships alternative manifests. Built-in ships and techs are out of scope, since a name that
        // could mean either collection cannot decide a collision.
        validateDuplicateIds: boolean;
        // When true (the default), report an id this project only resolves because an installed mod
        // declares it, while the manifest does not list that mod under Dependencies. The rescue is
        // silent, so the file reads as correct on the author's machine and names nothing for
        // everybody else. One finding per file and per mod, and never a full dependency audit: an id
        // both mods declare resolves in the project and never reaches the installed-mod consult.
        validateUndeclaredDependencies: boolean;
        // When true (the default), report a buff modifier, buff clamp or buff toggle naming a buff
        // its own part never receives. The game registers a part with a buff manager once per entry
        // of its ReceivableBuffs and never otherwise, so a buff outside that set has no value on the
        // part at any point, and supplying it from the same part does not help. The set is folded
        // through the whole inheritance chain, and nothing is judged when any hop of that chain
        // cannot be read.
        validateUnreceivableBuffs: boolean;
        // When true (the default), report a path-shaped field whose file or folder is not on disk.
        // Covers the values the asset check cannot reach, because it recognises a path by its
        // extension and these carry one the game alone knows: a music track, a markov name file,
        // and the folder fields a ship library or a texture set is read from. The path is resolved
        // the way the game resolves it, against the folder of the file it is written in.
        validatePaths: boolean;
        // When true (the default), hint at a damage level whose art is stretched differently from
        // the other levels of its own sprite list. The game draws every level into the quad its
        // Size names, so a level whose pixel aspect over quad aspect differs from its siblings
        // squashes or rotates the moment the part takes that damage. Only levels whose file and
        // size can both be read are compared, and the first readable level sets the stretch the
        // rest are judged against. Hint severity keeps it out of the Problems panel.
        validateSpriteGeometry: boolean;
        // When true (the default), report a sprite naming a render layer the ship that draws it does
        // not declare. The game indexes the ship's own `RenderLayers` map when it first draws the
        // part and throws when the id is not in it, so a typo and a layer borrowed from another ship
        // class both crash rather than draw nothing. Layers a mod adds to a ship count as that ship's.
        validateRenderLayers: boolean;
        // When true (the default), hint at a particle data channel a file computes and nothing in
        // the effect ever reads, which is what a channel name misspelled on one side of the pair
        // leaves behind. The effect's shared body is folded in first, in both directions, and a file
        // whose readers cannot all be seen is left alone rather than judged on half of them. Hint
        // severity keeps it out of the Problems panel. Needs the game folder.
        validateUnusedParticleChannels: boolean;
        // When true (the default), report a manifest action of this mod that aims at a node an
        // installed mod already takes for itself. The game applies mods in ordinal order of their
        // manifest ID and the last writer of a node is the one that stands, so with both enabled
        // one of the two changes is simply not there. Overrides are compared by the members they
        // write, since an override merges member by member and two mods writing different members
        // of one group both take effect.
        validateModConflicts: boolean;
        // When true (the default), fade a field a sibling switches off, so it reads as the dead
        // weight it is rather than as a setting that does something. The relations come from the
        // reader branches in the game's own code (a converter's `MinFromQuantityForConversion` is
        // read only beside the `FromStorage` shorthand, a sprite grid's `RectType` only while
        // `GridSize` is unwritten). Carries a remove quick fix. Hint severity keeps it out of the
        // Problems panel.
        validateInertFields: boolean;
        // When true (the default), compare the language strings files of the mod against each
        // other: a language that declares fewer keys than the languages beside it, which leaves a
        // player reading it looking at the key path, and a translation that drops or invents one of
        // the placeholder slots the English text carries. Only the mod's own files are compared,
        // and only against the languages in the same folder. The game's own translations are not
        // complete either, and none of that is a mod author's to fix.
        validateLocalizationCoverage: boolean;
        // When true (the default), hint at a part category, part feature, ship tag or other
        // usage-defined name written once in the project that is one slip from a name several
        // files write. Such a name exists because a file writes it, so nothing rejects a
        // misspelled one and the list meant to read it silently never matches. Only a difference
        // shaped like a typing slip counts, since naming a variant one character apart is an
        // idiom of its own.
        validateMarkerVocabulary: boolean;
        // When true (the default), check the media-effect bucket registry against what the engine
        // reads out of it: a bucket name a second entry repeats, which the game refuses to load,
        // a list longer than the band the engine gives it, and a registry with no `default_bullet`
        // in it, which is the bucket every bullet sprite falls back to when it names none.
        validateEffectBuckets: boolean;
        // When true (the default), report a part naming itself as the part it leaves behind when it is
        // destroyed. The engine asks that replacement what it costs and drops with no guard against coming
        // back to where it started, so such a part takes the process down.
        validateUnderlyingParts: boolean;
        // When true (the default), check a bullet component set against the order the game builds it in: a
        // second physics component, no physics component at all, and a hit or a targetable written above
        // the physics component, which reads a physics body that is not there yet.
        validateBulletComponents: boolean;
        // When true (the default), report a buff provider chaining from a buff its own part cannot receive.
        // The game checks this while reading the part and throws outright, so the whole data tree fails to
        // load and the game does not start.
        validateChainedBuffReceivable: boolean;
        // When true (the default), report a range written the wrong way round where the class reading it
        // cares: the whole-number roll refuses a high end below its low one rather than swapping them, and
        // a compared window the wrong way round is one nothing can fall into.
        validateValueRanges: boolean;
        // When true (the default), report a value that divides by zero. The game's evaluator answers NaN,
        // which a fractional field stores and a whole-number field refuses with an overflow while loading.
        validateDivisionByZero: boolean;
        // When true (the default), check the markup of a language file's strings. The game hands every
        // string it draws to a markup reader and answers a failure by drawing the string again with its
        // tags as plain text, saying nothing, so a single unclosed tag reaches the player as markup. Each
        // tag is judged against the element the reader would run for it, attributes and values included.
        validateColorValues: boolean;
        validateTextMarkup: boolean;
        // When true (the default), report a part component chain that comes back to a component it has
        // already been through. Neither the reading side nor the running side carries a visited set, so a
        // closed chain takes the process down the moment the part is created.
        validateChainedToCycles: boolean;
        // When true (the default), report a field the game reads and then acts on wrongly: an `ExcludeID`
        // the engine adds to the list of parts a criteria matches rather than the one it excludes, a flag
        // the toggled blend sprite generator never reads, and a drag exponent that collapses its formula.
        validateMishandledFields: boolean;
        // When true (the default), check an enum value against the class that reads it rather than against
        // its enum: a fixed weapon reads one of the seven target types, a bullet target search four, and a
        // beam refuses the frame of reference a bullet takes. The rest throw where the game reads them.
        validateRefusedEnumValues: boolean;
        // When true (the default), check a blend sprite situation code against what the engine can expand:
        // a character other than `0`, `1` or `*`, which throws the first time the sprite is drawn, and a
        // code whose length does not match the slot it is written in.
        validateBlendSpriteCodes: boolean;
        // When true (the default), check an indicator sprite component's `HidesIndicators` against the
        // list it is written in: an index naming its own indicator, which the game refuses to load, and an
        // index past the end of the list, which fails the load with an index error carrying no message.
        validateIndicatorIndexes: boolean;
    };
    codeMods: {
        // When true (the default), a mod that ships a `.dll` has its own serializable types, fields
        // and `Type=` discriminators read out of the assembly and merged into the schema, so its
        // components validate, complete and hover like built-in ones. Turning it off skips the
        // discovery walk entirely and leaves the shipped schema alone, at the price of every type
        // such a mod adds being reported as an unknown discriminator.
        enabled: boolean;
        // When true (the default), the assemblies the merge came from are watched, so a mod
        // installed, updated or rebuilt while the editor is open is picked up on its own. Turning it
        // off keeps the startup merge but makes `Cosmoteer: Rebuild Schema from Code Mod Assemblies`
        // the only way to pick up a change. Costs nothing while idle. Each change re-walks the mod
        // folders.
        autoRefresh: boolean;
    };
    codeLens: {
        // When true (the default), the first line of a `.rules` file of a mod carries a lens saying
        // whether the mod loads the file at all. The game loads the closure of its manifest's action
        // sources plus their includes, and a file outside that closure is content the game never
        // sees, which nothing in the file itself says.
        showFileReachability: boolean;
    };
    inlayHints: {
        // When true (the default), a reference whose target is a group in the game's
        // ModifiableValue shape (`Arc { BaseValue = 160d }`) is annotated with that member:
        // `Arc = &~/…/ArcShield/Arc` renders ` /BaseValue = 160d`. The BaseValue is what the
        // reference effectively supplies at runtime, and it is otherwise invisible without
        // following the reference by hand.
        showBaseValue: boolean;
        // When true (the default), a reference whose target is not a number is annotated with what
        // it points at: the written value, a list's entries, a group's fields, or the name of the
        // file it names. Cut to one short label, since the hint sits inside the line of code.
        showTargetValue: boolean;
    };
    hover: {
        // When true (the default), a hover over a computed value lists every reference the
        // evaluation replaced with a number, the number it stood for, and the file and line that
        // number was read from. The computed number is otherwise the only thing on screen, so
        // checking where it came from means following every reference by hand.
        showSubstitutions: boolean;
        // When true (the default), a hover over a modifiable value lists the modifiers folded onto
        // its base number, what drives each one, the clamp it puts on the result, and which part
        // supplies the buff. The file shows one base number, and the component supplying the buff
        // usually lives in another part entirely, so neither was answerable without reading the
        // whole project by hand.
        showModifiers: boolean;
        // When true (the default), a hover over a member of a group that inherits says which
        // declaration of the chain it replaces and where that one is written, and a hover over a
        // group's own name says how many of its fields its bases supply. A file shows one level of
        // the chain, so neither was visible without opening every base by hand.
        showProvenance: boolean;
    };
    // When true, a refactoring may also read and rewrite files inside the Cosmoteer game `Data`
    // install: renames reach into it, and the shared-base extraction treats it as a project of its
    // own, which it cannot do otherwise because the game tree carries no mod manifest. Off by default
    // to protect the read-only vanilla files. Only a developer working on the game data itself should
    // turn it on. Installed workshop mods belong to somebody else and stay off limits either way.
    allowEditingVanillaFiles: boolean;
    decompiler: {
        // When true, a schema hover ends with an "Open <Class> in decompiler" link that opens the
        // owning C# class in the user's .NET decompiler (ILSpy or dotPeek). Off by default: it is
        // a power-user feature that needs a decompiler installed, and the link is noise for
        // everyone else.
        showInHover: boolean;
        // Explicit path to the decompiler executable. Empty (the default) means auto-detect:
        // the PATH plus the usual ILSpy / dotPeek install locations per OS are searched.
        executablePath: string;
        // Which command-line style to launch with. 'auto' infers ILSpy or dotPeek from the
        // executable's file name and is right for both standard installs.
        tool: 'auto' | 'ilspy' | 'dotpeek';
    };
    formatting: {
        // Master switch for document formatting (Format Document on `.rules` and `.shader` files).
        // On by default. Turning it off makes the server return no formatting edits.
        enabled: boolean;
        // When true, the document is auto-formatted right before every save (LSP willSaveWaitUntil),
        // independent of the editor's own `editor.formatOnSave`. Off by default so saving never
        // rewrites a file the user did not ask to reformat. On-save formatting indents with tabs,
        // the vanilla `.rules` convention, since the save event carries no editor indent options.
        formatOnSave: boolean;
    };
}

// The global settings, used when the `workspace/configuration` request is not supported by the client.
export const defaultSettings: CosmoteerSettings = {
    maxNumberOfProblems: MAX_NUMBER_OF_PROBLEMS,
    cosmoteerPath: '',
    trace: {
        server: 'off',
    },
    ignorePaths: [],
    diagnostics: {
        validateWholeWorkspace: true,
        workspaceValidationScope: 'modRulesReachable',
        validateComponentReferences: true,
        validateCrossFileReferences: true,
        validateRequiredFields: true,
        validateShaderConstants: true,
        validateShaderCode: true,
        validateLocalizationKeys: true,
        validateRedundantSeparators: true,
        validateUnclosedComments: true,
        validateIgnoredFields: true,
        validateDefaultValues: true,
        validateUnusedConstants: true,
        validateDuplicateFields: true,
        validateRedundantOverrides: true,
        validateUnreachedOverrides: true,
        validateModManifest: true,
        validatePartGeometry: true,
        validateGalaxyGenerators: true,
        validateStorageCycles: true,
        validateNumericDomains: true,
        validateResourcePickups: true,
        validateWeaponCoverage: true,
        validateScripts: true,
        validateDuplicateIds: true,
        validateUndeclaredDependencies: true,
        validateUnreceivableBuffs: true,
        validatePaths: true,
        validateSpriteGeometry: true,
        validateRenderLayers: true,
        validateUnusedParticleChannels: true,
        validateModConflicts: true,
        validateInertFields: true,
        validateLocalizationCoverage: true,
        validateMarkerVocabulary: true,
        validateEffectBuckets: true,
        validateUnderlyingParts: true,
        validateBulletComponents: true,
        validateChainedBuffReceivable: true,
        validateValueRanges: true,
        validateDivisionByZero: true,
        validateColorValues: true,
        validateTextMarkup: true,
        validateChainedToCycles: true,
        validateMishandledFields: true,
        validateRefusedEnumValues: true,
        validateBlendSpriteCodes: true,
        validateIndicatorIndexes: true,
    },
    codeMods: {
        enabled: true,
        autoRefresh: true,
    },
    codeLens: {
        showFileReachability: true,
    },
    inlayHints: {
        showBaseValue: true,
        showTargetValue: true,
    },
    hover: {
        showSubstitutions: true,
        showModifiers: true,
        showProvenance: true,
    },
    allowEditingVanillaFiles: false,
    decompiler: {
        showInHover: false,
        executablePath: '',
        tool: 'auto',
    },
    formatting: {
        enabled: true,
        formatOnSave: false,
    },
};

export let globalSettings: CosmoteerSettings = defaultSettings;

/**
 * Replace the current global settings. Must be used instead of reassigning the
 * imported `globalSettings` binding directly, since other modules read it live.
 *
 * @param settings the new settings to publish as the global configuration.
 */
export const setGlobalSettings = (settings: unknown): void => {
    globalSettings = mergeSettings(settings);
};

/**
 * Fill a client's configuration answer up with the defaults it left out.
 *
 * A client sends only the keys it knows about, so a setting the client has never heard of arrives
 * as `undefined` and would read as "off" everywhere the server tests it for truth. Every key the
 * answer does carry wins, including an explicit `false`.
 *
 * @param settings the client's answer, or undefined/null when the client answered nothing.
 * @returns a complete settings object.
 */
export const mergeSettings = (settings: unknown): CosmoteerSettings =>
    mergeInto(defaultSettings, settings) as CosmoteerSettings;

/**
 * Merge one configuration level, recursing into nested groups and replacing anything else.
 *
 * @param fallback the default value for this level.
 * @param provided the value the client sent for this level, if any.
 * @returns the merged value.
 */
const mergeInto = (fallback: unknown, provided: unknown): unknown => {
    if (provided === undefined || provided === null) return fallback;
    if (!isPlainGroup(fallback) || !isPlainGroup(provided)) return provided;
    const merged: { [key: string]: unknown } = { ...fallback };
    for (const key of Object.keys(provided)) {
        merged[key] = mergeInto(fallback[key], provided[key]);
    }
    return merged;
};

/**
 * Tell a nested settings group apart from a leaf value, so arrays and scalars are replaced whole.
 *
 * @param value the value to judge.
 * @returns true when the value is a plain object that carries further settings.
 */
const isPlainGroup = (value: unknown): value is { [key: string]: unknown } =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
