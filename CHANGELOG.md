# Changelog

All notable changes to this project will be documented in this file.

## 1.2.1

### Fixed

- A file of another mod that is open beside the project no longer adds its IDs, localization keys, symbols and mod actions to the project. Go to definition used to jump into it, even after it was closed or moved away.

- Closing a file without saving no longer leaves its unsaved text in completion, validation and the workspace symbol search.

- Deleting, renaming or moving a folder into the mod now updates completion, validation and the workspace symbol search.

## 1.2.0

### Added

- A part that overrides a value its inherited `Stats` or components read through a plain `&` path now gets a note on the override. Those references stay in the base file, so the stat keeps showing the base's number until the reader is overridden too. A quick fix copies those readers into the part where the copy reads the new value. When the base file belongs to the mod, another rewrites its references to `&~/Part/:/…` so every inheriting part reads its own value. Turn it off with `cosmoteerLSPRules.diagnostics.validateUnreachedOverrides`.

- Format Selection now works in `.rules` and `.shader` files and formats only the selected lines, several selections at once included.

### Changed

- The language client and server libraries are updated, which fixes several startup, shutdown and progress reporting races between the editor and the server.

- The quick fixes that leave the caret on a spot to type now use the editor's standard snippet support instead of a command of their own.

### Fixed

- "Make '…' modifiable" no longer indents the block it writes twice.

- A member with a stray `=` after its value, such as `S = &X =`, no longer makes the quick fixes, refactorings, part editor and part table fail on that file.

## 1.1.6

### Added

- The field documentation pages now say which `Type =` value picks each class, and the page of a `Type =` slot lists every value it takes with a one-line summary.

- An `Overrides` or `Replace` that turns a plain number into a group, such as `FireInterval = { BaseValue = 4, BuffType = … }`, now warns when a game or mod file still reads that number in math. The game fails on those with "Cannot read double from non-Field node". Turning a group into a plain value warns the same way when a file still reads a member inside it.

- A `Remove` or `RemoveMany` now warns when a game or mod file still references the member it removes.

- An action target written as a reference, such as `Replace = &<…>/BarrelGraphics/Rotation`, is now an error with a fix that quotes the path. The game follows the reference and fails with "Unable to find node at path" or "Cannot read string from non-Field node".

- A reference whose target has a shape its field cannot read, such as a group referenced into a number field, now warns like the same value written in place.

- A `Replace` whose `With` has a shape the replaced member cannot read now reports it, references included.

### Fixed

- The lens that says whether the mod loads a file now updates when a file is saved, created or deleted. A file newly added to `Actions : &<file.rules>/Actions` no longer stays marked as not loaded.

- A Cosmoteer path setting is read more forgivingly. A trailing slash of either kind and any letter case are accepted, and an install folder under another name works when it holds a `Data` folder.

- A shot file that a part inherits through a nested path of a mod's own globals, such as `BeamEmitter : &/SW_SHOTS/Beam/Collector/Purple`, now gets completion, hover and validation.

- `Type = ` at the top of a shot that a part inherits now offers the part component types the inheriting part can pick from.

## 1.1.5

### Fixed

- A `.rules` file opened on its own, without its mod folder, now reads the game data too. Super-paths such as `: /BASE_SHAKE` resolve again, and a missing Cosmoteer path is reported instead of passing silently.

- Finding the Cosmoteer install no longer stalls the startup when the Windows registry gives no answer. The default Steam folder is searched as a fallback, so a game in a library on another drive is still found.

- A Cosmoteer install that cannot be read at startup now shows an error popup instead of only a line in the output console.

## 1.1.4

### Added

- Cosmoteer 0.30.5 support. Music and codex scripts are no longer Python but the game's own
  small expression language, and the server now reads them the way the game does. A script the game
  would refuse is reported with the game's own message, and the migration report lists every one.
  Inside a script, names complete, hover with their signature and are highlighted. Turn the check off
  with `cosmoteerLSPRules.diagnostics.validateScripts`.

- The new 0.30.5 fields complete, hover with docs and validate: a storage's
  `DoResourceDeathEffects` and `DoResourceResponseEffects`, a MultiValue component's
  `IndividualRounding`, and an explosion's `StatusValue`, which now takes a random range. The storage
  hover explains that every storage now explodes like a storage bay, and how to turn that off for a
  part that should not. The migration report lists the storages of an older mod that now explode, so
  each can be decided.

- The part grid editor draws the neighbor criteria of buff providers and proxies: where the matched
  part's edges may sit, as a line for one number and a band for a range. When flipping the part
  moves that spot, the flipped spot draws dashed and the panel names its edges.

- The part grid editor draws each weapon's coverage the way the game's Adjust Range & Arc screen
  does: the physical arc and range dashed, the default coverage as a filled sector, and the rest
  direction dotted. Drag an arc edge, the rest handle or the rim, or type the numbers in the panel,
  and `DefaultWeaponCoverage` is written into the file.

- Weapon coverage mistakes the game takes without a word are now reported: a default arc that
  misses the turret's physical arc and is dropped for the whole arc, a negative arc width, a range
  of zero or less, a `RestPosition` outside 0 to 1, an arc that `ForceCustomCoverageWidthZero`
  contradicts, and a `MatchWeaponCoverage` naming itself, a component that is not a weapon, or a
  weapon that follows another one. Coverage fields a weapon never reads are faded. Turn it off with
  `cosmoteerLSPRules.diagnostics.validateWeaponCoverage`.

- The part grid editor now shows the components a `ToggledComponents` group takes from another
  file, such as the missile launcher's `Components = &<mine/missile_launcher_mine.rules>/Components`.

## 1.1.3

### Added

- Inlay hints and hover on a `&:/…` reference show what each inheritor reads, such as
  `= 300 | 500`, instead of only the base's own value.

- A `&:/…` reference whose member the base leaves out is flagged when an inheritor does not set it
  either, which the game refuses to load.

- Cosmoteer 0.30.5 RC2 and RC3 support. `AllowVertexContiguity`, a resource's `StatusResponse` and
  a weapon's rest direction complete, hover with docs and validate. `StatusType` and `ValueRange`
  written directly in a `StatusResponse`, as vanilla does, are recognized.

## 1.1.2

### Added

- Cosmoteer 0.30.5 support. The new fields for custom weapon ranges and arcs, structure
  penetration falloff, `UseContiguity` and PvP perimeter crew damage complete, hover with docs and
  validate.

- The fields 0.30.5 removed with the old Aim button, such as `SaveShipRelativeTargets`, and
  `DefaultTargetingRangeFactor` are hinted as removed in 0.30.5. `HasTargetExceptShipRelative` is
  offered as `HasTarget`, which now means the same, and the migration command applies it.

- The editor follows the installed game. On 0.30.4 it completes, hovers and validates against
  0.30.4, so a player who has not updated yet is not offered the new fields or told to drop the
  ones their game still reads.

- The shader preview handles `SampleGrad`, which the new dashed line shaders use.

- A bare reference like `&COLOR_BASE/…` inside a nested group now explains why it is not found and
  offers `&~/COLOR_BASE/…`. The game looks a bare name up only in the group it is written in and
  what that group inherits, so a constant at the file root is out of its reach.

- A missing asset that sits one or two folders up is offered with the `../` path that reaches it.
  This is the usual result of copying a file into a sub-folder.

### Fixed

- Completion and the other editor requests no longer stall after startup on a large mod. Every
  keystroke worked out again which files the game loads, and those walks queued up behind one
  another. The answer is now worked out once and shared until a file on disk changes.

- Typing in a part no longer slows every keystroke down. The parts that include a fragment were
  searched for again on each edit, although only a change to another file can move them.

- A localization key added to a strings file now clears the "not found" warning in every file that
  uses it. On a large mod those files kept the warning until they were opened, while hover already
  showed the text.

- A member name holding a character the game refuses, such as the `-` in `sw-curved01 = { … }` or
  an `ü`, is now an error. The game reads only the letters A to Z, digits, `_` and `.` in a name and
  fails to load the whole file on anything else.

- A line of notes ending in parentheses, such as `Sprite Def by Cody (VSCode Extension)`, is now an
  error. It used to pass as a function call, while the game fails to load the file on it.

### Removed

- The warning that the game offers no language for a strings file without the `__Name` and
  `__DebugOnly` header is gone.

## 1.1.1

### Added

- The completion list now offers the techniques a field supports, beside that field's own name. The
  first is `AIValueFactor = 0` on a part, which is how the game's own armour keeps the enemy AI
  aiming at something behind it, and the popup says what it does and what it does not do. An idiom
  stops being offered once the file writes that field.

- A shader's struct members are offered with the preprocessor guard they sit behind, ranked so the
  ones this shader compiles come first. A member behind a guard the file never defines says so
  rather than being offered as though it were available.

- A shader diagnostic now carries a one-click fix where one can be worked out. A misspelled uniform
  offers the declared name, and an include that names nothing offers the file of that name, taking
  the mod's own copy over the game's.

- A call to a built-in shader function with the wrong number of arguments is now reported.

- Localization keys written inside a `mod.rules` action payload are checked against the strings
  files, the same as keys written in a data file.

- A translation the game will never offer is now reported. A strings file named after a language
  nothing else declares has to open with `__Name` on its first line and `__DebugOnly` on its second,
  and a comment above them is enough to keep the language out of the menu. A file overriding a
  language the game already ships needs no header and is left alone. Turn it off with
  `cosmoteerLSPRules.diagnostics.validateLocalizationCoverage`.

### Fixed

- The shader checks now run over a mod's whole folder, not only over the shader that happens to be
  open. A broken `.shader` shows up in the Problems panel and fails the lint gate like any other
  problem. A shader is checked when a material names it, so a copy nothing references stays quiet,
  the way a dead `.rules` file does.

- A mod kept on a network share is read as one file again. A path like `\\nas\mods\my_mod` lost its
  host, so the server looked for the folder next to itself and found nothing, and the paths it wrote
  back named a file nobody could open.

- The `AI` group of a career ship spawner is now typed. `Type` is checked as an AI the project
  declares, so `Type = Wandrer` is reported instead of crashing the game when the encounter spawns,
  and `PatrolOriginTag` is offered beside the patrol settings. The unwritable `AI/Type` spelling is
  gone from the completion list.

- The child list of a widget is no longer reported as ignored. `Widgets` is the key the game reads
  the children out of, so a gui mod writing it was being told to delete the one line that does the
  work.

- `PreMultiplyByAlpha` is no longer offered inside a `Texture` group. The game reads
  `MultiplyByAlpha` and has no field of the other name, so the value was written and discarded.

- The completion popup no longer hangs on a long value. A suggestion asked for with the cursor just
  past a few thousand characters of unbroken value text took seconds to answer and now answers at
  once.

- A control character inside a value is no longer reported. The game folds one into the value it
  reads, so a file carrying one loads, and only a control character where a member name belongs
  stops it.

- A reference path ending in `:` and a file path carrying a drive letter are read the way the game
  reads them. `&<C:/mods/x.rules>/Member` used to be split apart and reported twice.

- The part table's export writes a number too large or too small for a decimal as the exponent form
  Excel reads, and cuts a very long text value to the longest one the format takes. Those cells used
  to be written as a wrong number or make the workbook unopenable.

- The dead-field hint, its hover and the schema search now say the same thing about a field the game
  declares but does nothing with. The hover used to say the game never reads it, which is not true
  of every field in that set.

- The mod overview names a conflicting member the way the manifest writes it, group path included,
  and says which checks were not run for an installed workshop mod instead of showing them as passed.

- Removing a `Flammable` field no longer writes a second `non_flammable` category into a part that
  already names one.

- Adding a missing localization key writes it into each language file once. A mod whose manifest
  spells its strings folder differently from the folder on disk, `StringsFolder = "Strings"` next
  to a `strings` folder, was reached under both spellings on Windows and macOS, so the key landed
  in every file twice. The same applies to the extract-to-key refactor and the content wizards.

- Language coverage now only looks at the files the game loads as a language. A backup copy or a
  note kept beside the translations, `en - Copy.rules` or `README.rules`, is no longer a language
  of its own and is no longer counted against the real ones. The same goes for the key a quick fix
  writes into the mod's strings files.

- A mod language is measured against what the mod's other languages add. The keys the game already
  renders from its own file of the same id count as declared, so a complete `en.rules` is no longer
  reported as thousands of keys short and the fill fix no longer offers to paste the game's English
  table into it.

- Filling a language in writes each value with the escapes its source line carries. `\n` and `\"`
  used to gain a backslash on the way in and reached the player as a backslash on screen.

- Hovering a key one strings file hands to another shows the sentence it ends at. A key written as
  `CantStartTip = &CantReadyTip`, the idiom the game's own English file uses, used to hover as the
  reference itself while every other language read as a sentence.

- Hovering a key spelled in another case shows its text. The game resolves a key without regard to
  case and the diagnostics already do, so the hover calling it undeclared contradicted them.

- The coverage hint says what a missing key costs the reader. A key a translation is short of comes
  out in English, and the key path reaches the screen only where English is missing it as well.

- Accepting a suggestion with the cursor inside a value you already wrote replaces that value. It
  used to be written in front of whatever stood right of the cursor, so clicking into the middle of
  `Parts/LaserBlaster` and taking the suggestion left `Parts/LaserBlasterBlaster`. An editor set to
  insert rather than replace still keeps the tail, which is what that setting asks for.

- Renaming the id in a component slot renames the id. It used to rewrite the name of the field the
  id is written in, so the field was replaced by whatever was typed into the box and the part
  quietly lost it. A rename that cannot be carried out is now refused instead.

- Renaming a component rewrites every place the part names it, not only the declaration. The uses
  used to be left pointing at a name nothing declared any more.

- A fix applied to a value written inside parentheses keeps them. The closing parenthesis used to
  be swallowed, and the game reads `(&Path)` only with both, so the part stopped loading while the
  editor reported nothing.

- The colour square beside a string rewrites the tag it sits on when the string runs over more than
  one line, through a trailing backslash or a verbatim string. It used to be measured as though the
  value were on one line, so picking a colour rewrote whatever happened to sit at that offset.

- No refactoring writes into the game's own files or into somebody else's installed mod any more.
  The rename repair, the migration command and the part grid editor each go through one check now,
  and the run says which folder it left alone rather than passing over it in silence. Turn it off
  with `cosmoteerLSPRules.rename.allowEditingVanillaFiles`.

- Moving or renaming a file rewrites only the references that name it. References written with a
  leading slash are left alone, since the game reads those from the install rather than from the
  folder the file sits in, and markup written in a value is no longer mistaken for a path.

- Every command that declares a localization key leaves a file's line endings as it found them. A
  file written with carriage returns used to gain a second one on every line the command touched.

- Making a value modifiable rebases the references nested along with it, and is not offered where
  something in the file reads the value through a reference. The wrapped value becomes a group,
  which the game's expression reader refuses, so the offer is withheld where that would happen.

- A field the game never reads but still requires is no longer offered a fix that deletes it. The
  hint says the key has to stay.

- The part table writes the value you typed into the part you typed it on. A value typed against
  one mod used to be written into whichever mod the table was opened on next, and a value typed
  against a file with unsaved edits could land in a neighbouring field. A saved view no longer
  carries typed values with it.

- The part table's Excel export opens without a repair prompt. Each part's link back to its file
  carried an encoded drive letter that Excel refused.

- An edit made while the part table is still reading the parts is no longer lost. The table used to
  serve the value from before the edit for the rest of the session.

- The part table's narrowing dropdowns keep what you picked when the panel is reopened or the
  window is reloaded, and so does the part it compares against.

- `--assert-loads` no longer answers that a mod loads when an action adds content out of a file the
  game refuses to read. A file that does not parse, or that names the same key twice, now stops the
  mod the way the game stops it, and a file the check could not judge is named rather than counted
  as a pass.

