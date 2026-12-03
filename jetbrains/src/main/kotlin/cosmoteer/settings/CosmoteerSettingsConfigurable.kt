package cosmoteer.settings

import com.intellij.openapi.fileChooser.FileChooserDescriptor
import com.intellij.openapi.options.BoundConfigurable
import com.intellij.openapi.ui.DialogPanel
import com.intellij.ui.dsl.builder.AlignX
import com.intellij.ui.dsl.builder.bindIntText
import com.intellij.ui.dsl.builder.bindItem
import com.intellij.ui.dsl.builder.bindSelected
import com.intellij.ui.dsl.builder.bindText
import com.intellij.ui.dsl.builder.panel
import com.intellij.ui.dsl.builder.toNullableProperty
import cosmoteer.highlight.CosmoteerSemanticHighlightService

/**
 * The Settings | Tools | Cosmoteer Rules page. Mirrors the VS Code extension's
 * `cosmoteerLSPRules.*` settings. Applying pushes a `workspace/didChangeConfiguration` so running
 * servers re-pull their configuration without a restart.
 */
class CosmoteerSettingsConfigurable : BoundConfigurable("Cosmoteer Rules") {
    private val state = CosmoteerSettings.getInstance().state

    override fun createPanel(): DialogPanel = panel {
        group("Paths") {
            row("Cosmoteer installation path:") {
                textFieldWithBrowseButton(
                    // Single-folder descriptor built directly, same reason as the Node.js picker
                    // below: the FileChooserDescriptorFactory helpers are being deprecated release
                    // by release, while this constructor is only obsolete. Args: chooseFiles,
                    // chooseFolders, chooseJars, chooseJarsAsFiles, chooseJarContents, chooseMultiple.
                    FileChooserDescriptor(false, true, false, false, false, false)
                        .withTitle("Select the Cosmoteer Installation Folder")
                )
                    .align(AlignX.FILL)
                    .bindText(state::cosmoteerPath)
                    .comment("The game folder, used to resolve vanilla files and assets. Required for most features.")
            }
            row("Node.js executable:") {
                textFieldWithBrowseButton(
                    // Build the single-file descriptor directly: the FileChooserDescriptorFactory
                    // single-file helpers are all deprecated from 2025.2 on, while this constructor
                    // is only marked obsolete (which the verifier ignores) and exists since the 243
                    // floor. Args: chooseFiles, chooseFolders, chooseJars, chooseJarsAsFiles,
                    // chooseJarContents, chooseMultiple.
                    FileChooserDescriptor(true, false, false, false, false, false)
                        .withTitle("Select the Node.js Executable")
                )
                    .align(AlignX.FILL)
                    .bindText(state::nodePath)
                    .comment(
                        "Leave empty to use the node found on PATH, or the private runtime the plugin " +
                        "offers to download when there is none. The language server runs on Node.js."
                    )
            }
            row("Ignored paths:") {
                expandableTextField(
                    { it.split(';').map(String::trim).filter(String::isNotEmpty).toMutableList() },
                    { it.joinToString(";") }
                )
                    .align(AlignX.FILL)
                    .bindText(
                        { state.ignorePaths.joinToString(";") },
                        { state.ignorePaths = it.split(';').map(String::trim).filter(String::isNotEmpty).toMutableList() }
                    )
                    .comment("Semicolon-separated fragments. A reference whose written path contains one is not checked.")
            }
        }
        group("Diagnostics") {
            row("Maximum number of problems:") {
                intTextField(0..100000).bindIntText(state::maxNumberOfProblems)
            }
            row {
                checkBox("Validate the whole workspace, not only open files")
                    .bindSelected(state::validateWholeWorkspace)
                    .comment(
                        "On by default, so the Problems view describes the mod rather than the open tabs. " +
                        "Results are cached on disk per file, so only the first open of a project pays for " +
                        "the scan. Turn off on a low-memory machine."
                    )
            }
            row("Workspace validation scope:") {
                comboBox(listOf("modRulesReachable", "allFiles"))
                    .bindItem(state::workspaceValidationScope.toNullableProperty())
                    .comment(
                        "modRulesReachable (the default) validates only what the game loads: the mod.rules " +
                        "action sources, their includes and inheritance, and the strings folder, so backups " +
                        "and templates stay out. A project with no manifest is unrestricted either way."
                    )
            }
            row { checkBox("Validate component references").bindSelected(state::validateComponentReferences) }
            row { checkBox("Validate cross-file references").bindSelected(state::validateCrossFileReferences) }
            row { checkBox("Validate required fields").bindSelected(state::validateRequiredFields) }
            row { checkBox("Validate shader constants").bindSelected(state::validateShaderConstants) }
            row { checkBox("Validate shader code").bindSelected(state::validateShaderCode) }
            row { checkBox("Validate localization keys").bindSelected(state::validateLocalizationKeys) }
            row { checkBox("Hint at redundant separators").bindSelected(state::validateRedundantSeparators) }
            row { checkBox("Hint at fields the game ignores").bindSelected(state::validateIgnoredFields) }
            row { checkBox("Warn about comments the game does not close").bindSelected(state::validateUnclosedComments) }
            row { checkBox("Fade fields written at their default").bindSelected(state::validateDefaultValues) }
            row { checkBox("Fade constants nothing reads").bindSelected(state::validateUnusedConstants) }
            row {
                checkBox("Hint at fields several files write the same way")
                    .bindSelected(state::validateDuplicateFields)
                    .comment(
                        "Marks a group whose fields other files of the mod repeat word for word, and carries " +
                        "the 'extract shared base' refactoring that moves them into one base file all of them " +
                        "inherit. Off removes the hint and the offer, while " +
                        "Tools | Cosmoteer: Extract Shared Base Files still works."
                    )
            }
            row {
                checkBox("Fade fields whose value the base already supplies")
                    .bindSelected(state::validateRedundantOverrides)
                    .comment(
                        "Marks a field written with exactly the value the group inherits, so deleting it " +
                        "leaves the game where it is. Carries a remove fix."
                    )
            }
            row {
                checkBox("Flag overrides an inherited member never sees")
                    .bindSelected(state::validateUnreachedOverrides)
                    .comment(
                        "Marks an override that inherited Stats or components keep reading from the base, " +
                        "because a plain & path stays in the file it is written in."
                    )
            }
            row {
                checkBox("Check the mod.rules manifest")
                    .bindSelected(state::validateModManifest)
                    .comment(
                        "Reports a missing or malformed ID or Name, without which the mod never loads, " +
                        "a field name that is a near miss of a real one, and a declared strings folder, " +
                        "logo or ship library folder that is not on disk."
                    )
            }
            row {
                checkBox("Flag an id two files of the mod both register")
                    .bindSelected(state::validateDuplicateIds)
                    .comment(
                        "The game keeps one entry and drops the rest. Only declarations the mod " +
                        "really wires in count, so an inheritance template with a leftover ID is " +
                        "left alone."
                    )
            }
            row {
                checkBox("Report a dependency the manifest does not declare")
                    .bindSelected(state::validateUndeclaredDependencies)
                    .comment(
                        "An id that only resolves because another mod is installed here reads as " +
                        "correct on this machine and names nothing for anybody else. The fix writes " +
                        "the mod into the manifest's Dependencies."
                    )
            }
            row {
                checkBox("Report a buff the part can never receive")
                    .bindSelected(state::validateUnreceivableBuffs)
                    .comment(
                        "A buff modifier, clamp or toggle naming a buff outside the part's own " +
                        "ReceivableBuffs never moves, since the game hands a part a buff only " +
                        "while that part is registered as a receiver of it."
                    )
            }
            row {
                checkBox("Check pickup sizes against the resource stack")
                    .bindSelected(state::validateResourcePickups)
                    .comment(
                        "Reports a storage handing a crew more of a resource than one crew member " +
                        "can carry. The storage subtracts the whole amount from itself and the crew " +
                        "keeps only a stack, so the difference is destroyed."
                    )
            }
            row {
                checkBox("Check weapon coverage")
                    .bindSelected(state::validateWeaponCoverage)
                    .comment(
                        "Reports a default weapon coverage or coverage match the game silently " +
                        "ignores or that breaks the weapon, such as an arc missing the turret, a " +
                        "range of zero or a match that cannot be followed."
                    )
            }
            row {
                checkBox("Check scripts")
                    .bindSelected(state::validateScripts)
                    .comment(
                        "Reports a music or codex script the game cannot compile, which stops the " +
                        "rules from loading. Shown with the game's own message."
                    )
            }
            row {
                checkBox("Check numbers the reader refuses")
                    .bindSelected(state::validateNumericDomains)
                    .comment(
                        "Reports a number the class reading it cannot survive: a continuous beam " +
                        "with no hit interval, which freezes the game; a converter quantity of " +
                        "zero, which is divided by; and nugget art sliced into more tiers than the " +
                        "stack holds."
                    )
            }
            row {
                checkBox("Check storage composition cycles")
                    .bindSelected(state::validateStorageCycles)
                    .comment(
                        "Reports a resource storage composed out of itself, directly or round a " +
                        "ring. The game answers what it holds by asking the same question forever, " +
                        "and the process disappears the moment such a part is built."
                    )
            }
            row {
                checkBox("Check galaxy generators")
                    .bindSelected(state::validateGalaxyGenerators)
                    .comment(
                        "Reports a Spawners list that builds a map the game cannot use: a career " +
                        "generator with no RandomSectorTypes, which silently puts every system on " +
                        "the first sector type; a progression priority reaching past its own list; " +
                        "a connection radius no pair of nodes falls inside; and a starting-node " +
                        "filter that keeps nothing."
                    )
            }
            row {
                checkBox("Check part grid geometry")
                    .bindSelected(state::validatePartGeometry)
                    .comment(
                        "Fades a door location that is not a cell beside the part, and a blocked cell " +
                        "or per-cell map key outside it, none of which the game reads. A PhysicalRect " +
                        "leaving the part and a door presence toggle whose cell is inside the part " +
                        "are errors, since the game throws on both. A resource access point or grid " +
                        "rect landing outside the part, and a resource sink on a part crew cannot " +
                        "walk through, are warnings."
                    )
            }
            row {
                checkBox("Check that declared paths exist")
                    .bindSelected(state::validatePaths)
                    .comment(
                        "Reports a music track, a markov name file or a declared folder that is not " +
                        "on disk. These carry an extension only the game knows, so the asset check " +
                        "never reaches them."
                    )
            }
            row {
                checkBox("Check render layers")
                    .bindSelected(state::validateRenderLayers)
                    .comment(
                        "Reports a sprite naming a render layer the ship that draws it does not " +
                        "declare. The game looks the layer up in that ship's own map and throws " +
                        "the first time the part is drawn, so a typo and a layer borrowed from " +
                        "another ship class both crash rather than draw nothing."
                    )
            }
            row {
                checkBox("Check particle data channels")
                    .bindSelected(state::validateUnusedParticleChannels)
                    .comment(
                        "Reports a particle channel a file computes that nothing in the effect " +
                        "reads, which is what a channel name misspelled on one side leaves " +
                        "behind. The shared body an emitter pulls in is folded in first."
                    )
            }
            row {
                checkBox("Report conflicts with installed mods")
                    .bindSelected(state::validateModConflicts)
                    .comment(
                        "Reports a manifest action aiming at a node an installed mod already " +
                        "replaces, removes or writes. The game applies mods in id order, so with " +
                        "both enabled only the last writer of the node is the one that stands."
                    )
            }
            row {
                checkBox("Fade fields a sibling switches off")
                    .bindSelected(state::validateInertFields)
                    .comment(
                        "Marks a field the game stops reading because of what a sibling says, " +
                        "such as a converter quantity written beside the list form rather than " +
                        "beside the storage shorthand. Carries a remove fix."
                    )
            }
            row {
                checkBox("Compare the mod's languages against each other")
                    .bindSelected(state::validateLocalizationCoverage)
                    .comment(
                        "Reports a language that declares fewer keys than the languages beside " +
                        "it, which leaves a player reading it looking at the key path, and a " +
                        "translation whose placeholder slots differ from the English text."
                    )
            }
            row {
                checkBox("Hint at misspelled category names")
                    .bindSelected(state::validateMarkerVocabulary)
                    .comment(
                        "Reports a part category, part feature or ship tag written once in the " +
                        "project that is one typing slip from a name several files write. Such " +
                        "a name exists because a file writes it, so nothing rejects a typo."
                    )
            }
            row {
                checkBox("Check indicator indexes")
                    .bindSelected(state::validateIndicatorIndexes)
                    .comment(
                        "Reports an indicator sprite component whose HidesIndicators names its own " +
                        "index, which the game refuses to load, or an index the list does not have, " +
                        "which fails the load with an index error the game cannot name."
                    )
            }
            row {
                checkBox("Check blend sprite codes")
                    .bindSelected(state::validateBlendSpriteCodes)
                    .comment(
                        "Reports a blend sprite situation code carrying a character other than 0, 1 " +
                        "or *, which the game throws on the first time the sprite is drawn, and a " +
                        "code whose length the slot it is written in does not allow."
                    )
            }
            row {
                checkBox("Check refused enum values")
                    .bindSelected(state::validateRefusedEnumValues)
                    .comment(
                        "Reports an enum value the field type allows and the class reading it refuses, " +
                        "such as a fixed weapon auto-targeting anything but ship parts, which stops the " +
                        "game loading."
                    )
            }
            row {
                checkBox("Check mishandled fields")
                    .bindSelected(state::validateMishandledFields)
                    .comment(
                        "Reports a field the game reads and then acts on wrongly, such as an ExcludeID " +
                        "on a part criteria, which the engine adds to the list of parts the criteria " +
                        "matches rather than the one it excludes."
                    )
            }
            row {
                checkBox("Check component chains")
                    .bindSelected(state::validateChainedToCycles)
                    .comment(
                        "Reports a part component chain that leads back to itself, which takes the " +
                        "process down the moment the part is created, with no dialog and nothing in " +
                        "the log."
                    )
            }
            row {
                checkBox("Check colour values")
                    .bindSelected(state::validateColorValues)
                    .comment(
                        "Reports a colour written as a single word that names no colour the engine " +
                        "knows. Its reader answers a name it does not hold with an exception that " +
                        "takes the whole data tree down, so the game does not start."
                    )
            }
            row {
                checkBox("Check text markup")
                    .bindSelected(state::validateTextMarkup)
                    .comment(
                        "Reports a localization string whose markup the game cannot read, which it " +
                        "answers by drawing the string with its tags visible as plain text and saying " +
                        "nothing about it."
                    )
            }
            row {
                checkBox("Check value ranges")
                    .bindSelected(state::validateValueRanges)
                    .comment(
                        "Reports a range written the wrong way round where the class reading it cares, " +
                        "such as one the game rolls a whole number out of, which throws on a high end " +
                        "below its low one."
                    )
            }
            row {
                checkBox("Check division by zero")
                    .bindSelected(state::validateDivisionByZero)
                    .comment(
                        "Reports a value that divides by zero, which the game reads as NaN. A " +
                        "fractional field keeps that as its value, while a whole-number field " +
                        "refuses it and the file never loads."
                    )
            }
            row {
                checkBox("Check chained buffs")
                    .bindSelected(state::validateChainedBuffReceivable)
                    .comment(
                        "Reports a buff provider chaining from a buff its own part cannot receive, " +
                        "which the game refuses to load the data tree over, so the game does not " +
                        "start at all."
                    )
            }
            row {
                checkBox("Check bullet components")
                    .bindSelected(state::validateBulletComponents)
                    .comment(
                        "Reports a bullet with two physics components, with none, or with a hit " +
                        "written above its physics component, which reads a physics body that is not " +
                        "there yet and throws on the first shot."
                    )
            }
            row {
                checkBox("Check underlying parts")
                    .bindSelected(state::validateUnderlyingParts)
                    .comment(
                        "Reports a part naming itself as the part it leaves behind when destroyed, " +
                        "which the engine walks with no guard against a loop, taking the process down."
                    )
            }
            row {
                checkBox("Check effect buckets")
                    .bindSelected(state::validateEffectBuckets)
                    .comment(
                        "Reports a media-effect bucket declared twice, which the game refuses " +
                        "to load, a bucket list longer than the band the engine reads out of " +
                        "it, and a registry with no default_bullet bucket."
                    )
            }
            row {
                checkBox("Check damage level sprite geometry")
                    .bindSelected(state::validateSpriteGeometry)
                    .comment(
                        "Hints at a damage level whose art is stretched differently from the other " +
                        "levels of its list, which squashes or rotates the sprite the moment the " +
                        "part takes that damage."
                    )
            }
        }
        group("Code mods") {
            row {
                checkBox("Understand mods that ship a .dll")
                    .bindSelected(state::codeModsEnabled)
                    .comment(
                        "Reads the types, fields and 'Type=' values a mod's assembly declares and merges " +
                        "them into the schema, so a modded component completes, hovers and validates like " +
                        "a built-in one. Covers the open project, the installed workshop mods and your own " +
                        "Mods folder. Off means those types are reported as unknown."
                    )
            }
            row {
                checkBox("Pick up mod changes automatically")
                    .bindSelected(state::codeModsAutoRefresh)
                    .comment(
                        "Watches the assemblies the schema was built from, so a mod installed, updated or " +
                        "rebuilt while the IDE is open is merged on its own. Off means only " +
                        "Tools | Cosmoteer | Rebuild Schema from Code Mod Assemblies updates it."
                    )
            }
        }
        group("Editing") {
            row {
                checkBox("Say whether the mod loads the open file")
                    .bindSelected(state::codeLensShowFileReachability)
                    .comment(
                        "A lens on the first line of a mod file. The game loads the closure of " +
                        "its manifest actions and their includes, so a file outside it is content " +
                        "the game never sees."
                    )
            }
            row {
                checkBox("Show the referenced group's BaseValue as an inlay hint")
                    .bindSelected(state::inlayShowBaseValue)
                    .comment("A reference to a group with a BaseValue member renders '/BaseValue = 160d' inline.")
            }
            row {
                checkBox("Show what a reference points at when it is not a number")
                    .bindSelected(state::inlayShowTargetValue)
                    .comment(
                        "A reference to a list renders '= [0, 1, 2, 1]' inline, and one naming a whole " +
                        "file renders that file's name."
                    )
            }
            row {
                checkBox("Show what a computed value's references stood for")
                    .bindSelected(state::hoverShowSubstitutions)
                    .comment(
                        "A hover over a computed value lists each reference it substituted, the number " +
                        "it stood for, and the file and line that number was read from."
                    )
            }
            row {
                checkBox("Show what a modifiable value's modifiers do to it")
                    .bindSelected(state::hoverShowModifiers)
                    .comment(
                        "A hover over a modifiable value lists each modifier, what drives it, the clamp " +
                        "it puts on the result, and which part supplies the buff."
                    )
            }
            row {
                checkBox("Show which inherited value a declaration replaces")
                    .bindSelected(state::hoverShowProvenance)
                    .comment(
                        "A hover over a member of a group that inherits names the declaration of the " +
                        "chain it replaces, and a hover over a group's name says how many of its fields " +
                        "its bases supply."
                    )
            }
            row {
                checkBox("Allow refactorings to edit vanilla files")
                    .bindSelected(state::allowEditingVanillaFiles)
                    .comment(
                        "Lets rename reach into the game's Data folder, and lets the shared-base " +
                        "extraction treat it as a project of its own, which it cannot do otherwise " +
                        "because the game tree carries no mod manifest. Installed workshop mods stay " +
                        "off limits either way."
                    )
            }
            row { checkBox("Enable formatting").bindSelected(state::formattingEnabled) }
            row {
                checkBox("Semantic highlighting from the language server")
                    .bindSelected(state::semanticTokensEnabled)
                    .comment(
                        "Re-colors identifiers with what the server knows they mean, on top of the " +
                        "built-in highlighting: a reference, a bareword value and a math function no " +
                        "longer all look the same."
                    )
            }
            row("Server trace:") {
                comboBox(listOf("off", "messages", "verbose"))
                    .bindItem(state::traceServer.toNullableProperty())
            }
        }
        group("Decompiler") {
            row {
                checkBox("End schema hovers with an 'Open in decompiler' link")
                    .bindSelected(state::decompilerShowInHover)
                    .comment(
                        "Power user: the link opens the hovered field's owning C# class from the game's " +
                        "assemblies in ILSpy or dotPeek. Installs are found automatically, so the path " +
                        "below is only needed when that fails."
                    )
            }
            row("Decompiler executable:") {
                textFieldWithBrowseButton(
                    // Single-file descriptor, built directly for the same deprecation reason as the
                    // pickers above. Args: chooseFiles, chooseFolders, chooseJars, chooseJarsAsFiles,
                    // chooseJarContents, chooseMultiple.
                    FileChooserDescriptor(true, false, false, false, false, false)
                        .withTitle("Select the Decompiler Executable")
                )
                    .align(AlignX.FILL)
                    .bindText(state::decompilerExecutablePath)
                    .comment("Leave empty to auto-detect ILSpy or dotPeek (PATH and the usual install locations).")
            }
            row("Command-line style:") {
                comboBox(listOf("auto", "ilspy", "dotpeek"))
                    .bindItem(state::decompilerTool.toNullableProperty())
                    .comment("'auto' infers ILSpy or dotPeek from the executable's file name.")
            }
        }
    }

    override fun apply() {
        super.apply()
        // Pushes the saved settings to every running server, so the change lands without a restart.
        CosmoteerSettings.notifyRunningServers()
        // The semantic overlay is painted by the plugin, not by the server, so its switch has to
        // reach the service as well. Without this the open editors keep the old state until they
        // are closed and opened again.
        CosmoteerSemanticHighlightService.refreshOpenProjects()
    }
}
