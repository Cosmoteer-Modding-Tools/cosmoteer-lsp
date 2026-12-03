# Cosmoteer Language Server

**This is not an official extension from the Cosmoteer team.**

A language server for Cosmoteer modding files: `.rules` (including `mod.rules` manifests) and `.shader`. It provides completion, hover, navigation, refactoring, formatting, diagnostics and a live shader preview, in VS Code and JetBrains IDEs.

Based on the [VS Code LSP sample](https://github.com/microsoft/vscode-extension-samples/tree/main/lsp-sample).

## Setup

The extension detects the Cosmoteer installation automatically. If that fails, set `cosmoteerLSPRules.cosmoteerPath` to your installation folder. Reference and asset validation and all cross-file features need it.

Completion entries provided by this extension carry the language-server icon, plain `abc` entries are VS Code's own word-based suggestions. Trigger completion with `Ctrl+Space` (default keybinding).

## Recommended VS Code settings

The extension works out of the box, but a few VS Code settings gate whole feature groups. If something from the feature list below seems missing, check these first:

```jsonc
{
    // Inlay hints: computed math results and percentage values shown inline.
    // If this is "off" you see no inline hints at all; "offUnlessPressed" shows
    // them only while holding Ctrl+Alt.
    "editor.inlayHints.enabled": "on",

    // CodeLens: the "Preview Shader", "Mod Overview", "Edit Part Grid" and
    // "Show Part Wiring" links above the code.
    "editor.codeLens": true,

    // Semantic highlighting: the parse-aware coloring of references, enums,
    // math functions and field names. The default "configuredByTheme" lets some
    // themes turn it off silently.
    "editor.semanticHighlighting.enabled": true,

    // Suggestions while typing inside quoted strings (asset paths and
    // localization keys). Without this, completion inside a string only appears
    // after a trigger character like "/" or via Ctrl+Space.
    "editor.quickSuggestions": {
        "strings": "on"
    }
}
```

All values except `editor.quickSuggestions.strings` are the VS Code defaults, so this matters mostly when a personal profile or another extension changed them.

## Settings

All settings live under the `cosmoteerLSPRules.` prefix.

| Setting | Default | What it does |
| --- | --- | --- |
| `cosmoteerPath` | `""` | Path to the Cosmoteer installation (auto-detected when empty) |
| `ignorePaths` | `[]` | Reference paths to exclude from validation, any path containing one of these strings is ignored |
| `maxNumberOfProblems` | `100` | Maximum number of problems reported per file |
| `diagnostics.validateWholeWorkspace` | on | Validate the whole mod, not just the files open in the editor. Cached on disk per file, so only the first open of a project pays for the scan |
| `diagnostics.workspaceValidationScope` | `modRulesReachable` | Scope of the whole-workspace pass: only the files the `mod.rules` actions actually load (their includes, inheritance and the strings folder), or `allFiles` for every `.rules` under the workspace. A workspace with no manifest is unrestricted either way |
| `diagnostics.validateComponentReferences` | on | Flag a component ID reference that names no component in the part or its bases |
| `diagnostics.validateCrossFileReferences` | on | Flag a GUI toggle/color/targeter/trigger id with no declaration in the project or game data |
| `diagnostics.validateRequiredFields` | on | Flag a group missing a schema-required field (inherited fields count as present) |
| `diagnostics.validateShaderConstants` | on | Flag a material shader constant the referenced `.shader` does not declare, or with a mismatched value type |
| `diagnostics.validateShaderCode` | on | Diagnostics inside `.shader` files: missing `#include` targets, undeclared uniforms, unknown functions |
| `diagnostics.validateLocalizationKeys` | on | Flag a localization key that no language strings file declares |
| `diagnostics.validateRedundantSeparators` | on | Hint at a `,`/`;` separator a line break already makes redundant (shown as an editor hint, not in the Problems panel) |
| `diagnostics.validateIgnoredFields` | on | Hint at a field the game never reads, with a remove quick fix (shown as an editor hint, not in the Problems panel) |
| `diagnostics.validateUnclosedComments` | on | Warn about a block comment the game never closes, because the run of `*` before its closing `/` is even, with a quick fix that closes it |
| `diagnostics.validateDefaultValues` | on | Fade a field written at the game's own default, with a remove quick fix. Only inside groups that do not inherit, since an explicit default can override a base's value |
| `diagnostics.validateUnusedConstants` | on | Fade a `SCREAMING_CASE` constant nothing reads, and a chain of constants that only read each other, with a remove quick fix. Only judged when no other file in the project spells the name |
| `codeMods.enabled` | on | Read the types, fields and `Type=` values a mod's `.dll` declares and merge them into the schema, so modded components complete, hover and validate like built-in ones. Covers the workspace, the installed workshop mods and your own `Mods` folder. Off scans nothing and uses the shipped schema alone |
| `codeMods.autoRefresh` | on | Pick up a code mod installed, updated or rebuilt while the editor is open, by watching the assemblies the schema was built from. Off leaves that to `Cosmoteer: Rebuild Schema from Code Mod Assemblies` |
| `inlayHints.showBaseValue` | on | Show the referenced group's `BaseValue` inline: a reference to a group with a `BaseValue` member renders `/BaseValue = 160d` |
| `inlayHints.showTargetValue` | on | Annotate a reference whose target is not a number with what it points at: the written value, a list's entries, a group's fields, or the name of the file it names |
| `hover.showSubstitutions` | on | End a computed value's hover with the references it substituted, the number each one stood for, and the file and line that number came from |
| `hover.showModifiers` | on | End a modifiable value's hover with what its modifiers do to the number, inherited ones included, and the range the written clamps prove it stays inside |
| `hover.showProvenance` | on | Say where a declaration stands in its group's chain: the value a member replaces and where that one is written, and for a group how many of its fields its bases supply |
| `diagnostics.validateDuplicateFields` | on | Hint at a group whose fields several other files of the mod write word for word, carrying the "extract shared base file" refactoring that moves them into one base file all of them inherit |
| `diagnostics.validateRedundantOverrides` | on | Fade a field written with exactly the value its group already inherits, with a remove quick fix. The chain is followed into the game's own `Data` |
| `diagnostics.validateUnreachedOverrides` | on | Flag an override that an inherited member never sees. A plain `&` path is resolved in the file it is written in, so when a part overrides a value its inherited `Stats` read that way, the stat keeps showing the base's number. A quick fix copies the readers into the part, offered only where the copy provably reads the new value. When the base file is the mod's own, another quick fix rewrites its references to `&~/Part/:/…`, which the game follows to each inheriting part |
| `diagnostics.validateModManifest` | on | Check the `mod.rules` manifest itself: a missing or malformed `ID` or `Name`, a field name that is a near miss of a real one, and a `StringsFolder`, `Logo` or ship library folder that is not on disk |
| `diagnostics.validateResourcePickups` | on | Report a storage handing a crew more of a resource than one crew member can carry. The storage subtracts the whole amount from itself while the crew keeps only a stack, so the difference is destroyed. The stack is read from the resource file the id names, with a manifest replacement of that member applied |
| `diagnostics.validateWeaponCoverage` | on | Report a weapon's `DefaultWeaponCoverage` or `MatchWeaponCoverage` that the game silently ignores or that breaks the weapon: an `Arc` missing the turret's physical arc, a negative width, a `Range` of zero or less, a `RestPosition` outside 0 to 1, `ForceCustomCoverageWidthZero` beside a wide default arc, and a match naming the weapon itself, a component that is not a weapon, or a weapon that matches another one. Fields the weapon kind never reads are faded |
| `diagnostics.validateScripts` | on | Report a music or codex script the game cannot compile, with the game's own message. Since 0.30.5 these fields are a small expression language instead of Python, and a script that does not compile stops the rules from loading |
| `diagnostics.validateNumericDomains` | on | Report a number the class reading it cannot survive: a continuous beam with no positive `HitInterval`, which freezes the game the first time it fires; an `InlineResourceConverter` quantity below one; a `ShipIconGlowShipScale` of zero; and nugget art sliced into more tiers than `MaxPerNugget` holds |
| `diagnostics.validateStorageCycles` | on | Report a resource storage composed out of itself, directly or round a ring. The game answers what such a storage holds by asking the same question forever, and the process disappears the first time the part is built |
| `diagnostics.validateGalaxyGenerators` | on | Report a `Spawners` list that builds a map the game cannot use: a career generator running no `RandomSectorTypes`, which silently puts every star system on the first sector type; a `ProgressionNodeTiers` priority reaching past the array its own list sizes; a `ConnectionRadius` at or below the node spacing, which leaves the galaxy with no FTL routes; and a `StartingNodePicker` window or faction candidate count that discards every node |
| `diagnostics.validatePartGeometry` | on | Fade a door, blocked travel cell or wall entry the part's own size puts out of the game's reach, with a remove quick fix, and report a `PhysicalRect` that leaves the part as an error. Warn about a storage's `PickUpLocation` or `DeliveryLocation` and a resource grid's `GridRect` that land on cells the part does not own, and about a resource sink on a part crew cannot walk through, each of which can end a resource search with an index error |
| `diagnostics.validateDuplicateIds` | on | Flag an id two files of the same mod both register, naming the other file. The game keeps one and drops the rest |
| `diagnostics.validatePaths` | on | Report a path field whose file or folder is not on disk, read against the folder of the file it is written in, offering the closest existing name as a fix |
| `diagnostics.validateSpriteGeometry` | on | Hint at a sprite drawn out of shape next to the others in its list, with a fix that rewrites its `Size` to the shape the first level of the list is drawn at |
| `diagnostics.validateRenderLayers` | on | Report a render layer no ship declares, or one belonging to another ship class, naming the ship. Layer completion is limited to the part's own ship either way |
| `diagnostics.validateUnusedParticleChannels` | on | Hint at a particle data channel a file computes that nothing in the effect reads, folding in the shared body the emitter pulls in first. Needs the Cosmoteer folder |
| `diagnostics.validateUndeclaredDependencies` | on | Flag an id that only resolves because another mod is installed on this machine, with a fix that writes that mod into the manifest as a dependency |
| `diagnostics.validateEffectBuckets` | on | Report a media-effect bucket declared twice and a bucket list longer than the band the engine reads out of it, both of which stop the game loading, and warn about a registry with no `default_bullet` bucket |
| `diagnostics.validateMarkerVocabulary` | on | Hint at a part category, part feature or ship tag written once in the project that is one typing slip from a name several files write, offering the established name as a fix. Needs the Cosmoteer folder |
| `diagnostics.validateLocalizationCoverage` | on | Compare the mod's language files against each other: a language behind the ones beside it, with a fix that writes the missing keys in, and a translation whose placeholder slots differ from the English text |
| `diagnostics.validateInertFields` | on | Fade a field a sibling switches off, such as a converter quantity written beside the list form rather than beside the storage shorthand, with a remove quick fix |
| `diagnostics.validateIndicatorIndexes` | on | Report an indicator sprite component whose `HidesIndicators` names its own indicator or an index the list does not have, both of which stop the game loading |
| `diagnostics.validateChainedBuffReceivable` | on | Report a buff provider whose `ChainsFromBuffType` names a buff missing from its own part's `ReceivableBuffs`, which the game refuses to load the data tree over |
| `diagnostics.validateTextMarkup` | on | Report a language file string whose markup the game cannot read, which it answers by drawing the tags themselves as plain text |
| `diagnostics.validateChainedToCycles` | on | Report a part component chain that leads back to itself, which takes the process down the moment the part is created |
| `diagnostics.validateBulletComponents` | on | Report a bullet with two physics components, with none, or with a hit written above its physics component |
| `diagnostics.validateRefusedEnumValues` | on | Report an enum value the field type allows and the class reading it refuses, such as a fixed weapon auto-targeting anything but ship parts. The value popup leaves such a member out either way |
| `diagnostics.validateValueRanges` | on | Report a range written the wrong way round where its consumer rolls or compares rather than interpolates |
| `diagnostics.validateDivisionByZero` | on | Report a numeric value that divides by zero, which the game reads as NaN and a whole-number field refuses while it loads |
| `diagnostics.validateBlendSpriteCodes` | on | Report a blend sprite situation code carrying a character the expander cannot read, or one whose length its slot does not allow |
| `diagnostics.validateMishandledFields` | on | Report a field the game reads and then acts on wrongly, such as an `ExcludeID` the engine adds to the list of parts a criteria matches |
| `diagnostics.validateUnderlyingParts` | on | Report a part naming itself as the part it leaves behind when destroyed, which the engine walks with no guard against a loop |
| `diagnostics.validateModConflicts` | on | Report a manifest action aiming at a node an installed mod already replaces, removes or writes, naming the mod and which of the two the game applies last |
| `codeLens.showFileReachability` | on | Say on a mod file's first line whether the mod loads it at all, naming the file that mentions it where one does |
| `diagnostics.validateUnreceivableBuffs` | on | Flag a buff modifier, clamp or toggle naming a buff the part never receives, since a part is handed a buff only through its own `ReceivableBuffs` |
| `allowEditingVanillaFiles` | off | Let refactorings read and rewrite the game `Data` install. Rename reaches into it, and the shared-base extraction treats it as a project of its own, which it cannot do otherwise because the game tree carries no mod manifest. Installed workshop mods stay off limits either way |
| `decompiler.showInHover` | off | Power user: end schema hovers with an "Open in decompiler" link that opens the owning C# class from the game's assemblies |
| `decompiler.executablePath` | `""` | Path to your ILSpy or dotPeek executable (auto-detected when empty, searching the PATH and the usual install locations) |
| `decompiler.tool` | `auto` | Command-line style for the decompiler (`auto` infers ILSpy or dotPeek from the executable name) |
| `associateShaderFiles` | on | Open `.shader` files with the Cosmoteer Shader language when another extension claims the extension |
| `formatting.enabled` | on | Document and selection formatting for `.rules` and `.shader` files |
| `formatting.formatOnSave` | off | Format before every save, independent of the editor's `formatOnSave` |
| `trace.server` | `off` | Trace the communication between the editor and the language server |

The cross-file validators (component references, GUI ids, localization keys) run only once the game install is indexed.

## Index cache on disk

To make server starts fast, the language server persists its project indexes (schema ids, includes, localization keys, word index), the list of mod files that carry no mod actions so a start does not read them again, the alias walk from `cosmoteer.rules`, and, when whole-workspace validation is enabled, the per-file validation results between sessions. Reopening an unchanged mod restores everything, Problems panel included, in about a second.

-   Location: `%LOCALAPPDATA%\cosmoteer-lsp\` on Windows (the system temp directory on other platforms)
-   Size: roughly 10-30 MB per game install plus per workspace, depending on mod size
-   Validity: every cache is keyed to the exact server build and game install, and each workspace file is verified by size and modification time on load, so edits made while the server was not running are always picked up. Persisted validation results are stricter still: they are only restored when nothing at all (files, game data, settings) changed since they were saved
-   Cleanup: files unused for 30 days are deleted automatically. The folder is safe to delete manually at any time, the only cost is one slower start while the caches rebuild

The server logs its startup and validation timings to the output channel, useful when a start feels slow.

## Features

**Editing**

-   Syntax highlighting, plus semantic tokens that color references, enum values, math functions and field names from the real parse
-   Code formatting for `.rules` and `.shader` files: re-indents by nesting and normalizes spacing, changing whitespace only. The result must lex to the identical token stream, otherwise the file is left unchanged. Format Selection formats only the selected lines, several selections at once included. Optional format on save
-   Document outline (annotated with each group's resolved schema class) and workspace symbols
-   Reference-path completion for every reference form the game accepts, including inheritance bases after `:` (siblings, the `^/N/` extend-own-member idiom), virtual-inheritance `:` segments (`&:/…`) and, inside a mod, the mod's own `cosmoteer.rules` convenience globals after `&/`
-   Folding for every `{ … }` and `[ … ]` body and for multi-line comments, both `/* … */` blocks and runs of `//` banner lines, so a part file reads as its list of components
-   Expand selection along the parse: from the caret out to the value, the field, the group holding it and on to the whole file
-   Quotes, braces, brackets and `<` close themselves as you type, and `//` and `/* */` comments toggle with the editor's own comment shortcut
-   Every place a file names the same thing lights up when the caret rests on it, across members, group names, references, cross-file ids and particle data channels, with the declaration marked apart from the places that read it

**Schema intelligence**

A schema of every `.rules` type, extracted from the game's own classes, drives type-aware editing:

-   Field-name completion with type, default and enum documentation, inserted as ready-to-fill snippets
-   Value completion for `Type=` discriminators, enums, booleans and `ID<…>` references, plus an "Insert N required fields" scaffold
-   Render-layer completion and validation per ship class: only the layers the part's own ship declares are offered, and a layer no ship declares, or one belonging to another ship class, is reported with the ship named
-   Field-name completion inside a group that inherits marks the fields the base already writes, each carrying the value it already has and the file and line it comes from, so an override is a deliberate choice rather than a surprise
-   Every class the schema knows says what it is in one sentence, on its page in `Cosmoteer: Search the Schema` and on the hover over a `Type =` value. The classes a modder writes are worded for modders rather than for the game's own developers
-   A component wired into a slot that reads another kind of component: the game resolves the id through a typed lookup and throws while building the part, so this is a crash the editor can name in advance. The kinds are read out of the game's own code rather than curated, the fix offers the part's own components that fit, and every slot whose kind the extraction refuses to state is left unjudged
-   Validation of enum values, `Type=` discriminators, numeric fields and missing required fields, with "Did you mean …?" quick fixes
-   Hover showing a field's type, default, enum members and what a reference resolves to
-   Music and codex scripts, the game's own expression language since 0.30.5, are read by a port of the game's compiler: a script the game would refuse is reported with its own message, and inside a script the names it can use complete, hover with their signature and are highlighted
-   `Cosmoteer: Search Schema and Field Docs` (also in the JetBrains Tools menu and the editor context menu) ranks every type, field, enum value and `Type=` subtype against what you type and searches the field documentation with it, so a half-remembered phrase such as "how often" finds the interval fields. A hit opens as a page with the value type, whether it is required, its default, the legal values and a worked example, and from inside a known group it offers to write any of that group's fields at the cursor

**Navigation & refactoring**

-   Go to definition, find all references and rename across the mod and the game `Data` tree, including cross-file entities (factions, GUI ids, techs, buffs, resources, components, particle data channels)
-   Type hierarchy over the inheritance graph: from a group that inherits, or that others inherit, up to the bases it writes, including the ones a mod's `AddBase` appends, and down to every group in the project naming it as a base. One level per request, so a base like `Part` opens as a list you expand. "Show Type Hierarchy" in VS Code, the hierarchy window on Ctrl+H in JetBrains
-   "Extract text into a localization key": display text written where a key belongs is moved into every language file the mod ships, you name the key, and the field starts pointing at it. The proposed name follows what the file already does, and a name that is taken gets a number rather than pointing at somebody else's string
-   "Insert the missing field": a group short of a field the game requires gets it written in at the end with the indentation its other members use, one fix per field plus one that writes them all, each scaffolded with a starting value to replace. A field whose value has to name something that exists is reported without a fix rather than filled with a guess
-   "Extract value to shared root field": a code action on a number repeated across several assignments that hoists it into a root field and replaces every occurrence with a reference, following the single-source-of-truth practice from the game's own style guide
-   "Inline the value": the inverse offer on a reference that resolves to a single written value, which writes that value in the reference's place, spelled the way its own file spells it. A reference whose target is a group or a list, a base in an inheritance list and a path whose meaning depends on where it is written are all refused rather than moved
-   "Extract shared base file": a group whose fields several other files of the mod write word for word is marked, and the fix writes a new `base_*.rules` beside them holding those fields, rewrites every one of them to inherit it and deletes their own copies, the way the game's own data and the larger mods are built. It finds both files that already share a base and copied files that share no base at all, and `Cosmoteer: Extract Shared Base Files` (also in the JetBrains Tools menu) searches the whole mod at once. A field only moves when it means exactly the same thing from the new file, and the base a file already inherits is carried over so nothing is lost from its chain. When those files are the only things inheriting their base, the fields go into that base file instead of into a new one in front of it. The whole rewrite is shown as a diff before any of it happens
-   "Remove a field the base already supplies": a field written with exactly the value its group inherits is faded out with a remove fix. The chain is followed into the game's own `Data`, so a value copied line for line from a vanilla base is found, and a path is compared as the file it names rather than as the text it is spelled with
-   "Make this modifiable": a number the game also reads as a `{ BaseValue = … }` group is rewritten into that group form, with the value the file already had and an empty `Modifiers` list for the caret to land in. Nothing the game loads changes, which is what makes it safe to offer on any such field, and the offer runs the other way on a group carrying nothing but its `BaseValue`. The modifier itself is left to the author, since the game throws on a `Buff` modifier written without the buff it applies to
-   "Create the component this names": a part that wires a component before declaring it gets the declaration written for it, in the kind you pick, with every field the game throws without scaffolded and a tab stop on each one. A part that inherits its components rather than declaring any gets a `Components` group written with it
-   "Move this into its own file": an inline block is moved into a file of its own and a whole-file reference takes its place, which is the shape the game's own data uses for a bullet or a media effect. Every path the block carries is re-expressed against the folder the new file lands in, and a block reading anything outside itself is refused by name rather than moved into a file where it would mean something else
-   "Clone this declaration": a part, a resource or anything else carrying an id is copied under a name you give. For a part the whole folder comes along, ids and paths are rewritten inside the copy, and the result is shown as a diff before anything is written
-   A deprecation a mod repeats across many files is fixed everywhere in one step. The lightbulb offers that one change for the whole mod beside the fix for the line under the caret, and shows every file it would rewrite as a diff first
-   Refactorings never write to the vanilla game files. `cosmoteerLSPRules.allowEditingVanillaFiles` is the one switch that lifts that, for somebody working on the game data itself: it also makes the `Data` tree visible to the shared-base extraction, which cannot see it otherwise because it carries no mod manifest. Installed workshop mods belong to somebody else and stay off limits either way

**Diagnostics**

-   Syntax errors, unresolved references and assets, math expressions, duplicate keys, inheritance cycles
-   Shapes the game refuses to load at all, which the editor otherwise reads as valid: free text where a member name belongs, a number naming a member, a `{`/`[` block with no name in front of it outside a list, an inheritance with no body, a `/*` no `*/` ever ends, a stray `*/`, a member started on a line the value before it already owns, and a second reference hung on a field by a `,`
-   Block comments the game never closes, because it only ends one when the run of `*` before the closing `/` is odd. A banner like `/****** Section ******/` swallows everything up to the next `*/` when the mod loads, so a file can lose every part it defines while looking correct in the editor. A quick fix drops one `*`
-   Values the game silently never reads: bare valueless fields, unknown members inside a group-typed field's list form, extra list elements and value shapes the field cannot read
-   Missing separators: two fields on one line with no `,`/`;` between them (the game silently reads them as one value) and a run of numbers read as a single list element, each with a quick fix. Conversely, a separator a line break already makes redundant is shown as a subtle hint with a remove quick fix
-   Component references, cross-file GUI ids, localization keys, shader constants and shader code, each toggleable in the settings
-   An id two files of the same mod both register, reported on both and naming the other file, since the game keeps one entry and drops the rest. Only a declaration the mod really wires in counts, so a base file carrying a leftover `ID` is left alone
-   An id that only resolves because another mod is installed on this machine, with a fix that writes that mod into the manifest as a dependency
-   A buff modifier, clamp or toggle naming a buff its own part never receives, which can never move the value it drives. The receivable set is folded through the whole inheritance chain
-   A path field whose file or folder is not on disk, read against the folder of the file it is written in, with the closest existing name offered as a fix
-   A sprite drawn out of shape next to the others in its list, with a fix that rewrites its `Size` to the shape the first level of the list is drawn at
-   Part grid values the part's own size puts out of the game's reach: a door location inside the part or off its edge, a blocked travel cell or wall entry outside it, and a `PhysicalRect` that leaves the part, which makes the game drop the file
-   `mod.rules` actions: unknown verbs, missing required fields, unresolvable targets
-   The `mod.rules` manifest itself: a missing or malformed `ID` or `Name`, a near-miss field name, and a `StringsFolder`, `Logo` or ship library folder that is not on disk. A key the game does not know but that is nothing like a real field is left alone, because mods keep their own keys there for loaders that ship a `.dll`
-   A version-split `mod_*.rules` without `CompatibleGameVersions`, which the game never selects when the mod has other manifest files, with a quick fix inserting the installed game's version
-   Deprecation hints for symbols changed by game updates, each naming the game version that changed it and carrying a quick fix: renamed `Type=` discriminators (`AmmoStorage`, now `ResourceStorage`), renamed fields the game still accepts (`CreatePartWhenDestroyed`, now `UnderlyingPart`, 0.23.0), deleted fields with their migration (`Flammable`, now the `non_flammable` part category, 0.30.0) and superseded fields (`ExplosiveDamageResistance`, now the `DamageResistances` map, 0.24.0)

**Resolved values**

-   Hover showing the resolved value of a reference, with sprite preview for assets
-   Inlay hints with computed math results (e.g. `Damage = (&Base)/2 + ceil(17/2)  = 14`) and percentages evaluated to their decimal form
-   Units read from the value and from the field alike: `Rotation = -2.5d` shows `= -0.043633 rad (-2.5°)`, `Chance = 200%` shows `= 2 (200%)`, and an angle written without a suffix shows the very large angle in radians the game will really use, which is almost always a missing `d`
-   Hover on a computed value listing the references it substituted, the number each stood for, and the file and line it came from, which is the step the game's own evaluator performs before any arithmetic
-   Hover on a modifiable value listing what its modifiers do to the number, what drives each one, the mode it combines with and the clamp it puts on the result, inherited modifiers in the order they really run, and the range the written clamps prove the value stays inside. A group writing both a `Modifiers` list and a `BuffType` shortcut is told the shortcut is ignored
-   Signature help for math functions, with arity checking for every known function
-   Completion for math-function names inside expressions and on numeric fields, inserted as ready-to-fill call snippets

**Shaders**

-   `.shader` is a full language: HLSL highlighting, completion, hover, signature help, go-to-definition through `#include`s, document outline
-   Shader-constant completion and hover in a material's `Shader = …` block
-   Live WebGL preview (CodeLens or `Cosmoteer: Preview Shader`) that renders the material the way the game does, with live constant controls, updating as you edit

**Mod tooling**

-   Full `mod.rules` manifest support: parsing, validation and completion of `Actions`
-   Mod overview report (CodeLens or `Cosmoteer: Show Mod Overview`): what the manifest does, whether each action target resolves, which files are unreachable by the game, which single unreachable file would bring a whole chain of them back if it were wired in, and which of the mod's own parts no tech unlocks
-   The mod overview opens with a health table: whether every manifest action finds its target, how much of the mod the game loads at all, ids registered twice, part grid values out of the part's reach, how far each language file is behind the one it follows, fields the game never reads, field sets repeated across files, and overrides that change nothing. Every row links to the places it found, and a check that ran and found nothing says so rather than disappearing
-   Part grid editor (CodeLens or `Cosmoteer: Edit Part Grid`): cells, doors, walls and component locations edited on the part itself and written straight back into the rules
-   Part wiring report (CodeLens or `Cosmoteer: Show Part Wiring`, also in the JetBrains Tools and editor menus): whether a ship pulls the part's file in at all, whether the build palette has anywhere to show it, which techs and modes offer it, and whether its name and description keys exist in each language the mod ships. A part that loads but is wired into nothing looks perfectly correct otherwise
-   Registering a part in a ship class from the lightbulb: a ship the mod owns gets the part appended to its `Parts` list, a ship of the game install is patched from the mod's `mod.rules` with an `AddMany` action instead, so nothing in the install is touched
-   `Cosmoteer: Show What The Game Loads Here` folds a group's whole inheritance chain into one table: every member the game ends up with, its value, and the file and line it comes from, with an override saying which declaration it hides. Unwritten fields of the class are listed separately with the value the game falls back to, and a base that could not be followed is named as such
-   `Cosmoteer: Explain This Reference` (also in the JetBrains Tools and editor menus) walks the reference under the cursor segment by segment: which hop stopped it, where the last one that worked landed, and every member the game really has at that place, inheritance chain folded in and mod additions included, with the closest name offered when the written one looks like a typo. A `~` path and a `:` path are answered with what the game decides for itself instead of a verdict, since neither can be judged from the file alone
-   `Cosmoteer: Run this Mod in Cosmoteer` links the open mod into the folder the game loads mods from, switches it on in the game's own settings and starts the game with developer mode on. The settings file is edited by splicing the one entry, with a backup beside it, and anything that cannot be established stops the command and says why
-   `Cosmoteer: Import Problems from the Game Log` reads the newest log that mentions this mod and shows what the game threw on the lines it happened on, which is the half of the truth the editor cannot see, since the game reads the files after every mod's actions have been applied
-   The mod overview lists the mods installed on this machine that write what your mod writes: the node both claim, what each does to it, and which of the two the game applies last, since the game applies mods in id order and only the last write stands. Overriding another mod on purpose is ordinary work, so the section says which mods you share a node with rather than reporting a fault
-   `Cosmoteer: New Mod` writes a whole mod: you pick one of the folders the game loads mods from, name it and say who wrote it, and the manifest and the language file are created for you, with the id derived from both names and the game versions the installed build is at. Nothing is copied out of the game's own example mod, whose art, author and text belong to somebody else
-   `Cosmoteer: New Content File` creates a new part, resource, shot, media effect, title screen ship, roof decal folder, build toolbar category, part stat line, part toggle, buff or codex page and wires it into the game in one step: the file is written with its required fields, the id is derived, the name and description keys are added to every language file, and a part is registered in the ship class you pick. A shot and a media effect are created with the reference to paste, since nothing in the game registers those. A toolbar category, a stat line, a toggle and a buff are registered but show nothing until a part names them, so the summary says what the part has to write
-   `Cosmoteer: New Tech` takes one of your parts, a cost and the techs a player needs first, writes the tech with the part's own name, description, icon and toolbar group read by reference, and adds it to the game's tech tree. Until a tech names it, a part is buildable from the start of a career
-   "Override this in my mod": the caret on a value in the game's own files writes the `Overrides` action into the mod's `mod.rules`, with the value copied across and its paths rewritten to read from the game folder, so the install itself stays untouched
-   One-command migration (`Cosmoteer: Migrate Mod to Current Game Version`, also in the JetBrains Tools menu): applies every known game-update rename, deletion and rewrite across the whole workspace as one undoable edit, reports the fixes grouped by game version, lists the findings that need author judgment, and can optionally strip fields the game never reads. "Preview the migration" works the whole upgrade out and shows it as a side-by-side diff without changing anything
-   Code mod support: a mod that ships a `.dll` gets its own serializable types read straight out of the assembly, so its `Type=` discriminators, fields and enums complete, hover and validate like the game's own. Covers assemblies in the workspace and in the installed workshop mods, needs no .NET install, and refreshes on demand with `Cosmoteer: Rebuild Schema from Code Mod Assemblies` (also in the JetBrains Tools menu)
-   `Cosmoteer: Diff This Group Against the Game's Version` answers the same question for one group, comparing it against the nearest base of it the game ships and listing only what the game loads differently. A member the group leaves to its base is left out, since that is not a difference
-   Two drawn views share one panel. `Cosmoteer: Show Resource Flow` draws which storage feeds which converter in a part, with a sentence on each box saying what that component does and a label on each arrow saying how much of which resource moves along it and how often. The ship outside the part is drawn too, since a resource the crew deliver has to come from somewhere. `Cosmoteer: Show Firing Chain` follows the triggers from component to component, with each wait that works out to one number
-   `Cosmoteer: Show Ship Blueprint` reads a `.ship.png` out of the low bits of its own picture and lists every part it places, with a count and whether the project declares that part. A blueprint naming a part your mod has renamed loads with holes in it and the game says nothing. The command asks which ship to read when the editor is not on one
-   `Cosmoteer: Add Ships to a Faction` (also on the explorer menu of a `.ship.png` or a folder of them, and in the JetBrains Tools and project menus) puts saved ships into a faction's spawn pool with nothing typed: the tier is the game's own arithmetic over the price of the parts, the doors and the crew, the difficulty is read against what the game's own ships of that tier spend on weapons and armor, and the role comes from what the ship carries, so an unarmed ship with storage is offered as a trade ship, one built around its bunks as a crew transport, one that cannot fly as a station and an armed one as a combat ship. Each ship is copied into `builtin_ships/<faction>/<role>/` and registered the way the game's own are, a civilian ship gets its trade route, the faction's file is added to the built-in ships from the manifest, and every suggestion can be adjusted before anything is written. Two more roles cover what the game's own tree has beside those: a wreck for the debris fields, and a starter ship the career mode offers when a new game begins, with its description key declared in the language files. A station gets its stasis icon drawn beside it, the white silhouette the map shows while it is out of sight, the way the game's own icon generator draws it. Storage pods, the loot the game drops beside wrecks, are a role too. A whole folder of saved ships goes in at once
-   `Cosmoteer: New Faction` (also offered while adding ships) asks the id, the name and the border colour on one form, then writes the faction and everything the career mode needs to give it territory: the registry entry with free player indexes, its share of the galaxy and the tier ranges of its systems, an FTL beacon that marks them on the map, and the name in every language file, each wired in from the manifest. The form also takes a PNG for the icon, a saved ship for the beacon, and writes a lore page for the codex with its texts as keys to fill. Left empty, the icon and the beacon ship are the game's own until you replace them
-   `Cosmoteer: New Nebula` builds a nebula on one of the game's own looks, inherited whole with its shaders, effects and sounds, with your three colours and your spawn settings, and writes the nebula, its career spawner entry, its creative-mode doodad and its texts, each wired in from the manifest
-   `Cosmoteer: New Galaxy Size` clones the game's standard map generator with your number of systems and offers the size when a new career or creative game begins
-   `Cosmoteer: New Asteroid Type` writes a mineable asteroid type in one go. You pick the resource its deposits yield, the game deposit whose textures and palette icons it borrows until you draw your own, whether it spawns as a common type in the belts and fields, as a rare find marked on the map, or inside a sun's damage zone, and which sizes it comes in. The wizard writes the deposit tiles, soft and, if you want, hard ones that need a mining laser, the asteroid recipe per size, the spawner entries with the game's own size weights and the soft-to-hard conversions, and adds the manifest actions that put them into the asteroid class, the doodad registry, the shared conversion list and the rarity list you chose. The names become keys in every language file the mod ships
-   `Cosmoteer: New Planet` builds a planet on one of the game's own, inherited whole with its style, sizes and orbits, gives it your name and optionally your sizes, and offers it to the career sectors as an inner planet, an outer planet or a moon, or to the creative palette only. It writes the doodad and its name key, and wires the doodad registry and the sector spawner from the manifest
-   `Cosmoteer: Resource in Trade` makes trade ships carry a resource and stations stock it, or buy it, with figures on the scale the game's own goods use. It picks from your mod's resources and from game resources the game does not trade, and writes only the two manifest actions the trade reads
-   `Cosmoteer: New…` is the one entry to all of it, from the palette, from a folder's context menu and from the editor: a picker of everything the wizards can create, which hands over to the right one with that folder as the mod to write into
-   Moving or renaming a `.rules` file rewrites the references that name it, and the references the moved file itself writes, so the file lands with its wiring intact
-   `Cosmoteer: Compare Parts in a Table` (also in the JetBrains Tools and editor menus) puts every part of the game and of the mod being edited in a spreadsheet: one row per part, one column per field, every value resolved the way the game resolves it. A stat such as a shield's hit points is written in the game's own files as a division of two references living elsewhere in the file, and the table shows the figure that works out to. Columns are picked from everything the parts really carry, offered with the ones the parts differ in first, so a field a mod invented is as available as one the game ships. Rows narrow by part category, by component kind and by which mod they come from, and narrowing the rows narrows the columns with them: comparing the shields offers the two thousand fields shields carry rather than the twenty thousand the whole game does. Columns are dragged into the order you want them, sized by dragging their right edge, and frozen against the left edge from the arrow in the header. Three columns are worked out rather than read, since every hand-kept sheet has them: the cost in credits from the part's resources at the prices the game buys them for, the tiles the part covers, and the damage per second, taken from the game's own stat where the part declares one and multiplied by the barrels where a mod counts them. A tree at the left lists every ship class and, under it, the build menu groups the class's parts sit in, the way the game itself files them, and clicking a node narrows the table to it. Rows can be grouped the same way, by ship class and then build menu group, or by build menu group, category or mod alone, with each group folding away, a footer keeps the average, the least and the most of every column over the parts on screen, and a switch shows every number per tile. A formula column computes over the other columns with the functions of the rules math plus `if`, `coalesce` and `has` for a value a part may not have, a `ref` for the compared part, `colavg`, `colmin`, `colmax`, `colsum`, `colcount`, `colmedian` and `rank` over the parts on screen, a `*` in a path for every column it fits, and the name of another formula to build on it. The table follows the editor: an edit to a part, saved or not, reaches the table in the time that one part takes to read rather than the whole project. A cell can be double-clicked to try a value, the formulas and the comparison follow it while the files stay as they were, and writing the changes puts each typed value into its file, over the value the part writes itself or as an override on the part where the value came from a base. Picking a part to compare against shades every number against it, blue below that part and red above it, with a key beside the picker, any value can be clicked to open the declaration it was read from, and the whole table exports as an Excel workbook: a real table with its filter, the grouping as columns of its own, an average under every column, the comparison shading carried over, each part linking back to the file it is written in, and every formula column written out as an Excel formula the workbook computes itself. A whole setup, filters and columns and formulas and all, can be saved under a name, and the one you were last working in is put back the next time you open the table
-   Localization-key completion and hover for `KeyString` fields, with an insert-into-all-strings quick fix
-   The text markup a language file's strings carry is first class. Typing `<` inside a string offers every tag the game draws, closes the element for you and goes on to its attributes and the values they take, a `<string id=…>` offers the project's localization keys and an `<img name=…>` the images the project registers (the game's own text sprites plus one per resource and per faction), and every tag is checked against the element the game would run for it: one it draws nothing for, an attribute it throws without, a value it cannot parse and an image name the project registers nothing for all make the game draw the whole string with its tags as plain text
-   Color swatches with an in-place picker, in the `{ Rf Gf Bf }` groups of a `.rules` file and in the `<color r='250' g='176' b='86'>` tags of a language file alike, part-category completion
-   Multi-root workspace support, localization (en, de)

## Checking a mod from the command line

The same checks run without an editor, so a build can fail on what an author would otherwise only
see after opening the file. It is the same code: the command starts the language server this
extension ships and collects what it publishes.

```bash
npx cosmoteer-rules-lint path/to/my-mod
npx cosmoteer-rules-lint path/to/my-mod --assert-loads
```

The first form lists the findings and fails on the severity you choose, reporting as text, JSON,
SARIF or GitHub annotations. The second answers whether the game would load the mod at all, walking
every manifest action and answering with an exit code a build gate can read.

The check reads the game's own `Data` tree, so Cosmoteer has to be installed on the machine that
runs it. Every release also attaches a `.tar.gz` for a machine that should not reach the registry.

[Full documentation, including every option, every exit code and a workflow recipe](docs/cli.md).

## Planned

-   In Depth Diagnostics
-   More useful code actions and refactorings and quick fixes
-   If you have suggestions or ideas, please open an issue on [GitHub](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/issues)

## Credits

Thanks to the Cosmoteer team for being so open and allowing the schema to be publicly available without modders first needing to generate it, and to the modders who have contributed to the community and provided feedback on this extension.

Special thanks to Walt for the open communication and allowance. Also to Celeste for laying the ground for the JetBrains IDE support and providing valuable input, to Rojamahorse for valuable feedback, testing and a very complex mod to test the extension with, and to SkipperWraith who brought me back to this project and gave me a lot of helpful feedback. Also to スパーキー「Leviathan Confederation」who reported bugs.

## Showcase

**Computed values inline.** Inlay hints evaluate the math a field actually resolves to, references included.

![Inlay hints showing computed math results next to a part's stats](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/inlay_hints.png?raw=true)

**Hover.** A field's type, default and documentation from the game's own classes, plus what the reference resolves to.

![Hover on a field showing its type, documentation and resolved value](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/hover_field.png?raw=true)

Asset paths hover with a sprite preview.

![Hover on an asset path showing the sprite it resolves to](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/hover_asset.png?raw=true)

**Completion.** Field names with their type, default and documentation, inserted as ready-to-fill snippets.

![Field-name completion with documentation](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/completion.png?raw=true)

**Diagnostics.** Unknown fields, invalid enums, unresolved references and assets, missing separators, missing required fields, deprecated symbols.

![Diagnostics in the editor and the Problems panel](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/diagnostics.png?raw=true)

Most of them come with a quick fix.

![Quick fix suggesting the correct enum value](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/quick_fix.png?raw=true)

**Live shader preview.** The material rendered the way the game renders it, with the shader's constants as live controls.

![Live WebGL shader preview next to the material's rules](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/shader_preview.png?raw=true)

**Part grid editor.** Cells, doors, walls and component locations edited on the part itself. A value written as a reference keeps its reference: the number is written where it is declared.

![The part grid editor next to the part's rules](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/part_grid.png?raw=true)

**Mod overview.** What the manifest does, whether each action target resolves, and which files the game never loads.

![Mod overview report listing the manifest's actions and file reachability](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/mod_overview.png?raw=true)

**One-command migration.** Every known game-update rename, deletion and rewrite applied across the workspace as one undoable edit.

![Migration summary after upgrading the mod to the current game version](https://github.com/Cosmoteer-Modding-Tools/cosmoteer-lsp/blob/master/showcase/migration.png?raw=true)
