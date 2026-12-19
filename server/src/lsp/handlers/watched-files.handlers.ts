import { CancellationToken, CodeLensRefreshRequest, FileChangeType, FileEvent } from 'vscode-languageserver/node';
import { stat } from 'fs/promises';
import { collectRulesFiles } from '../../workspace/rules-file-walk';
import { hasCodeLensRefreshCapability } from '../../capabilities';
import { MentionIndex } from '../../workspace/mention.index';
import { aliasRootIndex } from '../../document/schema/alias-root';
import { invalidateSchemaContextCache } from '../../document/schema/schema-context';
import { clearModRootCache } from '../../mod/mod-root';
import { invalidateModContext } from '../../mod/mod-context';
import { foldPathCase, invalidateFsPath } from '../../workspace/fs-cache';
import { basenameOf, isManifestBasename, isRulesFileName } from '../../document/document-kind';
import { filePathToUri } from '../../document/reference-path';
import { normalizeUri } from '../../document/reference-location';
import { uriToFsPath } from '../../workspace/workspace-files';
import { connection } from '../context';
import { invalidateDerivedCaches } from '../document-caches';
import { refreshDependentOpenDocuments } from '../push-diagnostics';
import { codeModAutoRefreshEnabled, refreshModSchema } from '../mod-schema';
import { markProjectIndexesDirty, openDocumentNorms } from '../open-documents';
import { PROJECT_INDEXES } from '../project-indexes';
import { invalidateShipLayersFor } from '../ship-layers';
import { bumpWorkspaceScanEpoch } from '../scan-epoch';
import { bumpValidationScopeEpoch, reachableFileFilter, wholeWorkspaceEnabled } from '../validation-scope';
import { searchFolderUris, workspaceFolderUris } from '../workspace-folders';
import { isStringsPath, LocalizationKeyIndex } from '../../features/completion/localization-key.index';
import {
    WORKSPACE_DIAGNOSTIC_CONCURRENCY,
    retractWorkspaceDiagnostics,
    validateWorkspaceFile,
} from '../workspace-scan';

/**
 * The file types the server asks the client to report changes of: rules text, the assets whose
 * existence is memoized, and a code mod's assembly with its XML doc file.
 */
export const WATCHED_FILE_TYPES = ['rules', 'txt', 'png', 'mp3', 'wav', 'ogg', 'shader', 'dll', 'xml'];
const WATCHED_FILE = new RegExp(`\\.(${WATCHED_FILE_TYPES.join('|')})$`, 'i');

/**
 * The watcher's changes with each folder expanded into the rules files in it.
 *
 * VS Code reports a folder that is deleted, renamed or moved in as one event for the folder and
 * nothing for the files inside, so every index kept a deleted folder's files and never saw a
 * moved-in folder's. The catch-all watcher that reports folders reports every other file as well,
 * and one that is neither a folder nor a watched type is dropped. A deleted path is a folder when
 * the mention index knew files below it. A folder event is kept beside its files, since dropping
 * the folder's own path is what refreshes the directory listings.
 *
 * @param changes the changes the client reported.
 * @returns the changes with folders expanded, each change once.
 */
const withFolderContents = async (changes: FileEvent[]): Promise<FileEvent[]> => {
    const out = new Map<string, FileEvent>();
    const add = (uri: string, type: FileChangeType): void => {
        out.set(`${type} ${normalizeUri(uri)}`, { uri, type });
    };
    for (const change of changes) {
        if (WATCHED_FILE.test(basenameOf(change.uri))) {
            add(change.uri, change.type);
            continue;
        }
        const path = uriToFsPath(change.uri);
        let files: string[];
        if (change.type === FileChangeType.Deleted) {
            files = MentionIndex.instance.filesUnder(path);
            if (files.length === 0) continue;
        } else {
            if (!(await stat(path).catch(() => null))?.isDirectory()) continue;
            files = [];
            for await (const file of collectRulesFiles(path)) files.push(file);
        }
        add(change.uri, change.type);
        for (const file of files) add(filePathToUri(file), change.type);
    }
    return [...out.values()];
};