- Import Game Log reads many more of the failures the game writes, including the ones that name the
  file and the path inside it without a wrapper around them. A failure is placed on the line it
  belongs to instead of on whatever file the message above it happened to name.

- Import Game Log no longer reports that a run said nothing about your files when the run failed. A
  failure it does not recognize is shown in the game's own words with a link to the line.

- A field left with an `=` and nothing behind it in front of a closing brace is now reported. The
  game reads that brace as the value, so the group never closes and the file does not load, while
  the editor used to show a perfectly healthy document.

- A `,` or `;` that ends nothing is now reported as the error it is. One on a line of its own,
  a doubled one behind a value and one at the very start of a file all make the game refuse the
  file, and the editor used to call it an unnecessary separator with no effect. The hint stays for
  a separator that really is redundant, and it no longer offers to remove one that an empty `=`
  reads as its value.

- A verbatim `@"…"` value with no closing quote is now reported, and the members under it stay in
  the outline. The value used to run to the end of the file and take every field below it along.

- A backslash at the end of a line inside a quoted value is now reported. The game refuses a line
  break there and drops the file, and the advice on a missing quote used to point at that very
  spelling. It now names the one that works, which is to close the quote, end the line with a
  backslash and open a new quoted piece on the next line.

- An invisible character where a member name belongs is now reported, with its code point named. A
  no-break space or a zero-width character pasted in front of a field makes the game refuse to load
  the mod and nothing said so. Inside a value, a quoted text or a comment it is left alone, which
  is where the game keeps it too.

- A member named by a number is now reported outside a list. `Size { 0 = 2; 1 = 2 }` and
  `Resources { 0 = [steel, 32] }` cannot be read at all, because a name may not start with a digit.
  The positional spelling belongs inside `[ ]`.

- A bare name written twice, or written beside a field of the same name, is now reported as the
  duplicate it is. The game registers a bare name as a member of its own and refuses a name the
  scope already holds. The word a group-level `X = a, b` leaves behind counts the same way.

- A reference through `^` now resolves a base by its index and nothing else. `&^/Name` used to be
  answered with a definition, a computed value, a reference list and a rename, while the game's own
  navigator cannot reach it at all.

- A whole-file `Type` that names nothing is now reported in a sector generator file as well. One
  wrong character used to turn off every top-level check in that file while the game refused to
  load the mod.

- A vector, a point or an arc written as a group is now checked for the keys the game reads out of
  it. `Size { X = 2 }` with no `Y` fails the load, and the editor used to treat the positional
  spelling as a way out of writing both.

- The part comparison table in JetBrains says when the parts could not be read, the way it does in
  VS Code. The answer that carried nothing used to pass without a word.

- A part comparison table that is empty because the game path was never read now says which setting
  to fill in. In JetBrains it read "No parts found.", which blamed the mod for a path that was never
  usable.

- The resource flow and firing chain views in JetBrains now say that the cursor is not inside a part
  they can draw. The view used to be wiped to an empty stage, which reads as a part with no wiring.

- A value written across several lines keeps its colouring on every one of them. A verbatim string
  broken over three lines was coloured on its first line alone.

- A mod that factors its actions out into another file is no longer treated as dead content. A
  manifest writing `Actions = &<acts/list.rules>/Actions` used to leave every file but the manifest
  outside the mod, so the whole Problems panel for it was empty and each file was labelled as one
  the mod does not load.

- A file an action's value side inherits from is loaded by the game, so the editor counts it too. A
  source written as `Overrides : &<fragment.rules>` used to leave the fragment outside the mod and
  the code lens said outright that the mod does not load it.

- A namespace built in two steps resolves. A manifest that adds a global with one action and fills
  it with an `Overrides` in the next used to have every reference through that namespace reported
  as an unknown name.

- The grid editor refuses a click on a field it does not draw. A layer id naming a real field of
  the part, `Size`, used to reach the writers and put a cell into the part's size.

- Go to definition on a shader feature guard reaches the `#define` that switches it on, in the file
  or anywhere in its include chain. A guard nothing defines still answers nothing, since the line
  that tests it is a use.

- Importing the game log no longer calls a run clean when it choked on a file you have since
  deleted or renamed. The run said something about the mod, so the older run's findings stand
  instead of an all clear.

- A game-log finding lands on the file as the disk spells it. A path the game logged in another
  casing used to open a second row in the Problems panel beside the file you have open, and stayed
  there when you saved.

- Running the game-log import from a file outside a mod leaves the findings already on screen
  alone. It used to empty the panel and then explain something else.

## 1.1.0

### Added

- The part table now exports an Excel workbook in place of copying itself out as CSV. The rows come over as a real table with its filter and an average under every column, the grouping becomes columns of its own, numbers stay numbers with the format their unit asks for, the comparison against another part carries over as shading, each part links back to the file it is written in, and a second sheet says what the export was made of. Every formula column is written out as a live Excel formula, so `[MaxHealth] / [@Tiles]` keeps computing in the workbook and can be changed there.

- Three ways a part can send the game's resource search off the ship are now reported. A storage's `PickUpLocation` or `DeliveryLocation` and a resource grid's `GridRect` are read in tiles from the part's top left corner, so a value that lands past the part names a cell it does not own, and a resource sink on a part crew cannot walk through is searched for from cells that are not in the ship's path grid at all. Far enough out, each of these ends the search with an index error and takes the game down with it. Turn it off with `cosmoteerLSPRules.diagnostics.validatePartGeometry`.

- Four ways a galaxy generator can load cleanly and then build a map the game cannot use are now reported. A career generator that runs no `RandomSectorTypes` spawner puts every star system but the starting one on the first sector type, which silently decides its generator, trade routes, missions and encounters. A `ProgressionNodeTiers` priority doubles as an index into an array its own `DesiredTierDeltas` sizes. A `ConnectionRadius` at or below the node spacing leaves a galaxy with no FTL routes at all. A `StartingNodePicker` window written the wrong way round, or a faction candidate count of zero, discards every node. Turn it off with `cosmoteerLSPRules.diagnostics.validateGalaxyGenerators`.

- A resource storage composed out of itself is now reported. A `MultiResourceStorage` answers how much it holds by asking every storage it names, and an `InlineResourceConverter` by asking the one it converts from, so a ring of them asks the same question forever and the game disappears the first time such a part is placed or a ship carrying one is loaded. A stack overflow leaves no dialog and nothing in the log, so the file is the only place it can be caught. Turn it off with `cosmoteerLSPRules.diagnostics.validateStorageCycles`.

- Four numbers the class reading them cannot survive are now reported. A continuous beam whose `Duration` is above zero and whose `HitInterval` is not, including one that writes no interval at all, loops without advancing its damage clock and freezes the game the first time it fires. An `InlineResourceConverter` `FromQuantity` or `ToQuantity` below one is divided by the moment the part is built. A `ShipIconGlowShipScale` of zero sizes a render target from an infinity. Nugget art sliced into more tiers than `MaxPerNugget` holds divides by an empty tier. Turn it off with `cosmoteerLSPRules.diagnostics.validateNumericDomains`.

- A storage handing a crew more of a resource than one crew member can carry is now reported. The storage works out the transfer from its own `MaxResourcesPickUp` or `InitPickUp` and subtracts that whole number from itself, while the crew keeps only a stack, so the difference is destroyed with nothing said anywhere. The stack is read out of the resource file the id names, with a manifest replacement of that member applied. Turn it off with `cosmoteerLSPRules.diagnostics.validateResourcePickups`.

### Fixed

- A region or radius written as zero shows in the part grid editor again. `Distance = 0` says the
  region is exactly the part rect and `Radius = 0` is a circle with no reach, both of which the
  author wrote on purpose, but the layer list read a zero as nothing written: the layer opened
  switched off, carried no count, and said nothing about why.
- A part grid that cannot be drawn now says so instead of leaving the last picture on screen. The
  render ran inside a promise continuation, so anything it threw became an unhandled rejection: the
  panel kept whatever it had drawn before, the sidebar still read correctly, and nothing anywhere
  told the author the view had gone stale.
- The webview pages under `media/` are type-checked again rather than opted out of it. They carried a
  blanket suppression at the top, which hid every mistake in them from the editor as well as from the
  build. `npm run check-types` now covers them.
- Completion inside the name of a field that is already written now offers that field again. With the cursor in `Ki|nd = Combat` the field counted as already present and was withheld, so the popup, filtered by the letters before the cursor, came up empty.
- Eight refusals that a refactoring can report now each say what happened. Moving a block into a file of its own gave only "The block could not be moved." when the block had moved since the offer was made or when it is the one thing its file declares, creating a component said as little when the reference had moved, and a new content file that could not be registered named no reason for five of the cases that stop it.

## 1.0.2

### Added

- A value that divides by zero is now reported. The game reads it as NaN, which a fractional field keeps as its value and a whole-number field refuses with an overflow while it loads, so the same expression is a silent wrong number in one field and a file the game will not load in another. Turn it off with `cosmoteerLSPRules.diagnostics.validateDivisionByZero`.

### Fixed

- Arithmetic is now computed the way the game computes it, in decimal. `10 / 3 * 3` reads 9.99999999999999 rather than 10, so `floor` of it reads 9 and a whole-number field fed such an expression is no longer shown as fine when the game refuses it.
- `round` now takes the two arguments the game's parser demands and rounds halves away from zero, so `round(-2.5, 0)` is -3.
- A math name the game has no function for is now reported rather than computed. `pow`, `atan2`, `cbrt`, `sign`, `sum`, `avg` and `lg` all look like they work and all stop the game loading the file. The part table's formula columns keep them, since a column is never read by the game.
- Math names are now matched exactly, as the game matches them, and a name that is only miscased is offered the spelling that works. `Sqrt(16)` and `PI` used to compute a number.
- A call whose arguments carry a comma is now reported unless it is quoted, because a comma ends a value. The same goes for a reference written bare in an expression, where only `(&path)` is substituted.
- An expression written in quotes is now evaluated, so the hover and the hint show its value. That is the form the game's own files use for every call with a comma in it.
- A percentage multiplied by a reference is no longer labelled a percentage, which read a recoil as 3000%.
- Field documentation no longer calls armor a structural part. `HealthType` is `Operational` on every vanilla part but the five structure pieces, so a bullet's structural hit, penetration and status rules never apply to armor plating.
- Signature help now reads only the line the cursor is on and ignores what a comment or an escaped quote says.
- A string left without its closing quote now ends at the end of its line, the way the game's own reader ends it, and is reported on the quote that opened it. Typing a quote in front of a word that was already there used to swallow the rest of the file.
- A value left half written no longer takes the member below it. A line ending in an operator, in a sign, or in a call that is still open used to absorb the next field, which then disappeared.
- A member written as `Name : Base` before its braces are typed is now kept, with the base it names, so completion and go to definition work while it is being written.
- Colouring now covers exactly what is written. A negative number no longer paints the bracket after it, a value written across several lines no longer paints past its own line, and `90d` and `1.5r` read as the numbers they are.
- The outline and the breadcrumb now cover the whole of a value written across several lines. Such a field used to end past the end of its first line, so the cursor on a continuation line belonged to no field at all. An unnamed element of a list is now picked out by the brace it opens with rather than by a span of the line it sits on.
- `90 d` and `2 r` no longer show a computed value. The game reads an angle suffix only where it stands right behind the number and refuses to load a file that writes a space in front of it. `50 %` keeps its value, which is the one the game reads there.
- The formatter no longer puts spaces around punctuation that belongs to a value, so `Key = a:b` and a written-out address keep their meaning.
- Required now means what the game's deserializer means by it, which brings 319 more fields into the check, and the scaffold offered by completion lists the same fields the check reports as missing.
- A component whose name happens to match an inheritance base somewhere else in the project is no longer skipped by the required-field check.
- A quick fix whose offsets no longer match the text is refused instead of applied to the wrong place, and a did-you-mean fix keeps the quotes of a quoted value.
- Completion inside an inheritance header now offers the bases rather than the field names, and it does so before the braces are typed. Reference paths walk the inheritance chain, `Action = ` offers the verbs, and a comment or a finished value offers nothing.
- A reference that hops through a base, an alias or a list element now finds what the mod itself adds, and an `Add` naming a member of a whole game file resolves through the file's own alias.
- A mod whose actions live in a fragment list not named `Actions` is now read as actions rather than as ordinary rules.
- A member an action creates is now known to the rest of the mod even when the action that creates it lives in an included fragment rather than in the manifest. A second action writing into that member used to be reported as a target the game does not have.
- A `.txt` file counts as rules content only when the project actually reaches it, through a `.rules` file or through another `.txt` that file reaches in turn. A folder of renamed leftovers that name only each other is no longer read as rules and no longer reports anything.
- Renaming a middle segment of a reference path now renames that segment rather than the one at the end.
- The colour picker no longer flattens a channel it did not change, a colour group written in mixed forms shows its real alpha, and colours written as hue and saturation, as a shader constant list, or as a name all get a swatch.
- Every shader the game ships now translates to GLSL that compiles, so the preview shows the shader rather than a stand-in. A colour constant written with arithmetic renders its own colour, a particle def written at file scope shows its ramp, and an include resolves the way the game resolves it.
- A colour written as a single word that names no colour the engine knows is now reported. Turn it off with `cosmoteerLSPRules.diagnostics.validateColorValues`.
- A manifest whose `CompatibleGameVersions` names no version the installed game accepts is now reported, with a fix that sets the current version, and migrating a workspace brings the manifest to that version first.
- A client that opens no folder no longer leaves the server silent for the rest of the session, and a failure during startup is written to the client log instead of vanishing.
- The extension now starts when a single `.rules` or `.shader` file is opened without a folder.

## 1.0.1

### Fixed

- An asset path is now checked the way the game reads it, against the folder of the file it is written in only. A group inheriting a base from another folder no longer had that folder tried as well, which reported a path the game cannot load in one session and not in the next.
- A missing asset that sits in a sub-folder of the file's own folder is now found, and the fix writes that path.
- Path completion now works inside a list of assets such as `RandomSounds = [""]`, and in a group that gets its class only through a base in another file, such as `CrewEnterEffects : /BASE_SOUNDS/AudioInterior`. Before, nothing was offered there until a slash was typed.
- Everything written inside such a group is now understood as well: a nested group such as `DynamicVolume { … }`, the elements of an enum list, the `Type =` of a group in a list, and a cross-file id such as `SpecificFaction = …`. Field and value completion, hover, go to definition, rename and the checks were all silent there before.
- `Flammable = false` on a part without a `TypeCategories` list of its own is now migrated too. The fix writes `TypeCategories : ^/0/TypeCategories [non_flammable]`, extending the list the part inherits the way the game's own files do, when a base of the part declares that list. Before, such a part was only listed for review, which is what most parts written against an older game are, since they inherit the list from the game's base part.
- The station generation command, created the statisicon with the wrong path and could lead to a crash.
- The arrows of the resource flow and the firing chain were drawn as filled shapes rather than lines, so an arrow that bowed back to an earlier box covered the drawing as a solid sail and two arrows side by side read as one thick one. They are lines again.
- The words of an arrow, the amount, the resource and how often it moves, or the member that fires, are now written on the arrow itself rather than kept for its tooltip, so a heat line is told from a battery line without hovering each one.
- Every resource has its own arrow colour in the resource flow, and every chain its own in the firing chain, named after the trigger it starts from, with a swatch per colour in the legend. Before, every arrow was the one green the boxes that move resources also had, and a part with twenty crossing arrows read as one tangle.

## 1.0.0

### Added