/**
 * How many mention-named dependents one notification may pull in. A file whose name is a common
 * word is spelled by much of a mod, and without a bound a single save would queue a pass over the
 * whole project.
 *
 * The cap is fixed. Per-file reverse-dependency tracking would replace it if a project ever grows
 * past it often enough for a real dependent to be dropped.
 */
const DEPENDENT_REVALIDATION_CAP = 250;

/**
 * The files whose own diagnostics can move because one of the changed files moved.
 *
 * A cross-file link in this language is written as a path: a `&<file.rules>/…` reference, a
 * manifest `Overrides`/`AddTo` target, an `&<includes>` entry, an inheritance base. The referring
 * file therefore spells the referred file's name, which is exactly the question the mention index
 * already answers over the whole project, so the dependents come out of an index lookup rather
 * than out of a second walk. A link that spells no file name (a `&/…` super path through a game
 * alias) is not found this way and waits for the next full pass.
 *
 * A strings file is the exception. It is read by key, and its name (`en`, `tr`) is a substring of
 * so many words that the cap filled with files that never read it. The keys it gained or lost are
 * looked up instead.
 *
 * @param changedUris the uris the watcher reported, deletions included: a file that was renamed
 *     away is precisely what leaves its referrers dangling.
 * @param token cancels the index lookups.
 * @returns the on-disk paths to re-validate, capped.
 */
const dependentsOfChanged = async (changedUris: string[], token: CancellationToken): Promise<string[]> => {
    const folderUris = await workspaceFolderUris();
    if (folderUris.length === 0) return [];
    const keys = await LocalizationKeyIndex.instance
        .takeChangedKeys(await searchFolderUris(), token)
        .catch(() => [] as string[]);
    const names = changedUris
        .filter((uri) => !isStringsPath(uri))
        .map((uri) => basenameOf(uri).replace(/\.[^.]+$/, ''));
    const found = new Set<string>();
    for (const name of [...keys, ...names]) {
        if (!name) continue;
        const candidates = await MentionIndex.instance.candidateFiles(name, folderUris, token).catch(() => undefined);
        for (const candidate of candidates ?? []) {
            found.add(candidate);
            if (found.size >= DEPENDENT_REVALIDATION_CAP) return [...found];
        }
    }
    return [...found];
};

/**
 * Registers the watched-file notification: disk changes the editor never surfaces as edits (a git
 * pull or checkout, an external tool, a file created or deleted outside the editor).
 */