- Parts can now be compared side by side. `Cosmoteer: Compare Parts in a Table` gives every part of the game and of the mod being edited a row, and any field they carry a column, resolved to the number the game computes rather than the text the file writes, so a stat the game works out from three references elsewhere in the file reads as the figure it ends up being. Narrowing to a category, a component kind or one mod narrows the columns with it, so comparing shields offers the fields shields have rather than every field in the game. Columns are dragged into the order you want them, sized by their edge and frozen against the left, a formula column computes over the other columns with the functions of the rules math, and picking a part to compare against shades every number against it, blue below that part and red above it, with a key beside the picker saying so, since the colour says where a number stands and not whether that is better. The whole setup can be saved under a name, and whatever you had set up is there again the next time you open the table.
- What one group changes from the game can now be asked for on its own. `Cosmoteer: Diff This Group Against the Game's Version` compares the group at the caret against the nearest base of it the game ships, and lists only what the game loads differently here. A member the group leaves to its base is left out, and a value written as a whole group or list is compared rather than skipped.
- Where a part's resources come from and go can now be drawn. `Cosmoteer: Show Resource Flow` says in a sentence on each box what that component does with what reaches it, such as "holds up to 40 bullets" or "crew deliver power here", and writes on each arrow how much of which resource moves along it and how often.
- What a part fires can now be drawn. `Cosmoteer: Show Firing Chain` follows the triggers from component to component, whatever the member each one is written in is called, with each wait that works out to one number on its box and the output named where a component offers several. A proxy is drawn as fired by what it stands in for, so a chain no longer stops at every relay, and a proxy reaching across to a neighbouring part says so rather than naming a component this part does not have. `ChainedTo` is left out of the drawing, since it places a component relative to another rather than firing it. Nothing is drawn to scale, since a buff can move a wait and a continuous effect never ends.
- What a saved ship places can now be read. `Cosmoteer: Show Ship Blueprint` reads a `.ship.png` out of the low bits of its own picture and lists every part it sets, with a count and whether the project declares that part. A blueprint naming a part a mod has renamed or removed loads with holes in it and the game says nothing, which is what the list is for. The command asks which ship to read when the editor is not on one, since a saved ship is a picture rather than a file you edit.
- A saved ship can now be put into a faction's spawn pool with nothing typed. `Cosmoteer: Add Ships to a Faction` reads a `.ship.png`, or a whole folder of them, and rates each ship the way the game does: the tier is the game's own arithmetic over the price of the parts, the doors and the crew, the difficulty is read against what the game's own ships of that tier spend on weapons and armor, and the role comes from what the ship carries, so an unarmed ship with storage is offered as a trade ship, one built around its bunks as a crew transport, one that cannot fly as a station and an armed one as a combat ship. Each ship is copied into `builtin_ships/<faction>/<role>/` and registered the way the game's own ships are, a civilian ship gets its trade route in the career mode, the faction's file is added to the built-in ships from the manifest, and every suggestion can be adjusted before anything is written. A ship the game already has a built-in ship named after is set aside as soon as the files are read, before a faction is asked for, since the game refuses the duplicate. Two more roles cover the rest of the game's own tree: a wreck for the debris fields, and a starter ship the career mode offers when a new game begins, with its description key declared in the language files. A station gets its stasis icon drawn beside it, the white silhouette the map shows while it is out of sight, the way the game's own icon generator draws it.
- A faction can now be created from one form. `Cosmoteer: New Faction`, also offered while adding ships, asks the id, the name and the border colour on a form that keeps its answers while you look elsewhere, then writes the faction with free player indexes, its share of the galaxy and the tier ranges of its systems, an FTL beacon that marks them on the map, and its name in every language file, each wired in from the manifest. A faction missing any of those loads without an error and owns nothing. The form also takes a PNG for the icon and a saved ship for the beacon, both copied into the faction's folder, and writes a lore page for the codex with its texts as keys to fill. Left empty, the icon and the beacon ship are the game's own until you replace them.
- A nebula can now be created from one form. `Cosmoteer: New Nebula` takes a look from one of the game's own nebulas, inherited whole with its shaders, its effects on ships and its sounds, replaces its three colours with yours, and asks where it spawns: radius, how many per sector, how far from the centre, and whether the starting sector stays clear. It writes the nebula, its spawner entry for the career sectors, its doodad for creative mode and its tooltip and HUD keys, each wired in from the manifest.
- A galaxy size can now be created from one form. `Cosmoteer: New Galaxy Size` takes a name and a number of systems, clones the game's standard generator with that count, and offers the size when a new career or creative game begins, with its name and tip in the language files.
- An asteroid type can now be created from one form. `Cosmoteer: New Asteroid Type` takes a resource, one of the game's deposit looks, a rarity and the sizes, and writes the deposit tiles, the asteroid recipes, the spawner entries, the hard conversions and the manifest actions, with the names declared in every language file.
- A planet can now be created from one form. `Cosmoteer: New Planet` builds on one of the game's own planets, inherited whole with its style and orbits, names it, optionally gives it a size of its own, and asks where career sectors place it: inner planet, outer planet, a moon of either, or the creative palette only. It writes the doodad and its name key and wires both the registry and the sector spawner from the manifest.
- A resource can now be put into the career trade from one form. `Cosmoteer: Resource in Trade` picks one of your mod's resources, or a game resource the game does not trade, sets how common it is on the game's own scale and whether stations stock it or buy it, and writes the two manifest actions that put it on every trade ship and in every station.
- Everything the wizards create is now one entry away. `Cosmoteer: New…` lists all of it in one picker, from the palette, from a folder's context menu and from the editor, and hands over to the wizard with that folder as the mod to write into.
- `Cosmoteer: New Content File` gained three kinds of the game's gui registries: a build toolbar category, a part stat line and a part toggle. Each is written under `gui/`, registered from `mod.rules` with its language keys, and the summary says what a part has to write to use it. A name the game or the mod already uses as an id is refused.
- A tech can now be created from one form. `Cosmoteer: New Tech` takes one of your parts, a cost and the techs it builds on. The tech reads the part's name, description, icon and toolbar group by reference and is added to the game's tech tree, which is what makes the part something a career buys at a station.
- `Cosmoteer: New Content File` gained a buff and a codex page. A buff is written under `buffs/` as one member of the game's buff map and merged in from `mod.rules` with an `Overrides`, and a name the game or the mod already uses as a buff is refused, since it would replace the vanilla buff. A codex page goes under `codex/` with its title and paragraph keys in every language file and is appended to the game's tutorial pages.
- `Cosmoteer: New Content File` gained two kinds: the title screen ship, a saved ship of yours copied in and set as the one the menu flies in, and a roof decal folder, whose PNGs the paint tool offers under a group of their own. The ship wizard gained storage pods, the loot the game drops beside wrecks.
- An `Overrides` whose body puts a whole group in the target's place is now reported. The game does not merge an `Overrides` body into its target: `Overrides { Components { Damage = 6 } }` leaves the part with one component, and every other component is gone when the mod loads, with nothing said about it. The warning names what is dropped, and the fix targets the deepest group the body descends into and writes only the members beside it, which is the form the game's own example mod uses.
- A manifest action that appends a whole list as one entry is now reported. The game reads each element of `ManyToAdd [ ]` and the value of `ToAdd` as one entry, so a reference to a list of entries lands as a single entry it cannot read. The fix rewrites a one-element `ManyToAdd [ &<file>/Member ]` to `ManyToAdd = &<file>/Member`, which adds the list's entries.
- Moving or renaming a `.rules` file now rewrites the references that name it, and the references the moved file itself writes, so the file lands with its wiring intact.
- A reference naming its own file can now be written as the `~` form it is, from the lightbulb. It says the same thing and keeps saying it after the file is renamed.
- The members of a group can now be written in the order the schema declares them, from the lightbulb. The offer is refused outright for a group holding a name the schema does not know, a name written twice, a comment between two members, or two members sharing a line.
- A media-effect bucket now says on hover which of the registry's lists holds it, where in that list it sits, and what it therefore draws between.
- A prohibit shorthand on a part whose `Prohibits` list is empty is now reported. The shorthands add one keep-out rect per category the list names, so with no category named they add nothing at all.
- A recorded rename of an enum member is now reported as the rename it is, with the version that made it and a fix. The registry ships empty: an entry has to come from a changelog naming the rename, the way every other deprecation in this editor was recorded.
- An action written into a manifest's `Actions` list without its own `{ }` braces is now reported. Its fields land as loose entries of the list, the game cannot read the manifest, and the mod is dropped with a load error, while nothing used to be said about it.
- The text markup a language file's strings carry is now completed as it is typed. A `<` inside a string offers every tag the game draws and closes the element for you, then its attributes and the values they take, with a swatch on each named colour, the project's localization keys inside a `<string id=…>`, and the images it registers inside an `<img name=…>`: the game's own text sprites plus one per resource and per faction.
- A colour written in a language file's markup now carries a swatch and opens the colour picker, `<color r='250' g='176' b='86'>` and `<background hex='202020'>` alike. Picking a colour rewrites the tag in the form it was written in.
- Text markup is now judged tag by tag rather than only for its shape. A tag the game draws nothing for, an attribute it throws without and a value it cannot parse are reported the way an unclosed tag already was, and an attribute the tag never reads is faded out as the dead weight it is. An `<img name=…>` naming an image nothing in the project registers is reported, and a `<font>` tag is reported outright, since nothing in the game ever registers a font for it to find. Turn it off with `cosmoteerLSPRules.diagnostics.validateTextMarkup`.

### Fixed

- A part's components are now read the way the game registers them: those that take their type from a base they narrow, and those kept inside a group a toggle switches between. The game gives both the same flat ids as the components written beside them, so the grid editor used to draw a laser blaster without its emitters and a thruster without the heat storage it inherits.
- A duration field written as the engine's plain time type, such as a part's `ConstructionSwapDelay`, now reads in seconds on hover and in the inlay hints. Only the modifiable spelling of a wait carried its unit, so most of the game's delays and intervals showed as bare numbers.
- A file a manifest action wires in whole, such as a lore page appended to the codex or a base appended with `AddBase`, now hovers, completes and validates at its top level. Its nested groups were typed from the action's target, but a plain field written at the top of the file was not, so a faction's lore page opened with nothing to say about `TitleKey`.
- Setting a second title screen ship now points the mod's existing `Replace` at the new file rather than adding a second action for the same value. The summary names the file the menu showed before, which is left where it was.
- A faction's defense platforms now carry the faction's name as their id prefix, the way the game's own files do (`IDPrefix = "Cabal"`), rather than the id with its first letter raised. A two-word faction reads as `Probe Raiders Small Laser Platform` where it used to read `Probe_raiders Small Laser Platform`. The collision check judges the id the platform really gets.
- A localization key added to a nested group, such as the paragraphs of a lore page under `Lore/Faction`, no longer lands between the group's indentation and its closing brace. The new line takes the group's indentation and the brace keeps its own.
- Saving a file no longer costs seconds before the problems of the next edit appear. One changed file used to empty every whole-mod cache in the server, so the next validation walked, read and parsed the mod again. Now only that file is read again, and the first file opened after a start no longer waits for that read either: the mod is read once in the background after the scan.
- Typing in a part file under `ships/` no longer rebuilds the ship-layer index on every keystroke, which re-listed the game tree each time. It is rebuilt when a ship file or a manifest changes on disk.
- Starting the server with workshop mods installed no longer re-reads every workshop file into the word index. The persisted index is trusted for the folders the first sweep has not covered yet.
- A whole-workspace scan parses each file that mentions an id once instead of once per id, and the word index answers a repeated token from memory.
- A file opened right after a start no longer waits for the whole-mod read behind the duplicate-field hint. Its other problems show at once and the hint follows when the read is done.
- Starting the server reads far fewer files of the mod: the files an earlier start found to carry no mod actions are remembered and skipped until they change.
- The alias walk from `cosmoteer.rules` is kept between sessions as well, under the same gate as the scan results, so an unchanged project starts without parsing the aliased fragments again.
- A declaration a mod keeps where it likes is now known by its id: one handed to the game from the manifest, and one named only by the field that reads it, which is how a bullet file sits next to the weapon that fires it. Such a file used to be rooted by its path alone, so its `ID` reached nothing and the mod's own resources and bullets were missing from completion and from every check that reads the project's ids.
- An id two files declare no longer disappears when one of them is edited. The index recorded a single declaring file per id, so re-reading that one file took the id away from the other, and every reference to it started reading as unknown until the whole project was walked again.
- An `Overrides` action whose source inherits from a file of the mod (`Overrides : &<my_file.rules> { one more }`) now carries what that file supplies as well, whether it names a whole file or a group inside one. Only the members written inline were read before, so everything the mod added through the file it inherits from was missing from completion, hover and the checks that read what a mod merges in.
- A mod is no longer reported as depending on itself. A mod worked on in the mods folder is usually installed from the workshop as well, and an id it declares itself resolved into whichever copy was reached first, so a file naming its own mod's resource was told to add its own mod to `Dependencies`. Two folders writing one manifest id are one mod.
- A resource flow number written as arithmetic, which is how a part writes almost all of them, is now read. A capacity, an interval, a conversion quantity, a change amount and a drain sink's numbers were all left off the drawing unless they were written as a bare literal.
- An `Overrides` action whose source names a group inside a file, such as `Overrides = &<patch.rules>/Patch`, now merges that group's members. It used to merge nothing, so every member such an action supplies was missing from hover, navigation, the inherited-field popup and the effective-group report.
- Renaming a declaration now rewrites a reference written on its own as a list element, such as a media effect naming a particle right after a `{ … }` element. The game reads such an element as a reference like any other, and it used to be left behind naming something that no longer exists. Find-all-references, the highlight and hover answer for it too, and a rename can be started from one.
- Two members of one group whose names differ only in case are now reported as the duplicate they are. The game matches a member name without regard to case, so the second one was already a failure. The message says what really happens as well: a group holding the same name twice makes the whole file fail to load, rather than the last one quietly winning.

## 0.9.0 Beta

### Added