export function register(): void {
    // Disk changes the editor doesn't surface as edits (git pull/checkout, external tools,
    // create/delete): keep the cached symbol table in step. Deletions drop immediately.
    // Created/externally-changed files are re-read from disk at the next workspace-symbol query.
    connection.onDidChangeWatchedFiles(async (params) => {
        const changes = await withFolderContents(params.changes);
        const openNorms = wholeWorkspaceEnabled() ? openDocumentNorms() : undefined;
        const rulesChanges = changes.filter((change) => isRulesFileName(basenameOf(change.uri)));
        const assetChanges = changes.filter((change) => !isRulesFileName(basenameOf(change.uri)));
        // A code mod being developed in the workspace: its assembly (or the XML doc file beside it) was
        // just rebuilt, so the types and prose merged into the schema are one build behind. The
        // re-extraction runs in the background, since nothing in this handler depends on it.
        if (codeModAutoRefreshEnabled() && changes.some((change) => /\.(dll|xml)$/i.test(basenameOf(change.uri)))) {
            void refreshModSchema();
        }
        // Asset (sprite/sound/shader) changes only affect the fs-derived caches: dropping the path
        // entry also fires the invalidation listeners that clear the asset and navigation memos, so
        // a created or deleted asset stops being answered from a stale memo. They must not dirty the
        // `.rules` indexes, which would try to re-parse a binary file as rules on the next reconcile.
        for (const change of assetChanges) {
            invalidateFsPath(uriToFsPath(change.uri));
        }
        if (rulesChanges.length > 0) {
            // Disk changes can re-root fragments and shift schema anchoring for unchanged open ASTs.
            invalidateSchemaContextCache();
            // They can also grow or shrink the manifest's reachability closure, which the "the mod
            // loads this file" lens of every other open file is read from.
            bumpValidationScopeEpoch();
            if (hasCodeLensRefreshCapability) void connection.sendRequest(CodeLensRefreshRequest.type).catch(() => {});
        }
        // A cosmoteer.rules add/change/delete can alter how fragments are rooted. Rebuild lazily.
        if (rulesChanges.some((c) => basenameOf(c.uri).toLowerCase() === 'cosmoteer.rules')) {
            aliasRootIndex.invalidate();
        }
        // A created or deleted manifest moves mod-root boundaries, so the per-directory root memo
        // (negatives included) and the mod contexts built on top of it are stale.
        if (rulesChanges.some((c) => c.type !== FileChangeType.Changed && isManifestBasename(basenameOf(c.uri)))) {
            clearModRootCache();
            invalidateModContext();
        }
        const toRevalidate: string[] = [];
        for (const change of rulesChanges) {
            // A disk change invalidates the parsed-document cache entry and the parent directory
            // listing reference resolution keeps, and dirties the mention index's word entry.
            invalidateFsPath(uriToFsPath(change.uri));
            MentionIndex.instance.markDirty(uriToFsPath(change.uri));
            // The ship-layer index reads ships and manifests from disk, so a disk change is the one
            // event that can move it. It is dropped here rather than with the per-edit index set.
            invalidateShipLayersFor(change.uri);
            if (change.type === FileChangeType.Deleted) {
                // Only the indexes that hold a per-file contribution have a removal. The mention
                // index is marked dirty above instead, and its next sync drops the gone file.
                for (const index of PROJECT_INDEXES) index.remove?.(change.uri);
                // Clear any whole-workspace diagnostics we published for the now-deleted file.
                await retractWorkspaceDiagnostics(change.uri);
            } else {
                markProjectIndexesDirty(change.uri);
                if (openNorms) toRevalidate.push(uriToFsPath(change.uri));
            }
        }
        // Open documents may show diagnostics and inlay values that were derived from the changed
        // files (an inherited base, a strings file, a referenced asset), so their version-keyed
        // caches are stale even though their own versions are unchanged. Drop them and ask a
        // pull-capable client to re-pull, which recomputes against the new disk state. Cached scan
        // results of unchanged files can derive from the changed ones the same way.
        if (changes.length > 0) {
            invalidateDerivedCaches();
            bumpWorkspaceScanEpoch();
            refreshDependentOpenDocuments();
        }
        // A changed file decides what other files report: the group a manifest overrides into, the
        // base a part inherits, the strings file a key is looked up in. Only the changed file was
        // re-validated, so every one of those kept the answer it had before the change for the rest
        // of the session, and nothing else in a session re-runs the pass. Re-validate them too.
        if (openNorms && rulesChanges.length > 0) {
            const known = new Set(toRevalidate.map(foldPathCase));
            for (const dependent of await dependentsOfChanged(
                rulesChanges.map((change) => change.uri),
                CancellationToken.None
            )) {
                if (known.has(foldPathCase(dependent))) continue;
                known.add(foldPathCase(dependent));
                toRevalidate.push(dependent);
            }
        }
        // Re-validate created/externally-changed files so their diagnostics stay current (files open
        // in the editor are skipped, the live-edit flow already covers those). A git-pull-sized burst
        // arrives as one notification with many changes, so the files run through the same bounded
        // worker pool as the whole-workspace pass instead of strictly one after another.
        if (openNorms && toRevalidate.length > 0) {
            // Only files inside the validation scope get their problems published. An out-of-scope
            // file (a dead backup a git operation touched, say) must not enter the panel, and any
            // entry it still holds from an earlier closure is cleared instead.
            const scopeAllows = await reachableFileFilter();
            const inScope: string[] = [];
            for (const file of toRevalidate) {
                if (!scopeAllows || scopeAllows(file)) {
                    inScope.push(file);
                    continue;
                }
                await retractWorkspaceDiagnostics(filePathToUri(file));
            }
            let next = 0;
            const worker = async (): Promise<void> => {
                while (next < inScope.length) {
                    await validateWorkspaceFile(inScope[next++], openNorms, CancellationToken.None);
                }
            };
            await Promise.all(
                Array.from({ length: Math.min(WORKSPACE_DIAGNOSTIC_CONCURRENCY, inScope.length) }, worker)
            );
        }
    });
}