- A number the game also reads as a group can now be rewritten into that form in one step. The lightbulb offers "Make this modifiable" on such a field, writes the value the file already had as its `BaseValue` and leaves the caret in an empty `Modifiers` list. The offer runs the other way on a group that carries nothing but its base value.
- A component a part wires before declaring it can now be declared from the lightbulb. You pick the kind, and the declaration is written where the part keeps its components, with every field the game throws without scaffolded and a tab stop on each one. A part that inherits its components gets a `Components` group written with it.
- An inline block can now be moved into a file of its own. The lightbulb writes the file, replaces the block with a reference to it, and re-expresses every path the block carries against the folder the new file lands in. A block that reads something outside itself is refused by name rather than moved.
- Every class the schema knows now says what it is in one sentence, on the class page in `Cosmoteer: Search the Schema` and on the hover over a `Type =` value. The ones a modder actually writes are worded for modders rather than for the game's own developers, and a handful whose game documentation described something else are corrected against what the engine really does.
- A component wired into a slot that reads another kind of component is now reported. The game resolves such a value through a typed lookup and throws while building the part, so a weapon pointed at an emitter where a toggle belongs used to be a crash with nothing said beforehand. The kinds come from the game's own code, the part's own components of the right kind are offered as the fix, and anything the extraction cannot type is left alone.
- A bucket declared twice in the media-effect registry, and a bucket list longer than the band the game reads out of it, are now reported. Both stop the game loading, and a registry with no `default_bullet` bucket is warned about, since every bullet sprite that names no bucket of its own falls back to it. Turn it off with `cosmoteerLSPRules.diagnostics.validateEffectBuckets`.
- A part category, part feature or ship tag written once in the whole project that is one typing slip from a name several files write is now hinted at, with the established name offered as a fix. Such a name exists because a file writes it, so a misspelled one used to declare a category of its own in silence. Turn it off with `cosmoteerLSPRules.diagnostics.validateMarkerVocabulary`.
- The language files of a mod are now compared against each other. A language that declares fewer keys than the ones beside it is hinted at, with a fix that writes every missing key in with the English sentence to translate, and a translation that drops or invents one of the English text's placeholder slots is reported. Turn it off with `cosmoteerLSPRules.diagnostics.validateLocalizationCoverage`.
- A field a sibling switches off is now faded out with a remove fix. The game reads a converter's `MinFromQuantityForConversion` only beside the `FromStorage` shorthand and a sprite grid's `RectType` only while `GridSize` is unwritten, and neither the schema nor the file says so. Turn it off with `cosmoteerLSPRules.diagnostics.validateInertFields`.
- A manifest action aiming at a node an installed mod already replaces, removes or writes is now reported, with the mod named and which of the two the game applies last. Overrides are compared by the members they write, since two mods writing different members of one group both take effect. Turn it off with `cosmoteerLSPRules.diagnostics.validateModConflicts`.
- The field-name popup now offers the fields the game's own files write most before the ones it never writes, inside the required and optional groups the list already had.
- Who reaches a declaration can now be asked for. Show Call Hierarchy on a group or a member lists the files that reference it, include it, inherit from it and the manifest actions that name it as a target, and expanding a row walks one hop further out. The other direction lists what the declaration reaches.
- A file of a mod now says on its first line whether the mod loads it at all. A file outside the closure of the manifest's actions is content the game never sees, and the lens names the file that mentions it where one does. Turn it off with `cosmoteerLSPRules.codeLens.showFileReachability`.
- A whole mod can now be created from the editor. `Cosmoteer: New Mod` asks where it goes, what it is called and who wrote it, then writes the manifest and the language file, with the id derived from your name and the mod's and the game versions taken from the installed build. Nothing is copied out of the game's own example mod.
- The mod overview now names the mods on this machine that write what this mod writes. Each row says which node both claim, what each of them does to it and which of the two the game applies last, and a health row counts them. An action a mod inherits from an included file counts as its own, which is where a mod that keeps its whole registration in one fragment file writes from.
- An indicator sprite component that hides an indicator its own list does not have is now reported. Naming its own index is a refusal the game states without saying which indicator, and an index past the end fails the load with no message at all. Both come from adding an indicator at the head of the list without shifting the numbers underneath. Turn it off with `cosmoteerLSPRules.diagnostics.validateIndicatorIndexes`.
- A buff provider chaining from a buff its own part cannot receive is now reported. The game checks this while reading the part and throws outright, so the whole data tree fails to load and the game does not start. Turn it off with `cosmoteerLSPRules.diagnostics.validateChainedBuffReceivable`.
- A language file string whose markup the game cannot read is now reported, with the tag, the attribute or the bare `&` that broke it named. The game answers such a string by drawing it again with its tags visible as plain text and logging nothing, so a single unclosed tag reaches the player as markup. Turn it off with `cosmoteerLSPRules.diagnostics.validateTextMarkup`.
- A part component chain that leads back to itself is now reported. Nothing guards the chain at either end, so a closed one takes the process down the moment the part is created, with no dialog and nothing in the log. Turn it off with `cosmoteerLSPRules.diagnostics.validateChainedToCycles`.
- A bullet whose components the game cannot build is now reported: a second physics component, none at all, and a hit or a targetable written above the physics component. The last one is decided by the written order alone, which means nothing anywhere else in the format. Turn it off with `cosmoteerLSPRules.diagnostics.validateBulletComponents`.
- An enum value the field's type allows and the class reading it refuses is now reported. A fixed weapon reads only `ShipParts` as its auto-target type and the game refuses to load anything else. The value popup stops offering such a member as well, whether or not the report is on. Turn the report off with `cosmoteerLSPRules.diagnostics.validateRefusedEnumValues`.
- A range written the wrong way round is now reported where its consumer cares. The whole-number roll refuses a high end below its low one and throws where it draws the number, while ranges read as interpolation bounds count down on purpose and are left alone. Turn it off with `cosmoteerLSPRules.diagnostics.validateValueRanges`.
- A blend sprite situation code the game cannot expand is now reported, both a character outside `0`, `1` and `*` and a code whose length its slot does not allow. The game throws on the first the first time that sprite is drawn. Turn it off with `cosmoteerLSPRules.diagnostics.validateBlendSpriteCodes`.
- A field the game reads and then acts on wrongly is now reported. An `ExcludeID` on a part criteria is added to the list of parts it matches rather than the one it excludes, so it silently becomes the only part accepted, and a rename fix is offered. Turn it off with `cosmoteerLSPRules.diagnostics.validateMishandledFields`.
- A part naming itself as the part it leaves behind when destroyed is now reported. Working out what such a part costs and what it drops both walk that chain with no guard against a loop. Turn it off with `cosmoteerLSPRules.diagnostics.validateUnderlyingParts`.
- A door presence toggle whose cell lies inside its own part is now reported. The game turns that cell into a door beside the part and has no answer for one inside it, so the part throws when it is created. It is part of the part grid checks, so `cosmoteerLSPRules.diagnostics.validatePartGeometry` turns it off with the rest.
- A bullet component wired into a slot that reads another kind of component is now reported, the way a part's components already were. Every one of those slots is read through a raw lookup and an unchecked cast, and three of the component kinds never register at all, so naming one was a crash on the first shot.
- A value the part grid editor edits that is written as a reference is now followed to its declaration and changed there, instead of a literal being pasted over the reference. A rect, a point, a cell, a component location, a polygon vertex and a radius all write through, each number in whichever file of the mod declares it, and only the numbers the gesture actually changed are touched. One constant read by several fields changes all of them, which is what the file already said, and the editor says where the write landed and how many other places read it. A declaration in the game's own files or in another mod is refused by name.
- The mod overview now opens with a health table: whether every manifest action finds its target, how much of the mod the game loads at all, ids registered twice, part grid values out of the part's reach, how far each language file is behind the one it follows, fields the game never reads, field sets repeated across files, and overrides that change nothing. Each row links to the places it found.

### Changed

- The mod overview now reads the checks the editor has already run instead of walking the mod again, so the report opens without a pause on a large mod.
- The extension's settings are now grouped by area in the settings editor. General, diagnostics, hover, inlay hints, code lens, formatting, code mods and the decompiler each get their own page under the extension instead of one list of every key.
- The part grid editor and the shader preview now speak the editor's language, so their toolbars, messages and tooltips are translated with the rest of the extension.

### Fixed

- A range written with the wrong number of list elements is now reported as an error saying the game refuses to load the file. It used to be a cosmetic warning claiming the game never reads the extra element, which is not what the reader does with it.
- A reference whose chain leads back to itself now says so, instead of reporting the same thing a misspelled name reports. No spelling change fixes a loop, and the value it stands for can never be computed at all.
- The toggled blend sprite documentation no longer claims the game draws nothing for an uncovered combination of toggle states. The generator takes that flag and never reads it, so it still throws.
- Updating the extension no longer throws away the checks it has already done for a change to documentation alone. The prose shown on hover is no longer part of what the on-disk caches are keyed by, since nothing they hold depends on it.
- A part whose `Size` is written as a reference is now drawn at that size instead of as a single cell, and the same goes for a component location, a port cell, a tile line start and a graphics slot offset, which were drawn as absent. Every one of them can be dragged, and the number is written where it is declared.
- The part grid editor now re-renders when a file it reads changes, not only when the part's own file does. A part whose size or rect comes from a constant in another file was left showing the old geometry after that constant changed, whether it was changed by hand or by dragging a handle.
- The part grid editor now shows the whole part. Its sprites are placed from a `Location` written as arithmetic, the components a part gathers from other files through its `Components` bases are drawn with the ones it declares itself, and a single field reaching far outside the part, such as a wide `BuffArea`, no longer frames the canvas around itself and shrinks the part into a corner.
- Zooming into a large part in the grid editor no longer leaves the canvas blank.
- A part rect written from references or math, which is how `PhysicalRect = [0, 0, &~/SIZE/0, &~/SIZE/1]` and `SaveRect = &PhysicalRect` are usually written, is now drawn in the part grid editor. It draws dashed, and dragging it writes the numbers where they are declared.
- The part grid editor now opens with the whole part in view instead of scrolled into its top-left corner, and a fit button returns to that view. A wide part is no longer squashed to the panel width.
- The rect of the layer being edited is now washed with its color, so a rect spanning the whole part is visible against the sprites.
- A layer whose checkbox is off can no longer be edited in the part grid editor.

## 0.8.0 Beta

### Added

- Render layers are now offered and checked per ship class. Only the layers the part's own ship declares are suggested, and a layer no ship declares, or one belonging to another ship class, is reported with the ship named. Turn it off with `cosmoteerLSPRules.diagnostics.validateRenderLayers`.
- Quotes, braces, brackets and `<` now close themselves as you type, and `//` and `/* */` comments toggle with the editor's own comment shortcut.
- A path field whose file or folder is not on disk is now reported, read against the folder of the file it is written in. The closest existing name is offered as a fix. Turn it off with `cosmoteerLSPRules.diagnostics.validatePaths`.
- A sprite drawn out of shape next to the others in its list is now hinted at, with a fix that rewrites its `Size` to the shape the first level of the list is drawn at. Turn it off with `cosmoteerLSPRules.diagnostics.validateSpriteGeometry`.
- Every place a file names the same thing now lights up when the caret rests on it. Members, group names, references, cross-file ids and particle data channels are covered, with the declaration marked apart from the places that read it.
- Typing a field name inside a group that inherits now marks the fields the base already writes, each carrying the value it already has and the file and line it comes from.
- A value in the game's own files can now be overridden from your mod in one step. The caret on it writes the `Overrides` action into the mod's `mod.rules`, with the value copied across and its paths rewritten to read from the game folder.
- A new part, resource, shot or media effect can now be created and wired into the game in one step. `Cosmoteer: New Content File` writes the file with its required fields, derives the id, adds the name and description keys to every language file, and registers a part in the ship class you pick.
- A part, a resource or anything else that declares an id can now be cloned under a name of your own. For a part the whole folder comes along, ids and paths are rewritten inside the copy, and the result is shown as a diff before anything is written.
- A reference can now be walked segment by segment. `Cosmoteer: Explain This Reference` says which hop stopped, where the last one that worked landed, and every member the game really has at that place.
- A deprecation a mod repeats across many files can now be fixed everywhere in one step. The lightbulb offers that one change for the whole mod beside the fix for the line under the caret, and shows every file it would rewrite as a diff first.
- A mod can now be checked from the command line, so a build can fail on what the editor would have shown. `npx cosmoteer-rules-lint <folder>` runs the same whole-mod checks and reports as text, JSON, SARIF or GitHub annotations.
- `--assert-loads` answers whether the game would load the mod at all. It walks every manifest action and answers with its own exit code, so a build fails on a mod that will not load.
- What a game update did to your mod can now be asked for. `Cosmoteer: Show What the Game Update Changed` compares the project against what it reported under the previous game version and names every finding the update added and every one it took away.
- A hover now says where the declaration under the cursor stands in its group's chain. A member names the value it replaces and the file and line that one is written in, and a group's own name says how many of its fields its bases supply. Turn it off with `cosmoteerLSPRules.hover.showProvenance`.
- A reference can now be replaced with the value it stands for. The lightbulb offers "Inline the value" on a reference resolving to a single written value, and the value is copied the way its own file spells it. A path that would name something else from here is refused rather than moved.
- The effective-group report now lists what a mod loads in place of the game's own value, with the game's value beside it and a link to the line it is written on.
- A value a mod's manifest overrides is now read as the value the game loads. An `Overrides` action replaces the member it names, so hover, navigation and the reports answer with the mod's value where they used to answer with the file's own.
- The mod overview now names which unreachable file brings the most others back with it, and names the file whose commented-out line disabled the chain where one did.
- A reference that does not work out to a number now shows what it points at, both inline and on hover: the written value, a list's entries, a group's fields, or the name of the file it names. Turn the inline half off with `cosmoteerLSPRules.inlayHints.showTargetValue`.
- The mod overview now lists the mod's own parts that no tech in the project unlocks. Such a part is buildable from the start of a career rather than broken, so the section says so rather than reporting a fault.
- A particle channel a file computes that nothing in the effect reads is now faded out. That is what a channel name misspelled on one side of the pair leaves behind, and the particle simply draws without whatever it was computing. Turn it off with `cosmoteerLSPRules.diagnostics.validateUnusedParticleChannels`.
- A manifest's `Replace` and `Remove` actions are now read the way the game reads them. A member a mod replaces shows the value the mod puts there, and one it removes is gone from what the game loads, so the reports and hovers stop describing a file the game never sees.

### Changed

- Problems now appear about twice as fast after you stop typing.
- Checking a whole mod is faster. A pass reads each folder once instead of once per reference into it, and which ships a part may be drawn on is worked out once for the project instead of once per part file.
- The language server is started with more room for short-lived data, so the collections a whole-mod check used to trigger are rarer and no longer stall it for up to half a second at a time. It also settles back to less memory once the check is done.
- A second check of the same mod is now nearly instant, and reopening a project it has already checked no longer redoes the work. The results a pass computes are kept for the next one, which used to be thrown away for a large part of the mod because the word index behind the cross-file checks was still growing while the pass ran.
- Reading a file is about twice as fast, which shortens startup and every check that follows.
- Whether a file is a language-strings file is now worked out once for the mod rather than once for every file checked, which used to re-read the mod's manifest thousands of times over a whole-mod check.
- Starting up in a mod is faster. The indexes that read a mod's actions no longer parse every file of the mod to find the handful that declare any, and whether a class has any declared ids is worked out once per class rather than once per reference.

### Fixed

- A value that only begins with `true` or `false` is read as the value it is. `Name = truest` used to be read as the boolean `true` followed by a second value `st`, which invented a member the game never sees, and localized prose such as `falsely` broke the same way.
- Everything written after a `/* … */` comment on the same line is now reported at the column it really stands in. The comment's opening `/*` was not counted, so problems, highlighting and go-to-definition landed two columns early, and a comment running across lines pushed the next line one column late.
- A file written in the same instant the editor read the folder it sits in is no longer missed until something else changes there.
- A value is now suggested while its quotes are still open. `Layer = "roo` used to answer with the group's field names rather than the ship render layers, and the accepted suggestion now writes the missing closing quote.
- `Layer` written on an `IndicatorSprites` component is marked as having no effect, which is what the game does with it.
- Renaming a localization key now moves it everywhere at once, rewriting the declaration in every language file the mod ships along with every field that names it. Before, it rewrote the one language file it was started from.
- Running a mod in the game no longer warns about `CompatibleGameVersions` when the game would load the mod without complaint. The list is read from the parsed file and judged by the game's own rule, which also accepts the older versions the build still takes.
- Files in the game install are re-read when they change on disk, so a Cosmoteer update installed while the editor is open no longer answers from the data the session started with. The same applies to a workshop mod Steam updates while you work.
- Semantic highlighting in JetBrains IDEs is on by default and no longer flickers. The plugin paints the colors into the editor's own markup, so they follow the text through an edit.

## 0.7.0 Beta

### Fixed

- A base written in quotes is read as the base it names. `Part : "base_part"` is legal in the game, where the quotes only delimit the one path, but the editor answered it with a parse error, dropped the member from the outline and left its body as an unnamed block. It now parses exactly like the unquoted form, in groups and in lists, and after the `=` the game also accepts in front of the `:`.
- A math function given more arguments than it takes is now reported. Only too few were flagged before, on the belief that a nested call inflated the count, which it does not: `ceil((&A), (&B))` is now named as taking one argument where two are written, while `floor(sqrt(&A) * 2)` stays quiet.
- A setting the editor does not send along is read as its default instead of as off. Settings arrive as one object, and a key missing from it used to switch the feature off silently. In JetBrains that hid the unreceivable-buff check entirely, which had no checkbox there either. It now has one, and every diagnostics setting is checked to reach both editors.
- The problem limit can no longer be set to zero in VS Code, which silently hid every diagnostic in every file. It accepts 1 to 100000, the same range the JetBrains settings page has always enforced.
- The message about a missing Cosmoteer path now names the checks that stay off without it, rather than saying only that the path is required. A path that points at an empty folder now says so as well, instead of leaving those checks off with nothing said.
- The part grid editor and the shader preview open under a translated tab title.
- A quoted text holding its own quotes is read as one value again when it also holds a `?` or other punctuation. A localization line such as `Y_Wing = "<s12>Le "Y" signifie "Pourquoi ... ?" ..."` used to break apart into invented members and three errors. The value now ends where the game ends it.
- An id whose casing differs from the declaration is no longer reported as unknown. The game matches ids without regard to case, so `SW.armor_1x2_Wedge_L` finds the part declared as `SW.armor_1x2_wedge_L`. Go to definition follows the same rule.
- A `readme` or `changelog` file is no longer read as rules.
- Accepting a suggestion no longer duplicates what you already typed. A localization key and a cross-file id are single values that contain a `/` or a `.`, which the editor treats as a word boundary, so completing `"Parts/Cann` used to write `"Parts/Parts/CannonMed"` and completing `cosmoteer.can` used to write `cosmoteer.cosmoteer.cannon_med`. Each suggestion now says exactly which characters it replaces, and a reference path replaces only the segment under the cursor rather than the path in front of it.
- Typing an `ID` no longer suggests the ids that are already taken. A part's own `ID` is typed in the rules as a part reference, so the popup used to answer a declaration with every part id in the project and the game, which is exactly the set that cannot be used there. The same applies to the `OtherIDs` aliases. Fields that really do name another object, such as `EditorParentParts`, are unchanged.
- A folder holding more than five hundred `.rules` files no longer completes to an empty list. The suggestions were narrowed against the whole typed path while a reference offers one path segment at a time, so nothing matched and the list came back empty.
- An unfinished inheritance no longer blanks the rest of the file. A group written as `Part : <base.rules>/Part` keeps collecting bases until its `{` arrives, which is right, since the game reads a line break inside that list as nothing at all and the game's own `builtin_ships` names eight bases one per line. What went wrong is what happened when the brace never came: everything after it was swallowed as more bases, so the members below vanished from the outline, stopped being checked, and stopped offering completion. That is the state every group is in for as long as it takes to type its opening brace. The list now ends where the next member starts, the missing body is still reported, and the rest of the file is read normally.
- Find all references on an `ID` now finds the places that name it through its file. The game's own tech tree unlocks a part by pointing at the part file rather than by writing the part id, as in `PartsUnlocked = [&<./Data/ships/terran/cannon_med/cannon_med.rules>/Part/ID]`, and that line carries no id text at all, so the search walked straight past it: the medium cannon reported one usage where it has three, and neither the career tech nor the build battle tech that unlock it was among them. Files are now searched under the declaring file's name as well as under the id, so a file that names an id only through its file is found even when it never mentions the id anywhere.

### Added

- An id two files of the same mod both register is now reported on both of them, naming the other file. The game resolves such a clash by keeping one entry and dropping the rest, so half the content silently never appears in the game while both files look correct in the editor. Only a declaration the mod really wires in counts, through a manifest action or a game-root alias, so a base file that carries a leftover `ID` for the files inheriting it is left alone, and so is a mod that ships alternative manifests for different game versions. Parts, resources, shots, statuses, doodads, factions and the GUI id lists are covered. Built-in ships and techs are not, because the same id living in two different collections is normal there. Turn it off with `cosmoteerLSPRules.diagnostics.validateDuplicateIds`.
- The inheritance graph of a group is now browsable as a type hierarchy. Put the caret on a group that inherits, or that others inherit, and the editor's hierarchy view walks it: up to the bases it writes, including the ones a mod's `AddBase` appends, and down to every group in the project that names it as a base. Each request answers one level, so a base like `Part`, which 177 of the game's own files name, opens as a list you expand rather than as one enormous answer. A search that runs long answers with what it found instead of stalling. In VS Code it is "Show Type Hierarchy", in JetBrains it is the hierarchy window on Ctrl+H.
- Part grid values the part's own size puts out of the game's reach are now faded, with a fix that removes them. A door always sits between the part and a cell beside it, so a door location inside the part or off its edge can never match. A blocked travel cell and a per-cell wall map are only ever read for the cells the part occupies, so a key outside it does nothing. These are the kind of leftover a part accumulates after it is resized, and until now nothing said so. A `PhysicalRect` that leaves the part is reported as an error instead, because the game throws while reading such a part and drops the file. Only values written on a part that declares its own `ID` are judged, so a template its deriving files complete is left alone. Turn it off with `cosmoteerLSPRules.diagnostics.validatePartGeometry`.
- The `mod.rules` manifest is now checked, which it never was before. A missing or malformed `ID` or `Name` is reported, since the game refuses to load a mod without them and an ID needs a name on each side of its dot. A field name that is a near miss of a real one is offered the correction. A `StringsFolder`, `Logo` or ship library folder that is not on disk is flagged, read the way the game reads it, relative to the folder the manifest is in. Field names are matched ignoring case, exactly as the game binds them, so `ModifiesGamePlay` is not reported. A key the game does not know but that is nothing like a real field is left alone, because mods keep their own keys there for loaders that ship a `.dll`. Turn it off with `cosmoteerLSPRules.diagnostics.validateModManifest`.
- The reference checks now run inside a manifest as well. A quoted `&` reference and a reference written without its leading `&` were both silently skipped in `mod.rules` files. Action target paths stay exempt, since those are quoted game-root paths rather than references.
- The mod migration can be previewed before it runs. "Preview the migration" works the whole upgrade out and shows it as a side-by-side diff over every file it would rewrite, without changing anything, so a mod can be checked against a new game version before committing to it. A migration that covers more files than one view can hold says how many it is not showing rather than implying the view is everything. Available from the command palette in VS Code and from Tools in JetBrains.
- Display text written where a localization key belongs can now be moved into the mod's language files in one step. Put the caret on it and the lightbulb offers to extract it: you name the key, and the text is declared in every language file the mod ships while the field starts pointing at the key. The proposed name follows what the file already does, so a group whose `NameKey` reads `Parts/Foo` gets `Parts/FooDesc` for its description, and a name that is taken gets a number rather than silently pointing at somebody else's string. Each language file gets the text you wrote rather than an empty entry, so nothing the player sees changes until somebody translates it.
- A group missing a field the game requires now offers to write it in. The lightbulb adds the field at the end of the group with the indentation its other members use, one fix per missing field plus one that writes them all when several are short. Each field is scaffolded with a starting value to replace rather than an empty one, because the game refuses to load a file where a field with no value stands in front of a closing brace. Fields whose value has to name something that exists, such as a reference or a sprite, are reported without a fix rather than filled with a guess.
- A computed value written with a `%`, `d` or `r` suffix now says what it is instead of showing a bare number. `Rotation = -2.5d` reads `= -0.043633 rad (-2.5°)` and `Chance = 200%` reads `= 2 (200%)`, so the radians the game stores and the degrees you wrote are both in view. Only plain arithmetic is labelled, since a function call like `sin(…)` or a power turns the result into something else.
- A value in an angle or a duration field is now labelled from the field itself, even when it is written without a suffix or reached through a reference. Angles store radians in the game, so they read as radians with the degrees beside them, and a modifiable time reads as seconds. A plain number in an angle field therefore shows the very large angle the game will really use, which is almost always a missing `d`.
- Groups and lists fold. Every `{ … }` and `[ … ]` body collapses into its opening line with the closing brace left in view, so a part file can be read as its list of components rather than as a thousand lines. A comment covering more than one line folds as a comment, which covers both a `/* … */` block and a run of `//` banner lines, so "fold all block comments" reaches them. A `//` written inside a string or inside another comment is not mistaken for one.
- Expand selection follows the file instead of the words in it. From the caret it grows to the value, then to the field, then to the group holding that field, and on out to the whole file, with a group taking its closing brace along.
- A group whose fields several other files of the mod write word for word is now marked, with a fix that creates the shared base file for you. The fix writes a new `base_*.rules` next to those files holding the repeated fields, rewrites every one of them to inherit it, and deletes their own copies, which is how the game's own data and the larger mods are built. Both shapes are found: files that already share a base and still repeat fields it does not carry, and copied files that share no base at all. Turn it off with `cosmoteerLSPRules.diagnostics.validateDuplicateFields`.
- `Cosmoteer: Extract Shared Base Files` (command palette in VS Code, Tools menu in JetBrains) searches the whole mod instead of one file and lists every extraction worth making, largest first, so a mod can be factored in one pass.
- A field only moves when it means exactly the same thing from the new file. Every path a field carries is read as the game reads it, against the folder of the file it is written in, so three parts that each point at their own `icon.png` are seen as three different values and stay where they are, while three that really name one file move together and the new file gets the path re-expressed for its own folder. A value that differs anywhere, a list, a `Type`, an id or a name key, a field a reference in its own file reads, a field a comment explains, and a computed value reaching outside itself are all left alone. Fields are grouped by the exact set of files that carry them, so no file ever gains a field it did not already have, and the base a file already inherits is carried over to the new one so nothing is lost from its chain.
- The game's own `Data` folder and installed workshop mods are never rewritten, and neither are backups and other files the mod does not load. `cosmoteerLSPRules.allowEditingVanillaFiles` lifts the first of those for somebody working on the game data itself: with it on, the `Data` tree is treated as a project of its own, which it cannot be otherwise because it carries no mod manifest, so its own duplication is hinted at and can be extracted. Installed workshop mods belong to somebody else and stay off limits either way.
- When nothing else in the mod is changed by it, the fix adds to the base file those files already inherit instead of writing a new one in front of it, so a mod that is already factored gets tidier rather than deeper. Offered only when the base is a file of the mod itself, when it does not already declare the fields, and when every other container inheriting it writes those fields itself and so keeps its own values. A base belonging to the game is never touched.
- The whole rewrite is shown before any of it happens, in the editor's own side-by-side diff over every file it changes, with the rules syntax highlighted rather than as a patch to read. Both the palette command and the fix in the lightbulb open it.
- Applying an extraction no longer opens the files it rewrites. Only a file you already have open goes through the editor, so its own copy stays in step and the change lands in the undo history; every other file is written straight to disk, the way the new base file always was. A rewrite across hundreds of files used to leave every one of them open and unsaved, which took longer than the rewrite itself. Files that did go through the editor are saved afterwards, and one that could not be written keeps its tab and its changes rather than losing them quietly. Progress is shown while it runs.
- A part can now be registered in a ship class from the lightbulb. Put the caret in the part's `Part` group and the editor lists the ship classes the game loads, the game's own and the ones mods add alike, then writes the registration for you. A ship the mod itself owns gets the part appended to its `Parts` list. A ship of the game install is patched from the mod's `mod.rules` instead, with the `AddMany` action the game's own example mod uses, so nothing in the install is touched. A ship that only inherits its `Parts` list is left alone rather than guessed at, a part already listed is reported instead of added twice, and a mod shipping several manifests is asked rather than picked for.
- A part now says what it still needs before the game can build it. Put the caret in a part and the report says whether a ship pulls the file in at all, whether the build palette has anywhere to show it, which techs and modes offer it, and whether its name and description keys exist in each language the mod ships. A part that loads but is wired into nothing looks perfectly correct in the editor and only turns up missing after a game restart. Rows that cannot be judged from what is indexed say so instead of claiming something is broken. Available from the lens above the part and the command palette in VS Code, and from Tools or the editor menu in JetBrains.
- The whole schema is now searchable by name or by wording. `Cosmoteer: Search Schema and Field Docs` (command palette in VS Code, Tools menu and the editor context menu in JetBrains) ranks every type, field, enum value and `Type=` subtype against what you type, and searches the field documentation as well, so a half-remembered phrase such as "how often" finds the interval fields even though none of them is spelled that way. A subtype is found under the name you write it with, so `beam` finds `Type = Beam` rather than the class name behind it, and an abbreviation of a field's capitals works too, so `mhf` finds `MaxHealthFraction`. Picking a hit opens its documentation as a page: the value type, whether it is required, its default, the legal values, and a worked example. Fields the game no longer reads sort below live ones and say so. When the cursor is in a group whose type is known, the search opens on that group's own fields and offers to write any of them at the cursor, complete with a starting value, refusing anything the game would not read there.
- A hover over a computed value now lists the references it substituted, the number each one stood for, and the file and line that number was read from. That substitution is the step the game's own evaluator performs before it does any arithmetic, and it was the one part of the result the file did not already show, so checking where a number came from meant following every reference by hand. A reference whose target is itself computed nests one level under it, a reference an expression uses twice is listed once, and a chain that runs deeper than the trace shows says how many it left out. Turn it off with `cosmoteerLSPRules.hover.showSubstitutions`.
- A field written with exactly the value its group already inherits is now faded, with a fix that removes it. The inverse of the duplicate-field hint: that one finds a value repeated across files, this one finds a value the base already supplies. The whole inheritance chain is followed, including into the game's own `Data`, so a mod that copied a vanilla base value line for line sees it. A path is compared as the file it names rather than as the text it is spelled with, so `../sprites/hull.png` and `sprites/hull.png` count as the same value when they are the same file and never when they are not. Lists, values reaching outside themselves, and anything the chain could not be read for are left alone. Turn it off with `cosmoteerLSPRules.diagnostics.validateRedundantOverrides`.
- A hover over a modifiable value now lists what its modifiers do to the number. Each row says what drives the modifier, the mode it combines with, whatever it writes, and the clamp it puts on the result, and a modifier driven by a buff also names the parts that supply it, which nothing in the editor could answer before. Inherited modifiers are listed too, in the order they really run, since a `Modifiers` list that inherits runs the base's entries first. The block closes with the range the written clamps prove the final value stays inside, and says so plainly when nothing written bounds it. A value the game only knows at runtime is never given a made-up number. A group that writes both a `Modifiers` list and a `BuffType` shortcut is told that the shortcut is ignored, which is the rule the game reads it by and is invisible in the file. Turn it off with `cosmoteerLSPRules.hover.showModifiers`.
- An id that only resolves because another mod is installed on this machine is now reported. The editor consults installed mods before calling an id unknown, so a mod that needs another one looks correct on its author's machine and names nothing for everybody else. One finding per file and per mod, with a fix that writes the mod into the manifest as a dependency, and the message says what it cannot see: an id both mods declare resolves inside the project and never reaches that consult. Turn it off with `cosmoteerLSPRules.diagnostics.validateUndeclaredDependencies`.
- The mod can be started from the editor. `Cosmoteer: Run this Mod in Cosmoteer` links the open mod into the folder the game loads mods from, switches it on in the game's own settings and starts the game with developer mode on. The settings file belongs to the game and carries every setting the user has, so it is edited by splicing the one entry and checked to have changed nothing else, with a backup written beside it. Everything that cannot be established stops the command and says why, rather than guessing: the game running, since it rewrites its settings when it exits, a name in the mods folder that is already taken, a second enabled copy of the same mod, which the game files under one id and version and dies on the loading screen over, and a mod whose `CompatibleGameVersions` the game would turn straight back off. Available from the command palette in VS Code and from Tools in JetBrains.
- What the game refused to load can be read back into the editor. `Cosmoteer: Import Problems from the Game Log` reads the newest log that mentions this mod and shows what the game threw on the lines it happened on: a file it could not parse, a reference that pointed at nothing, a type name it does not know, and the shader compiler's own warnings. This is the half of the truth the editor cannot see, since the game reads the files after every mod's actions have been applied. Each finding says which run it came from and is kept in its own list, and a finding that no longer fits the file it names is counted instead of being moved to a line that happens to exist.
- What the game actually loads for a group can now be read in one view. `Cosmoteer: Show What The Game Loads Here` folds the group's whole inheritance chain into a single table: every member the game ends up with, the value it holds, and the file and line it comes from, with an override saying which declaration it hides. Fields of the class that nobody writes are listed separately with the value the game falls back to, and a default is only shown where the schema records where that default comes from. A base the editor could not follow is named as such and the report says it is incomplete, rather than passing off half a chain as the whole answer. Available from the command palette in VS Code and from Tools in JetBrains.
- An `AddBase` action that names an `Index` now says that the editor does not follow it. The game inserts the base at that position and moves every base behind it one slot on, which the editor cannot reconstruct, so a `^/N` reference into that target may be reported as unknown even though the game resolves it.
- A buff modifier, buff clamp or buff toggle naming a buff its own part never receives is now reported. The game hands a part a buff only while that part is registered as a receiver of it, which happens once per entry of its `ReceivableBuffs` and never otherwise, so such a modifier can never move the value it drives and such a toggle never moves off its starting state. Supplying the buff from the same part does not help either. The receivable set is folded through the whole inheritance chain, so a part picking a buff up from a shared base is not flagged, and nothing at all is judged when a hop of that chain cannot be read. Turn it off with `cosmoteerLSPRules.diagnostics.validateUnreceivableBuffs`.

## 0.6.1 Beta

### Added

- Seven shapes the game refuses to load are now reported instead of parsing as if they were fine: free text where a member name belongs, a number naming a member, a `{` or `[` block with no name in front of it outside a list, an inheritance with no body, a `/*` that no `*/` ever ends, a second `*/` and a second reference hung on a field by a `,`. Each of these makes the game drop the whole file at load time, so a mod could be shipped broken while the editor showed nothing.
- A block comment the game does not close is now a warning, with a fix that makes it close. The game closes a block comment only when the run of `*` before the closing `/` is odd, so a banner like `/****** Section ******/` silently swallows everything up to the next `*/` when the mod loads. A file full of such banners can lose every component it defines while still looking correct in the editor. Turn it off with `cosmoteerLSPRules.diagnostics.validateUnclosedComments`.
- A member written on a line whose value already runs to the line end is now a warning saying the value before it swallows it. The game accepts that shape and folds the member into the value, so it loses the member rather than failing to load. A member joined on with a `\` line continuation is left alone, since that is written on purpose.

### Fixed

- Computed values inside a list are read as one element each, the way the game reads them. `[255*.45, 255*.45, 255*.45]` was seen as nine elements instead of three, which threw off every position in the list: the index a `…/1` reference points at, the endpoint count of a range, positional fields, and the outline. Lists of computed values also get their entries back in the outline.
- A list element that starts with a minus and continues with more arithmetic is one element again. `Location = [-0.14+0.03, -0.38-0.015]` was read as three entries instead of two, which moved every position after it.
- A stray `)` in an unquoted value stays part of that value, the way the game reads it, instead of becoming a member of its own. A full-width `（` is an ordinary value character, so a name like `金小惑星（S)` kept only half its text.
- A quoted value containing an unescaped `"` stays one value. `Description = "… the "C" symbol …"` used to end the text at the inner quote and read the rest as new fields, which invented members the game never sees and, in localization files, keys that do not exist. Punctuation inside such a value is kept as well, so a `Mod - Expansion` dash between two quoted stretches no longer breaks the text apart.
- Opening a file the whole-mod pass already reported no longer lists its problems twice for a moment. In VS Code the Problems panel now holds one entry per problem no matter which pass produced it.
- A value written on the line below its `=` now belongs to the field above it, the way the game reads it. `DamageResistances =` with its `{ … }` block underneath, `RandomSounds =` above its list, and a field whose reference sits on the next line all used to parse as an empty field followed by a nameless block, which cost everything inside it completion, hover and validation. Two cases stay empty on purpose, an `=` directly above a closing brace and an `=` above the start of another field. The game answers both with a parse error.

### Changed

- The dead-field hint now also reads a field written as a bare list, the shape the game's own files use for effect collections. A `MediaEffects [ … ]` or `HitEffects [ … ]` block that ended up one level too high, on the component instead of on its hit or death slot, is faded out with a remove quick fix instead of loading silently and doing nothing. A bare group keeps its exemption, since an unknown group name can still be an id other files refer to.

## 0.6.0 Beta

### Added

- Code mods are understood. A mod that ships a `.dll` declaring its own serializable types has those types, fields, enums and discriminators merged into the schema, so a modded component completes, hovers and validates like a built-in one. Assemblies in the open workspace, in your own `Mods` folder and in installed workshop mods all count, with no setup and no .NET install needed.
- The code mod schema follows the mods on disk. Installing, updating or rebuilding a code mod while the editor is open re-reads it by itself, and `Cosmoteer: Rebuild Schema from Code Mod Assemblies` (command palette in VS Code, Tools menu in JetBrains) forces a rebuild.
- Code mod support can be turned off. `cosmoteerLSPRules.codeMods.enabled` (Settings | Tools | Cosmoteer Rules | Code mods in JetBrains) stops assemblies being read at all, and `cosmoteerLSPRules.codeMods.autoRefresh` keeps the reading but stops the watching. Both take effect without a restart.
- A code mod's own field documentation shows on hover. Build the mod with `<GenerateDocumentationFile>true</GenerateDocumentationFile>` and the `///` summaries on your `[Serialize]` members appear in hover and completion, rendered like the game's own field docs.
- The `Open in decompiler` hover link opens a code mod's class from that mod's own assembly.
- Hover on a code mod's own class links the mod's Steam Workshop page instead of the vanilla modding wiki. A game class written inside a modded group keeps its wiki link, and a mod you develop locally gets no link.
- Whole-mod validation is on by default, scoped to what the game actually loads. The Problems panel describes the mod instead of the open tabs, covering the closure of the `mod.rules` actions plus the strings folder. Backups and templates stay out, a workspace with no manifest is covered in full, and results are cached on disk per file. `cosmoteerLSPRules.diagnostics.validateWholeWorkspace` turns it off, and `workspaceValidationScope` switches back to every file.
- The first time whole-mod validation does noticeable work, a one-time notification explains where the extra Problems entries came from and offers to go back to open files only.
- Field documentation now covers every field in the schema. Hover and completion tell you units, ranges, and the fields a value interacts with.
- A `SCREAMING_CASE` constant that nothing reads now fades out, with a remove quick fix. A whole chain of constants that only feed each other and never reach a field fades too, so a computation the game loads and drops is visible at a glance. A constant is only judged when no other file in the project reads its name. Turn it off with `cosmoteerLSPRules.diagnostics.validateUnusedConstants`.
- Twelve more fields the game accepts and then ignores carry the dead-field hint, among them `Z` on part and tile quad effects, `IsActivated` on an AI `ExitSector` strategy module, `DescriptionKey` on a Build and Battle tech, and the four texture-loading keys written on a sprite (`SampleMode`, `MipLevels`, `FixTransparentColors`, `PreMultiplyByAlpha`).
- A file that is one object, such as a standalone media effect or a part override fragment, gets the dead-field hint on its top-level fields too.
- The three music track collections the game crashes without now count as required: an FSM track's `IntroTracks`, a Sequence track's `Tracks`, and a Layers track's `Layers`.
- Writing `Flammable` on a part hints that the game removed the field and points at the replacement, the `non_flammable` part category. `Flammable = false` gets a quick fix that appends `non_flammable` to the part's own `TypeCategories` list, so the fireproofing survives the migration.
- One-command mod migration: `Cosmoteer: Migrate Mod to Current Game Version` (command palette in VS Code, Tools menu in JetBrains) upgrades every rules file of the workspace in one undoable edit and reports what it did, grouped by game version. Findings that need author judgment are listed instead of edited, and an optional second mode also strips fields the game never reads.
- A version-split manifest (`mod_*.rules`) without `CompatibleGameVersions` warns that the game never selects it when the mod has other manifest files, with a quick fix that inserts the installed game's version. A mod whose only manifest is such a file stays silent.
- The deprecation registry now spans the whole recorded changelog history, each entry carrying its game version. New hints cover fields deleted in 0.24.1 and 0.26.1 (`PenetrationRectType`, `ValueOutputSmoothing`, the two `SuppressWholeShipTargetOverlays*` weapon fields), pre-0.23.0 spellings the game still accepts (`CreatePartWhenDestroyed`, now `UnderlyingPart`, and the `SourceShip*` family, now `FriendlyShip*`), superseded fields with a mechanical rewrite (`ExplosiveDamageResistance = X` becomes `DamageResistances = { explosive = X }`), and the manifest's `ModifiesMultiplayer` flag, now `ModifiesGameplay`.

## 0.5.0 Beta

### Added

- Fields the game ignores now fade out instead of carrying an underline. The whole assignment greys, value included, matching what the remove quick fix deletes.
- A field written at the game's own default now fades the same way, with a remove quick fix. Only fields inside groups that do not inherit are faded, since an explicitly written default can deliberately override a base's value. Turn it off with `cosmoteerLSPRules.diagnostics.validateDefaultValues`.
- Field-name completion now works while typing. A partially typed name (`Ig` inside a sound effect) used to return nothing on every keystroke, so the suggestion popup only ever appeared on Ctrl+Space at an empty line. The typed prefix now gets the same field suggestions and the fully typed name no longer vanishes from the popup at its last character.
- Groups inheriting a whole file (`: /BASE_SHAKE`, whose macro aliases a rootless fragment carrying `Type = ScreenShake` at the file's top level) now know their class, so completion and hover work inside them like in any typed group.
- Field hover now follows cross-file inheritance: hovering `Volume` or `RampUpTime` inside a `: /BASE_SOUNDS/AudioExterior { … }` group shows the field's schema signature, where before only same-file bases resolved.
- Files that enter the game only through mod.rules actions now get full intelligence from the action's target: an `AddMany` or `Add` fragment types as the target list's element, an `AddBase` fragment as the target's own class, a whole-file `Overrides` fragment as the target file's class, and inline action values (`ToAdd { … }`) complete, hover and validate inside the manifest itself. Action entries also learned the game's optional `Index` field, and `<./…>` targets outside `Data` now resolve against the install root like the game does.
- Hover and completion on a group-typed field now show a generated `{ … }` example next to the type name: the `Type =` discriminator for a polymorphic slot, the required fields with placeholder values, and a count of the remaining optional fields. A `Modifiable` field shows both its scalar and group forms.
- Lists of ids and enum values show an inline example too: a `PartCategory[]` field renders `TypeCategories = [ftl, ...]` with a comment naming the entries, and a `list<enum>` field lists the legal members in its signature (capped with a total for very large enums).
- Asset fields show their written form: an `asset (shader)` field renders `Shader = "effect.shader"` with a note that the path resolves relative to the declaring file, with matching sample extensions for image, sound and font assets.
- Positional-form types show their inline list the way the game's files write them: a `Color` field renders `VertexColor = [255, 255, 255, 255]  // R, G, B, A` with the named-color and `{ Rf Gf Bf Af }` group alternatives, and a `Vector2` renders `= [0, 0]` with its `{ X, Y }` alternative, both as the field's own example and as placeholders inside bigger examples.
- Color swatches and the color picker now also appear on the positional list form (`VertexColor = [255, 255, 255, 217]`), the form the game itself saves. Detection is schema-typed, so a four-number rect never gets a swatch.
- A group whose `Type=` uses a pre-rename name (`Type = AmmoDrain`, now `ResourceDrain`) no longer goes dark: hover, completion and validation inside the group work through the current class, while the rename hint and its quick fix stay on the `Type =` line.
- Shared munition fragments inherited through a mod's convenience globals (`BeamEmitter : &/SW_SHOTS/…/Beam_name`) now root to the inheriting component's class, so hover, completion and validation work inside them. Previously such a group was dark or mis-typed by its legacy `Type =` line.
- A `Range` field written in its group forms now resolves: `Speed { BaseValue = … }` reads as the element's group form, and the `{ Min = …, Max = … }` and `{ Value = … }` keys type as the range's element, so a background's `TwinkleAddColor` colors get hover, validation and swatches.
- Fragments inherited through a same-file alias (`BASE = &<shots.rules>/Shot` then `Bullet : &BASE`) now root to the deriver's class, the dominant macro idiom in shot mods.
- Font definitions are a modeled group now: `DefaultFont { File Passes [ { Effects [ … ] } ] }` completes and validates, including the font-effect `Type = Blur/Color/OuterStroke` registry with each effect's fields.
- Cursor groups are modeled: `{ File, HotSpot, Scale }` or `{ OSCursor = Arrow }` complete and validate with the full OS-cursor vocabulary, instead of being mistaken for textures.
- Sound groups accept their custom-read keys: `Sound = "x.wav"`, `RandomSounds` and `Db` now complete and validate beside `Sounds`/`Volume`/`Speed`.
- A part's and a bullet's `Components` map is typed now, so every component knows its registry from the slot alone. A partial override fragment whose only component carries no `Type=` still gets completion, hover and `Type=` validation.
- Shader values written in group form (`Shader { File = "…" }`) resolve to the shader group class with `File`/`VertexEntryPoint`/`PixelEntryPoint` completion, like the texture group form.
- A base that is both a typed slot and an inheritance base (vanilla's `FollowCommand`) now resolves to the slot's class when it fits best, instead of a shallow common ancestor of its derivers.
- Hover and validation now follow same-file inheritance: a component deriving a sibling template (`BulletEmitter : ~/EMITTER` or `X : SiblingName`) knows its class everywhere, not only in completion.
- Classes that embed a group member with an empty alias (network components' filter, widget sprites, name-generator entries, 21 engine classes in all) now inline that member's fields, so `Categories` on a network component or `File` on a widget icon completes and validates.
- Maps written in their entry-list form now type their entries: `Upgrades [ { Old = … New = … } ]` resolves `Old` and `New` (or the engine's default `Key`/`Value` spellings) to the map's key and value types.
- The codex tip and lore container files root as the codex class, so the pages they inline get full completion, hover and validation.
- Fixed a deep include (`Delay = &<base_ship.rules>/FtlEffects/TotalDuration`) mis-typing the whole `FtlEffects` group of the included file as a time value.
- Shader-constant validation accepts a constant declared by a sibling variant of the material's shader family (`X.shader` beside `X_diffuse.shader`), fixing false warnings on vanilla's construction materials.
- Types nested under generic classes resolve concretely: a background or planet texture generator's gradient `Colors [ { Color … Position … } ]` and `Interpolate` complete and validate (with color swatches on the stops) instead of being opaque.
- The game root `cosmoteer.rules` and the loading screen file root to their classes, so their top-level groups (`Game`, `Simulation`, `Roles`, the loading `Background`) get completion, hover and validation.
- Wrapper classes that dispatch their value through an embedded polymorphic member resolve to whichever side fits the written fields: a stat widget's `Type = StatBar` group gets `StatBarRules`' fields, a designer brush keeps its wrapper's `NameKey`/`Icon`, and a name-generator entry dispatches its `Type = Markov`.
- Fields the game declares but provably never reads (`FireDamageFactor`, `PathfindRadius`, `SupplierSearchInterval` and 27 more) now get the dead-field hint with a remove quick fix. The set is extracted straight from the game's code by the schema generator, so it follows game updates instead of a hand-kept list.
- A group whose unread fields outnumber its real ones now still gets the ignored-field hints when its slot and its `Type =` agree on the class: a beam media effect carrying legacy fields like `ExtraEndLength` and `ThicknessOverIntensity` reports every one of them instead of staying silent.
- Macro-alias container files (`COMMON_EFFECTS = &<common_effects.rules>`, `PRIORITIES = &<priorities.rules>`) now root their members from the slots that read them: a `&/COMMON_EFFECTS/PowerOn` usage in a media-effects field types the container's `PowerOn` list, so hover, completion and validation work inside the container itself.
- A mod's own convenience containers get the same treatment: the manifest actions that add a named member to `cosmoteer.rules` and merge container files into it (`Name = SW_SHOTS`, `OverrideIn = <cosmoteer.rules>/SW_SHOTS`) declare the macro, and every `Bullet = &/SW_SHOTS/redlasershot` style usage types that member of the mod's container file.
- Deep container paths type their leaf now: a `&/SW_PARTICLES/Shot/Laser/Hit/Med/Blue` usage in a media-effects slot types the nested `Blue` prefab where it lives, so its entries get completion, hover and validation. The folder-like groups along the path stay untyped, since the game gives them no class.
- Overclock shot fragments root fully now: a bullet file whose macro anchors outnumber its real fields still roots (the flak field), a member-qualified macro base (`BEAM = &<overclock.rules>/Beam` inherited via `~/OVERCLOCK/BEAM`) roots the named group from its deriver, and a `~/NAME` base naming a top-level macro that points at a component resolves through it (the chaingun beam).
- A component base file whose deriver's `Type` comes through the inheritance itself now roots by dispatching its own top-level `Type =` in the deriver's slot registry: parts deriving `BlueprintWalls : <blueprint_walls.rules>` root the walls file as its blueprint-sprite class.
- Field documentation for the most-modded gameplay and GUI classes, written from the game's own code: parts, ships, crew, weapons, beams, bullets, resources, the data root, and the widget, game, build, resource, sim, crew, menu, missions and galaxy-map GUI rules.
- A reference to a group with a `BaseValue` member now shows that value as an inlay hint: `Arc = &~/Part/Components/ArcShield/Arc` renders `/BaseValue = 160d` after the reference. Toggleable via the new `inlayHints.showBaseValue` setting, on by default.
- The `Modifiers` entries of a `BaseValue` group are now fully understood: `Type =` completes with the twelve modifier kinds the game knows, each entry's fields complete, hover and validate, and a typo gets the usual did-you-mean fix.
- Per-direction crew speed groups (`CrewSpeedFactor { Left Right Up Down }`) now complete and validate, alongside the bare single-factor form.
- `effect_buckets.rules` completes its five bucket-list fields, and a sysgen `ConvertTypeStage`'s `Conversions` entries complete `From`/`To` with part-id navigation.
- Types the game reads only through a hand-written deserializer, such as the `Dashes` entries of a GUI circle renderer, now complete and validate too.
- Hover on a dual-form field now says so: a `Modifiable` field reads `number | ModifiableValue group` instead of just `number`.
- Interactive part grid editor. An "Edit part grid" CodeLens on every `Part` opens a visual editor that shows the part's sprites split into the in-game cell grid.
- Clicking the grid authors the per-cell fields instead of hand-typing coordinates: allowed door locations, blocked travel cells, walls per cell edge, crew destinations, virtual internal cells, `PhysicalRect`/`SaveRect` and `Size`.
- Every click writes the change to the `.rules` file immediately and undoes with the normal editor undo. Values inherited from a base part render as ghosts until the first edit overrides them.
- The editor view can be rotated and flipped to preview other orientations, and the rotation fields (`IsRotateable`, `IsFlippable`, flip mappings) are editable from the sidebar.
- The editor also covers the component geometry: `Location` and `Rotation` gizmos, collider vertices, network ports, resource grid rects, prohibit rects, buff areas, tile score lines, storage points, airlock and button positions, railgun segments and the `AllowedContiguity` flags.
- Edge-distance regions like the heat exchanger's heat absorption area draw as a halo around the part, and dragging the boundary sets how far the region reaches.
- The part grid editor is also available in the JetBrains plugin as a tool window, with a gutter marker on `Part` lines.
- References into other workshop mods now recommend the `<./Data/../../../workshop/…>` game-root form, with a quick fix that rewrites the path.
- A `mod.rules` manifest can build its `Actions` list from other files' action lists (`Actions: &<launcher.rules>/Actions`). Those included files are now validated like the manifest itself.
- A file pulled into a manifest's `Actions` by reference now counts as reachable content, so it and the parts its actions add are no longer reported as unreachable.
- `^/N` references into a base that a mod's `AddBase` action appends now resolve, so go-to-definition, hover, completion and validation give one consistent answer.
- Reference-path completion now completes the segment at the cursor, so editing a middle segment of a long path offers that segment's members.
- Reference-path completion now matches member names case-insensitively, like the game.
- References to a member a mod's action merges into a game node (a nested `Overrides`, or an `Add` with a `Name`) now resolve in go-to-definition, completion and validation.
- The virtual-inheritance `:` path segment now resolves to the derived versions it selects: go-to-definition on `&Base/:/Member` jumps to every inheriting group's value, and completion after `:/` offers the members the deriving overrides supply.
- The shader preview now runs the real per-vertex math of ship part, roof, wall, crew and indicator shaders, including the atlas sprite animation, instead of a generic stand-in quad.
- Shaders that sample the engine's screen targets (`_diffuseTarget`, `_normalsTarget`, `_stencilTarget`, `_capturedBackBuffer`) render against plausible stand-ins instead of going black or blank.
- Crew shader previews render with shirt, skin and hair colours, and the include-library base shaders (`base.shader`, `base_particle.shader`, …) preview their default pipeline instead of failing.
- The preview renders on WebGL2 when available: real explicit-LOD sampling and texture-size queries, Min/Max blend modes, and repeat wrapping and mipmaps for non-power-of-two textures.
- More engine-fed constants start at their in-game values in the preview controls (`_shipBounds`, roof opacity and colours, specular shape, interaction clocks).
- Engine clocks now animate in the preview the way the game drives them (blueprint flicker, planet rotation, GUI highlight sweeps, the crew animation clock), each with an "auto" toggle.
- Preprocessor completion in `.shader` files: directive keywords after `#`, macro names in `#ifdef`/`#if defined(…)`, guard names after `#define`, and paths inside `#include "…"`.
- Hover on preprocessor macros: engine feature-level gates are explained, defined macros show their replacement, and guards tested by an included base shader explain the define-before-include pattern.
- A numeric `MipLevels = N` on a texture now caps the preview's sampled mip chain at N levels, like the engine.
- Preview sliders fit their range, step and precision to the written value, so a tiny constant like `_midTexScale = 0.0005` no longer shows as `0.00` or snaps to a coarse grid.
- Full mXparser operator support in `.rules` math: modulo `#`, tetration `^^`, the boolean families (`&`, `&&`, `~&`, `|`, `||`, `~|`, `(+)`, `-->`, `<--`, `<->`, `-/>`, `</-`), the binary relations and the bitwise operators. Expressions using them parse, validate and show computed-value inlay hints with the game's exact evaluation order.
- Computed-value inlay hints also cover the `d`/`r` number suffixes: `90d` converts degrees to radians like the game, and results snap to the game's almost-integer rounding (`0.1 * 30` shows `= 3`).
- Part ids are now first-class references: `EditorParentParts` (both the flat and the `[part, order]` spelling) and part-keyed maps like `PartIDTileCosts` complete, with go-to-definition, hover, find-references and rename included.
- Component name completion inside `Components` blocks: ids the part references but never declares are offered as new component names, scaffolded with a `Type =` block. Works in mode fragments too.
- Component ids written in route tuples (`Routes [ [from, to, cost] ]`) now complete and navigate, and an endpoint that names no component gets the missing-component warning with a did-you-mean fix.
- Reference-keyed maps written in the `[{ Key, Value }]` entry form now complete and navigate their `Key` values (a ship's `RenderLayers`, resistances).
- Spawner tags in sector-generation files (`Tags`, `RootLocationTag`, `MinDistanceFromTags`) now complete, navigate to the declaring entry and warn when nothing declares them.
- Part ids that resolve nowhere now warn too. Parts declared by installed workshop mods and `OtherIDs` aliases count, and label fields like `SelectionTypeID` are never checked.
- Damage-type keys (`DamageResistances { fire = … }`) now complete with every damage type the project's hit effects deal plus the engine's built-in ones, and navigate to the declaring `DamageType = …`.
- A resistance key naming a damage type nothing deals now gets a warning with a did-you-mean fix, since such an entry silently never applies in game.
- Scalar trigger and toggle references (`FireTrigger = Turret`, `AutoOffTrigger = …`) now complete with the part's component ids, jump to the component and warn when the component is missing.
- The group spelling's inner `TriggerID`/`ToggleID` completes with the engine's registered trigger and toggle provider names (`HitIntervalElapsed`, `IsRunning`, …).
- Mods that write rules content in `.txt` files are now fully indexed: declarations in `.txt` complete, validate and navigate like `.rules` files, and `<file.txt>` references resolve.
- Sparse override-patch files (a `Part { }` a manifest action merges into a vanilla part) now resolve their component references against the merged result, removing false missing-component warnings.
- Go-to-definition on component ids now works part-wide: a component declared in an inherited base part, an included components block or an override target resolves across files.
- The engine's hardcoded ids (runtime spawner tags, crew-job component ids like `ConstructionTracker`, the built-in damage types) are known, so they never flag as unresolved.
- An unknown id the base game's own files also reference stays quiet, so a new game version's leftovers never produce false warnings while a modder's typo still flags.
- Cross-file id validation now covers every id class: buffs, resources, statuses, editor groups, doodads, factions, career techs, nebula types and part features validate alongside the existing kinds. Ids declared by dependency mods count everywhere.
- Reference lists nested inside tuple slots (the career map picker's faction candidates) resolve, complete and navigate too.
- Resource ids now complete inside a part's cost tuples (`Resources [ [bullet, 20] ]`), with go-to-definition, hover, find-references and rename.
- Component id completion is now part-wide: `OperationalToggle = ` and `ComponentID = ` offer every component the part declares, including ones from inherited base parts and include-merged `Components` blocks.
- Fields the game ignores now get an editor hint with a remove quick fix, such as a leftover `Filename` on a `ValueCurve` that the game silently drops. Toggleable via `diagnostics.validateIgnoredFields`.

### Changed

- Reopening a project is about 30% faster to become fully usable. The mod-action indexes used to read and parse the whole mod folder once each. They now share one pass over it.
- Whole-workspace validation is several times faster on mods that reference ids from other installed mods, and the repeated "Indexing mentions" popups during validation are gone.
- Id existence checks for dotted ids (`cosmoteer.rock_1x1`, faction-prefixed part ids) no longer read every file in the project.
- Whole-workspace validation is about a quarter faster. Working out which class a group is no longer rebuilds the group's member list once for every field in it.

### Fixed

- A `.txt` file no rules file references is no longer parsed as rules, so the game's own `credits.txt`, the roof-decal whitelists, readmes and stale backups stop filling the Problems panel with parse errors. Mods do keep real rules in `.txt` files, so any `.txt` something pulls in through an include, an inheritance base or a mod action still validates as before.
- An id a mod creates from its manifest is no longer reported as unknown. Such an id is written in no `.rules` file of the mod, so every use of it was flagged. The action's target now says the name is a declaration, in every shape a manifest uses: an `Add` that names the new member, an override that creates one with `CreateIfNotExisting`, and a whole-file or single-member override that merges the mod's own copy of a collection (its buffs, its editor groups) over the game's. Those ids now also autocomplete.
- A components fragment that another part pulls in (`Components : <wire_stuff.rules>/Part/Components`) now resolves its component ids against that part. The fragment brings the wiring and the part brings the components it wires, so judging the fragment on its own flagged every id the part supplies.
- Built-in ship ids are now checked. A ship declares no `ID`: the game composes it from the ship's filename and the declaring file's `IDPrefix`, so nothing was ever harvested and every `ShipID` went unvalidated. A trade ship that names a ship the builtins file does not declare under that id is now flagged with a did-you-mean fix, which catches the crash a mod hits when its civilian builtins file carries an `IDPrefix` its `ShipID`s omit.
- A list inheriting a cross-file list (`Ships : <faction_ships.rules>/Ships`) now roots that base file, so a mod that fans its ships out over per-category files gets completion, hover and validation in all of them instead of leaving them silently unvalidated.
- Effect-bucket names are now checked. A bucket exists only by being named in `effect_buckets.rules` (`LowerBuckets [ BulletLower1, … ]`), a shape nothing harvested, so every `Bucket`/`RenderBucket` reference in the game went unvalidated. A bucket the file does not name is now flagged (a bare `RenderBucket = Upper` where only `Upper1`…`Upper5` exist).
- Files the game root pulls in through a list of file aliases (`Ships [ &<ships/terran/terran.rules>/Terran ]`) now root. The forward alias walk only followed `Field = &<file>` assignments, so ships, sectors, background styles, doors and mission categories were unrooted and their ids unchecked. A mod referencing a ship or sector that does not exist got no warning.
- Bullet target categories and blueprint network signals are now checked. The category a bullet writes (`TargetCategory = laser`) is what brings it into existence, so the lists that reference it (`OnlyBulletCategories`, `AccelerateTowardsBulletCategories`, `ValidSignals`) are now validated against the categories the project actually declares. This catches a bullet id passed where a category is expected, which silently does nothing in game.
- Planet styles and part-network route lines are now checked: their ids are the keys of a collection inside a whole-file-aliased fragment (`Styles { alien = … }`), which the id harvest could not see.
- Bullet component references are now checked against the bullet that owns them, the same part-local check a part's components get. They are not global ids: a bullet's components are named per bullet, so one bullet's `DamagePool` must not vouch for a reference in another bullet that has none. A reference to a component the bullet does not declare is flagged with a did-you-mean fix.
- Component references written outside a component group are now checked too: an indicator's `Toggle`, a converter's `From [ { Storage = … } ]`, a weapon's `AutoTargets`, a multi-toggle's `Toggles = [ … ]` list and the part's own `SignificanceToggle`. Only references sitting directly in a component were checked before, so a wire to a component that was renamed, commented out or never brought along stayed silent.
- Ship render layers, ship AIs, mission metatypes and the other ids a map declares through its keys are now checked wherever they are used (`Layer = "indicators"` on a part sprite, `AI = trader` on a trade ship). The key that declares an instance is still never flagged, so adding one stays free.
- Ids a mod declares by adding entries to a map from its manifest (`AddTo = "<…>/RenderLayers"` with a `ManyToAdd` of `{ Key = … Value { … } }` pairs) are now recognized as declarations, and the entries themselves get completion, hover and validation from the map they land in.
- Encounter files root on their folder, so a new encounter gets completion, hover and validation before it is wired into a sector. Previously a file nothing referenced yet stayed dark.
- Deriving a nested group (`… : <file>/AttackCommand/Circle`) no longer mis-types the whole top-level group as the nested class, which broke hover and completion in vanilla's command files.
- Completion with the cursor directly behind a group's closing `}` now offers the surrounding container's suggestions instead of leaking the just-closed group's field names.
- Path completion in game-root references now accepts any casing of the `<./Data/` prefix.
- File extensions in paths and asset values now match with any casing, like the game's own file loading: `<Foo.Rules>` references resolve, `sound.WAV` values classify as assets and uppercase-extension files appear in completion.
- Completion now works inside cross-mod workshop references: after `&<./Data/../../../workshop/…/file.rules>/` the target file's members are offered and nested paths drill in.
- Accepting a completion whose snippet lands the cursor at a value slot (a scaffolded `Type = `, an enum or a component reference) now reopens the suggestion popup there.
- An empty completion answer is now marked incomplete, so typing further brings the suggestions back instead of the popup staying empty until closed and reopened.
- An in-progress empty field (`Type = ` with the value not yet typed) no longer desyncs the parser and breaks every suggestion, hover and diagnostic in the container. The empty value now parses as an empty field, like the game.
- Syntax highlighting no longer misreads bare identifiers: a dotted string id like `flash.laser_blaster` colours as a value, asset paths colour as strings, and keys, group names and references written inside quotes (`AddTo = "<…rules>/Path"`) all colour correctly.
- Percentages (`50%`, `-0.6%`) and `Infinity` now colour as numbers instead of plain values.
- A quoted all-digits value like `SituationCode = "0000"` is treated as text, keeping its leading zeros.
- Division glued to a subtraction inside a list expression (`[4*166/64-0.6, …]`) is no longer misread as a reference and falsely reported as unresolved.
- Enum field hovers show the default as the member name instead of its raw number (`AllowedContiguity` default `Sides`, not `170`), decomposing flag combinations without a single name (`Ships, Parts`).
- A handful of schema defaults declared via attributes rendered as `Mono.Cecil.CustomAttributeArgument` in hovers. They now show their real values.
- The boolean `&` operator between parenthesized operands (`(&A) & (&B)`) parses as part of the value instead of producing a bogus `Unknown function "&"` error.
- A quoted expression argument like `ceil("(&A) / (&B)")` is no longer flagged as an invalid argument type.
- Function-call validation no longer runs in language-strings files, where text like `Desejado(s)` was misread as an unknown math function.
- "Asset not found" is no longer reported for a field the game ignores, such as the vanilla reactor shockwaves' `Filename`.
- The ignored-field hint no longer flags a wrapper-read field like a stat widget's `ToggleButtonID` in a fragment file wired in through mod actions, where the wrapper class that reads it is invisible to the resolver.
- The HLSL `%` operator, `isinf`, integer locals and `(int)` casts of function calls now translate to GLSL, fixing the crew shader preview silently falling back to a plain textured quad.
- Shader `#if defined(…)` conditions are now evaluated during preview preprocessing instead of being ignored.
- The stand-in vertex tangent no longer zeroes the normal map's x channel in lit shader previews.

## 0.4.1 Beta

### Added

- Incremental text synchronization. Only the changed range of a document is sent per keystroke.
- Pull diagnostics answer with `unchanged` when nothing was edited since the last request.
- Semantic token deltas and range requests, so only the changed slice of the token array is sent after an edit.
- Large completion lists are narrowed to the typed prefix, and documentation is resolved lazily per selected item.
- Validation of bare valueless fields (`ScaleIn` with no `=`) when the game cannot read them as null.
- Positional list-form values (`BaseSize = [7.2, 7.2]`) now get validation, hover and completion, including nested entry lists like `EditorParentParts`.
- Validation of values the game silently never reads: unknown members inside a group-typed field's list form, extra list elements and value shapes the field cannot read. Legal dual forms stay silent.
- Bare `&…` reference list elements are now validated like any other reference.
- A bare `&…` reference in group or document position is now a parse error, like in the game.
- A warning when a list element name and its body share a line without a separator, since the game reads the whole line as one text element. A quick fix removes the name.

### Changed

- The extension and language server now ship as native ES module bundles (`.mjs`). No functional change, unlocks ESM-only dependencies going forward.
- Faster cold and warm starts through more caching and less re-parsing, while keeping everything up to date when files change.
- Startup no longer reads the whole project twice: the find-all-references word index is built during the main project walk instead of its own read pass.
- Startup index builds share one file-system sweep instead of each walking and statting the same folders.
- The persisted word index is about half as large and loads faster.
- Whole-workspace validation results are persisted across restarts. Reopening an unchanged project restores all problems in under a second instead of re-validating every file.
- Reinstalling or rebuilding an identical server no longer invalidates the startup caches.
- The server logs startup and validation timings to the output channel.
- Whole-workspace scans reuse per-file results and skip unchanged files.
- On-disk files are validated through the same path as open documents.
- Fewer lexer token allocations and reduced GC spikes.
- Typing only invalidates the caches that actually read the edited file, instead of wiping them on every keystroke.

### Fixed

- Automatic Cosmoteer detection now finds installations in secondary Steam library folders.
- Automatic detection now also works on Linux and macOS, including Flatpak and Snap installs.
- A wrong or unreadable detected path now shows a warning instead of a stuck progress notification.
- Field-name completion no longer re-offers fields already written in their bare form and no longer suggests positional digit fields inside `{ }` group form.
- Completions inside `[ … ]` no longer offer the outer group's field names. A list position now completes as what its elements are.
- Effect lists on group-typed fields (`HitEffects [ … ]`) now carry full schema intelligence, with completion and validation inside each element.
- A crash in the document symbols caused by a `[`.
- A parser problem when continuing a math expression.
- Whole-workspace validation no longer leaks problems from out-of-scope files into the Problems panel.
- Reference false positives from files validated while the game data was still loading no longer stick until the next edit.
- Go-to-definition on the inheritance reference of an empty group (`Components : ^/0/Components { }`) did nothing.
- An identifier element in a list followed by a body or inheritance on a later line was wrongly glued into one named container, deviating from the game.

## 0.4.0 Beta

### Added

- Code formatting for `.rules` and `.shader` files (Format Document, VS Code and JetBrains). The `.rules` formatter changes whitespace only (indentation from nesting, spacing around `=`, `:`, `,` and brackets, trailing whitespace, blank-line runs) and verifies that the result lexes to the identical token stream, otherwise it changes nothing. Controlled by `formatting.enabled` (default on) and `formatting.formatOnSave` (default off).
- Schema intelligence for `.rules` files. A schema of every `.rules` type (field names, value types, required/optional, defaults, enums, polymorphic `Type=` registries) is extracted from the game's own classes, including the Halfling engine types, and ships with the extension. It powers:
    - Field-name completion with type, default and enum documentation, inserted as ready-to-fill snippets, including inherited base-class fields
    - Value completion for `Type=` discriminators, enums, booleans, sibling component references and cross-file `ID<…>` references, with auto-popup after `=`
    - An "Insert N required fields" completion that scaffolds all missing required fields at once
    - Validation of invalid enum values, booleans, `Type=` discriminators and non-numeric or fractional values in numeric/integer fields, each with a "Did you mean …?" quick fix
    - Hover showing a field's schema signature, the class a `Type=` selects and what a reference resolves to
    - A document outline annotated with each group's resolved schema class
- Missing-required-field validation (`diagnostics.validateRequiredFields`), checking the full inheritance chain so a field supplied by a base never counts as missing
- Cross-file `ID<…>` reference intelligence (completion, go-to-definition, find-references, rename, hover) for whole-file root entities, list-element entities (factions, GUI toggles/colors/targeters/triggers, techs, encounters, ship doors and more), group-name-keyed entities (buffs, part features), map keys and references inside lists and math expressions
- Validators for component references (`validateComponentReferences`), cross-file GUI ids (`validateCrossFileReferences`), shader constants (`validateShaderConstants`), shader code (`validateShaderCode`) and localization keys (`validateLocalizationKeys`)
- Localization-key intelligence for `KeyString` fields (`NameKey`, …): completion from the declared strings, hover showing the text in every available language, and validation with an insert-into-all-strings quick fix
- Separator diagnostics: a warning when two fields on one line have no `,`/`;` between them (the game silently reads them as one value) and when a run of numbers is read as a single list element, each with an insert-separator quick fix, plus a subtle hint (`diagnostics.validateRedundantSeparators`) on a separator a line break already makes redundant, with a remove quick fix
- `.shader` files as a first-class language: HLSL highlighting, semantic tokens, hover for uniforms, intrinsics and file-defined functions, context-aware completion (swizzles, struct members, texture methods, parameters and locals in scope), signature help for intrinsics and the file's own functions, go-to-definition through `#include`s and a document outline. Works in VS Code and JetBrains
- Live WebGL shader preview ("Preview shader" CodeLens / `Cosmoteer: Preview Shader`): translates the shader's HLSL pixel stage, and its own vertex stage when it defines one, to GLSL, resolves textures, tint and blend mode, exposes every constant as a live control and re-renders on edit, including unsaved edits. Shaders that cannot be translated fall back to a textured, tinted render
- Shader-constant completion and hover in a material's `Shader = …` block (the `_`-prefixed uniforms the referenced shader declares, typed and with defaults)
- Mod overview report ("Show mod overview" CodeLens on `mod.rules` / `Cosmoteer: Show Mod Overview`): the manifest's header and actions with target resolution, plus a file-reachability section listing the files the game cannot load, with referencer annotations that separate dead chains from orphaned files
- Reachability-scoped validation: `diagnostics.workspaceValidationScope` (`allFiles` or `modRulesReachable`) limits the whole-workspace pass to the files the game can load
- Semantic-token highlighting for `.rules` files: references, bareword enum values, math functions, field names and entity declarations colored by the real parse, identically in VS Code and JetBrains
- Full `mod.rules` manifest support: parsing, validation (unknown verbs, missing required fields, target existence) and completion for `Actions`
- Go to Definition, Find All References and Rename across the mod and the game `Data` tree
- Document symbols (outline, breadcrumbs) and workspace symbols
- Hover showing the resolved value of a reference, with sprite image preview for assets
- Inlay hints showing computed math results inline, and evaluation of percentage literals (`50%` resolves to `0.5`)
- Signature help for math functions with parameter names and active-argument highlighting, plus arity checking for every known function (the full mXparser vocabulary and Cosmoteer's own)
- Deprecation hints: a renamed type (`Ammo*` to `Resource*`) is flagged with its replacement and a quick fix
- Particle data-channel intelligence: completion, go-to-definition, find-references and rename for the channels particle updaters read and write
- Color field support: correct `Rf`/`Gf`/`Bf`/`Af` completion and inline color swatches whose picker rewrites the component values
- Dual-form support for `Modifiable<T>` fields (scalar or `{ BaseValue … }` group) and grouped `Texture`/`Shader` values
- Part-category completion, offering every category used across the project
- Asset-path completion: schema-aware, works on unquoted values and while the path is still being typed, filtered to the field's asset kind
- "Did you mean …?" quick fixes for mistyped references and asset paths
- Rooting for fragment files so they get full schema intelligence when opened standalone: alias-based rooting from the game root, reverse-include rooting from the field that includes them, whole-file-root classification, spawner-generator files and `builtin_ships/**`
- Progress indicators while the project-wide indexes build
- Optional whole-workspace validation (`diagnostics.validateWholeWorkspace`) and multi-root workspace support
- JetBrains IDE support, automatic detection of the Cosmoteer installation path, cancellation-token support, inheritance-cycle and duplicate-key detection
- Virtual-inheritance references (the `:` path segment, e.g. `&:/v_Value`, `&../:/v_Group`): lexed and parsed like the game, resolved for go-to-definition, hover and completion (including the `&:/` starting prefix), and never falsely flagged, since the target may exist only in an inheritor
- Void fields (a field declared without a value, like vanilla's `v_Faction // VIRTUAL; must be inherited`) are now real named members: reference paths resolve to the declaration and completion offers them
- Completion for inheritance bases after `:`: sibling and root names from the inheriting group's container (never the group's own members, never the group itself), the `^/N/` extend-own-member idiom and the reference-path prefixes
- `&/` completion offers the convenience globals the mod itself adds to `cosmoteer.rules` (its own root file or manifest `Add` actions) alongside the vanilla ones, and a path through such a global lists the aliased target's members
- "Extract value to shared root field" refactoring: a number (including suffixed forms like `50%` or `45d`) repeated across several assignments can be hoisted into a root field, with every occurrence replaced by a reference to it

### Changed

- All math-function knowledge (names, argument counts, parameters, documentation, evaluation) now lives in a single registry shared by signature help, diagnostics and the evaluator
- Field names, reference path segments and manifest nodes match case-insensitively, like the game. Enum and `Type=` values stay case-sensitive, also like the game, and a value that differs only in casing gets a dedicated warning with a quick fix. Booleans accept `true/yes/y`, `false/no/n` and `1`/`0` in any case
- Rename edits are restricted to the open mod, the vanilla `Data` install is never written (opt out via `rename.allowEditingVanillaFiles`)
- Runtime `~` references and references resolving to runtime values are no longer statically validated
- Commented-out references no longer count toward file reachability
- A mod's root `cosmoteer.rules` is no longer seeded into the reachability closure, since the game never loads it
- Nested manifests (`mod.rules`/`mod_*.rules` in subfolders) are discovered recursively, matching the game
- Performance: the project-wide indexes build in a single directory walk and warm up in the background, file reads run concurrently, and the reachability computation is about 6x faster

### Fixed

- Circular-inheritance diagnostics landing on wrong, shifting lines when the cycle closes in another file. The diagnostic now anchors to the validated file's own inheritance reference
- Members of a map-typed slot resolving their `Type=` in the wrong registry, which gave included component fragments wrong completions and bogus required-field prompts
- Shader constants written in group form (`_waveTex { … }`) not completing their fields
- The shader preview failing on functions with HLSL default parameter values
- A stray `=` reported as a possible parser bug instead of `Unexpected "="`, matching the game's parser
- A decimal operand glued to a slash (`1.5/2`) lexed as one path-like token, breaking the surrounding math expression
- A false `Not expected comma` when several fields share one line (`A = 1, C = 2`). `,` terminates a node exactly like `;`
- A `-` or `/` before a parenthesized group (`7- (12/64)`) glued into a bogus function name
- A large class of false `Reference name is not known` warnings: file-URI decoding for any drive letter, group-merge globals resolving only their first file, references through a mod's `Overrides` of vanilla files, backslash-separated reference paths, and a startup race that cached an empty game tree
- The cursor on an element inside a list or group value resolving to the container instead of the element, which broke hover, completion and navigation on list elements
- Windows backslash paths not recognized by the path-based document-root rules
- Parser crashes and edge cases: nested function-call arguments, scientific notation, time literals, top-level inline math, EOF handling, empty values, an autocomplete crash on an empty `Key =`, a document-outline range error and the color picker overwriting a group's brace
- Console log output not respecting the log-level settings
- Notifications not closing after work done
- `,` in group inheritance not recognized as a separator
- `^` rejected anywhere but the first position of a reference
- References containing a `:` path segment truncated at the colon (`&../:/v_Foo` lexed as `&../`), which broke navigation and completion for the virtual-inheritance idiom the vanilla data itself uses

## 0.3.1 Beta Hotfix

### Fixed

- Show a notice that VS Code needs a restart when the settings do not appear

## 0.3.0 Beta

### Added

- Setting for the Cosmoteer workspace path, with an error message when it is not set
- Validation for non-asset references, assignments whose right side is a reference, parenthesized values and math expressions
- A new extension icon and a readme for the images folder

### Changed

- Removed `InheritanceNode`. Inheritance is now a property of the object and array nodes

### Fixed

- A `""` string starting with `<` wrongly recognized as a reference
- Documents parsed three times in a row
- `,` not treated as a separator in objects, like `;`
- A crash when `\` appeared outside a string
- Several parser and autocompletion crashes
- Value nodes in function calls reporting the function's start position instead of their own, producing confusing error highlights
- Math expressions not recognized as valid nodes
- Grammar styling inconsistencies for references and numbers

## 0.2.1 Beta Hotfix

### Fixed

- `&` references in function calls wrongly required to be parenthesized
- `/` after a number tokenized as a path instead of a division
- Empty `""` strings crashing the language server
- Crashes on string delimiters, with better error handling
- Stricter typing for value nodes

## 0.1.0 Beta

### Added

- `&` references in the same parent scope, with validation
- Validation for function calls
- Localization support (en, de)
- File icon for `.rules` files (dark and light) and an extension icon
- Detailed diagnostics for errors

### Fixed

- `;` after arrays and as a separator in objects
- Parentheses around a function call's first parameter

## 0.0.1 Beta

- Initial beta release with basic semantic highlighting and diagnostics
