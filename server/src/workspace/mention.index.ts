import { createHash } from 'crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'fs/promises';
import { dirname } from 'path';
import { CancellationToken } from 'vscode-languageserver';
import { CancellationError } from '../utils/cancellation';
import { stringLiteralEnd } from '../utils/text.utils';
import { CosmoteerWorkspaceService } from './cosmoteer-workspace.service';
import { cacheArtifactPath, serverBuildId, sweepRulesFiles } from './index-cache';
import { normalizeUri } from '../document/reference-location';
import { uriToFsPath } from '../utils/uri-path';
import { readFilesAhead } from './rules-file-walk';

/** The word tokens a file's raw text is split into (contiguous identifier characters). */
const WORD_RE = /[A-Za-z0-9_]+/g;

/** {@link WORD_RE}'s character class as a lookup, for the scanner that splits a whole file. */
const WORD_CHAR = new Uint8Array(128);
for (const range of [
    [0x30, 0x39],
    [0x41, 0x5a],
    [0x61, 0x7a],
] as const) {
    for (let code = range[0]; code <= range[1]; code++) WORD_CHAR[code] = 1;
}
WORD_CHAR[0x5f] = 1;

/** Lookup for the characters that can sit between a word and the `:` opening its inheritance
 *  list: identifier and reference-path characters, commas, blanks. Charcode-indexed, since the
 *  backward scan below runs per candidate word of every ingested file. */
const BASE_LIST_CHAR = new Uint8Array(128);
for (const range of [
    [0x30, 0x39],
    [0x41, 0x5a],
    [0x61, 0x7a],
] as const) {
    for (let code = range[0]; code <= range[1]; code++) BASE_LIST_CHAR[code] = 1;
}
for (const char of '_&/<>.~^-, \t') BASE_LIST_CHAR[char.charCodeAt(0)] = 1;

/** How long the watcher-driven mode may go without a full walk+stat sweep. The watcher only covers
 *  the workspace folders, so this bounds how stale the game Data tree (Steam updates, external
 *  edits) can get. One sweep per interval is far cheaper than the per-query sweep it replaced. */
const FULL_SWEEP_INTERVAL_MS = 5 * 60 * 1000;

/** How many distinct tokens the candidate memo remembers before starting over. */
const MENTION_MEMO_CAP = 4096;

/** Bump when the serialized mention-cache shape (or the word extraction) changes. */
const MENTION_CACHE_FORMAT_VERSION = 5;

/**
 * The spans of every comment in the text, in order, by the lexer's own rules: `//` to end of line
 * and a block comment to its closer, with quoted strings (`"…"` with `\` escapes, verbatim `@"…"`
 * with `""` doubling) shielding their content, so a `//` inside a string never starts a comment. A
 * word inside a comment is dead text to the game and must not vouch for a constant as read.
 *
 * @param text the file's raw text.
 * @returns the `[start, end)` spans of the comments, in text order.
 */
const commentSpansOf = (text: string): Array<[number, number]> => {
    const spans: Array<[number, number]> = [];
    let i = 0;
    while (i < text.length) {
        const char = text[i];
        const literalEnd = stringLiteralEnd(text, i);
        if (literalEnd !== undefined) {
            i = literalEnd;
            continue;
        }
        if (char === '/' && text[i + 1] === '/') {
            const start = i;
            while (i < text.length && text[i] !== '\n') i++;
            spans.push([start, i]);
            continue;
        }
        if (char === '/' && text[i + 1] === '*') {
            const start = i;
            i += 2;
            while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
            i = Math.min(i + 2, text.length);
            spans.push([start, i]);
            continue;
        }
        i++;
    }
    return spans;
};

/**
 * Whether a word at `index` sits in inheritance-target position: preceded on its own line by a `:`
 * (`Child : BASE {`), possibly through the earlier bases of a multi-base list (`Child : A, B {`).
 * The parser normalizes such a bare name to a `&BASE` reference, so it is a read even though a `{`
 * follows it. The backward scan stays on the line and only crosses base-list content, so a `,`
 * that is a mere member separator (`{ A = 1, B = 2 }` hits the `=`) never counts.
 *
 * @param text the file's raw text.
 * @param index the word's start offset.
 * @returns true when the word is an inheritance target.
 */
const isInheritanceTarget = (text: string, index: number): boolean => {
    for (let i = index - 1; i >= 0; i--) {
        const code = text.charCodeAt(i);
        if (code === 0x3a) return true;
        if (code < 128 && BASE_LIST_CHAR[code] === 1) continue;
        return false;
    }
    return false;
};

/**
 * One pass over a file's raw text producing both word tables: every word token (the candidate
 * pre-filter, comments included since the caller re-checks every candidate), and the subset written
 * as a read rather than as a declaration. A word counts as read when it sits at the end of a path
 * (`&~/NAME`, `<file.rules>/NAME`, a mod action target), which is always a reference, when it is a
 * bare inheritance target (`Child : NAME {`, normalized to a `&NAME` reference by the parser), or
 * when nothing that opens a declared value (`=`, `:`, `{`, `[`) follows it, which covers a bare id
 * value (`ComponentID = NAME`) and a list element. Left out are the declaration itself, so a name
 * written in file after file of a copied template does not make every copy look read, and every
 * word inside a comment, which the game never reads.
 *
 * @param text the file's raw text.
 * @returns the lower-cased word set and its read subset.
 */
const wordTablesOf = (text: string): { words: Set<string>; readWords: Set<string> } => {
    const words = new Set<string>();
    const readWords = new Set<string>();
    const comments = commentSpansOf(text);
    let commentIndex = 0;
    // Scanned by char code rather than through a global regex: this runs over the raw text of every
    // file in the game tree and the project, and a match object per word was a large part of what
    // indexing them cost.
    for (let cursor = 0; cursor < text.length; cursor++) {
        if (WORD_CHAR[text.charCodeAt(cursor)] !== 1) continue;
        const wordStart = cursor;
        while (cursor + 1 < text.length && WORD_CHAR[text.charCodeAt(cursor + 1)] === 1) cursor++;
        const wordEnd = cursor + 1;
        const word = text.slice(wordStart, wordEnd).toLowerCase();
        words.add(word);
        if (readWords.has(word)) continue;
        while (commentIndex < comments.length && comments[commentIndex][1] <= wordStart) commentIndex++;
        if (commentIndex < comments.length && comments[commentIndex][0] <= wordStart) continue;
        const before = wordStart > 0 ? text[wordStart - 1] : '';
        if (before !== '&' && before !== '/' && !isInheritanceTarget(text, wordStart)) {
            let after = wordEnd;
            while (
                after < text.length &&
                (text[after] === ' ' || text[after] === '\t' || text[after] === '\r' || text[after] === '\n')
            ) {
                after++;
            }
            const opener = text[after];
            if (opener === '=' || opener === ':' || opener === '{' || opener === '[') continue;
        }
        readWords.add(word);
    }
    return { words, readWords };
};

/** A folder's normalized prefix, the form file keys are compared against for containment. */
const prefixOf = (folder: string): string => normalizeUri(uriToFsPath(folder)).replace(/\/+$/, '');

/** One indexed file: its on-disk identity (to detect changes) and its distinct lower-cased words. */
interface IndexedFile {
    path: string;
    size: number;
    mtimeMs: number;
    words: string[];
    /** The subset of {@link words} the file writes as a read rather than as a declaration, see
     *  {@link wordTablesOf}. */
    readWords: string[];
}

/** The on-disk shape of the persisted word index (game tree plus workspace files). Words live in
 *  one global table and each file lists indices into it: the same identifiers recur across
 *  thousands of files, so the table roughly halves the artifact and its parse time, and seeding
 *  shares one string instance per distinct word instead of one per file it occurs in. */
interface MentionCacheFile {
    formatVersion: number;
    serverBuildId: string;
    dataRoot: string;
    words: string[];
    files: Array<[key: string, path: string, size: number, mtimeMs: number, wordIds: number[], readWordIds: number[]]>;
}

/**
 * Project-wide word index over the raw text of every `.rules` file, the pre-filter behind
 * find-all-references and rename. Those features previously re-read the whole project (the mod plus
 * the game tree) on every query just to find the files whose text mentions the symbol name. This
 * index answers that from memory: the files of every word that contains the name, equivalent to
 * the raw substring test for a pure-word name, because identifier characters are contiguous in the
 * text. A punctuated name (`cosmoteer.rock_1x1`) intersects its word tokens' candidate sets. Only a
 * name with no word token at all is answered with undefined and the caller falls back to the full
 * scan.
 *
 * Every query first syncs with the disk by walking the folders and comparing each file's size and
 * mtime to the indexed state, re-reading only the files that changed, so a created, deleted, or
 * externally modified file (a `git pull`, a game update) is reflected with no watcher involved,
 * exactly like the stateless full scan it replaces, at the cost of a stat sweep instead of reading
 * every file. The result stays conservative either way: the caller re-reads and substring-checks
 * every candidate before parsing, so this index only pre-filters and never changes what is found.
 * Open editor buffers are not consulted here at all: the caller yields every open document
 * unfiltered, exactly as the full scan did.
 *
 * A second table records, per file, which of its words are written as a read rather than as a
 * declaration (see {@link wordTablesOf}). It answers "does anything in the project read this name"
 * from memory, which is what the unused-constant check needs and what no substring pre-filter can
 * tell apart.
 */
export class MentionIndex {
    private static _instance: MentionIndex;

    /**
     * The folders the index covers, each with its normalized prefix for containment tests.
     * Coverage only grows until {@link reset}: the id validators query alternating folder sets
     * (workspace plus game tree, game tree alone, the installed workshop mods), and rebinding the
     * index to each set in turn meant a full drop-and-rebuild per alternation (measured at 71
     * rebuilds in one whole-workspace validation of a real mod). A query over covered folders is
     * answered by prefix-filtering the candidates instead, and a query naming a new folder extends
     * coverage with one incremental sweep.
     */
    private covered: Array<{ folder: string; prefix: string }> = [];
    /** The first bind's folder set, the stable cache-artifact key across coverage growth. */
    private artifactFolders: string[] | undefined;
    /** The in-flight disk sync, shared so concurrent queries don't sync twice. */
    private syncPromise: Promise<void> | undefined;
    /** Normalized file key → the file's identity and words. */
    private readonly files = new Map<string, IndexedFile>();
    /** Lower-cased word → normalized keys of the files whose text contains it. */
    private readonly byWord = new Map<string, Set<string>>();
    /** Lower-cased word → normalized keys of the files that read it, see {@link wordTablesOf}. */
    private readonly byReadWord = new Map<string, Set<string>>();
    /**
     * Whether the client watches `.rules` files, so disk changes arrive through {@link markDirty}.
     * With a watcher, a query after the first full sweep only re-checks the dirtied files instead
     * of re-walking and re-statting the whole project tree per find-all-references/rename.
     */
    private watcherDriven = false;
    /** Files a watcher reported changed/created/deleted since the last sync. */
    private readonly dirty = new Set<string>();
    /** Whether a full walk+stat sweep has validated the current state at least once. */
    private fullSyncDone = false;
    /** When the last full walk+stat sweep completed, for the periodic re-sweep below. */
    private lastFullSweepMs = 0;
    /** Whether the persisted cache was already offered to this build (it seeds at most once). */
    private seedAttempted = false;
    /** Entries fed by {@link ingestDiskText} since the last cache write, so a sweep that re-read
     *  nothing itself still persists what the project walk fed. */
    private unsavedFeeds = 0;
    /** Bumped whenever an indexed file's words change, so a consumer can key a memo of its own
     *  derived answers on it and drop them the moment any file's content moved. */
    private contentRevision = 0;

    /** The candidate key sets answered per token, valid for one content revision. */
    private mentionMemo: { revision: number; byNeedle: Map<string, Set<string>> } = {
        revision: -1,
        byNeedle: new Map(),
    };

    private constructor() {}

    public static get instance(): MentionIndex {
        if (!MentionIndex._instance) MentionIndex._instance = new MentionIndex();
        return MentionIndex._instance;
    }

    /** The current content revision, bumped whenever any indexed file's words change. */
    public get revision(): number {
        return this.contentRevision;
    }

    /**
     * Whether the index holds a file, which is how a consumer tells "nothing in the project reads
     * this" apart from "the index has not covered the project yet".
     *
     * @param key the file's normalized key.
     * @returns true when the file is indexed.
     */
    public knows(key: string): boolean {
        return this.files.has(key);
    }

    /**
     * The on-disk paths of the indexed files under a folder. A folder that was deleted or moved away
     * is gone from the disk, so this index is what still knows which files went with it.
     *
     * @param folderPath the folder's on-disk path.
     * @returns the paths of the indexed files below it.
     */
    public filesUnder(folderPath: string): string[] {
        const prefix = `${normalizeUri(folderPath)}/`;
        return [...this.files].flatMap(([key, file]) => (key.startsWith(prefix) ? [file.path] : []));
    }

    /** Forget everything (e.g. on workspace re-initialization). */
    public reset(): void {
        this.covered = [];
        this.artifactFolders = undefined;
        this.syncPromise = undefined;
        this.files.clear();
        this.byWord.clear();
        this.byReadWord.clear();
        this.dirty.clear();
        this.fullSyncDone = false;
        this.lastFullSweepMs = 0;
        this.seedAttempted = false;
        this.contentRevision++;
        this.unsavedFeeds = 0;
    }

    /** Switches queries after the first full sweep to dirty-file-only syncs (watcher required). */
    public enableWatcherDrivenSync(): void {
        this.watcherDriven = true;
    }

    /** Whether a folder prefix is inside the covered set (equal to or under a covered folder). */
    private isCovered(prefix: string): boolean {
        return this.covered.some((entry) => prefix === entry.prefix || prefix.startsWith(`${entry.prefix}/`));
    }

    /**
     * Records a watched-file change so the next query re-checks exactly that file. Only effective
     * in watcher-driven mode; without a watcher every query keeps its own full stat sweep.
     *
     * @param fsPath the on-disk path the watcher reported.
     */
    public markDirty(fsPath: string): void {
        this.dirty.add(fsPath);
    }

    /**
     * Indexes one file's just-read disk text directly, so a project walk that has the text in
     * hand anyway (the startup index build) spares the mention build its own read of the same
     * file. Purely a pre-feed: the next sync still stat-validates the entry like any other, so a
     * feed with a stale identity is re-read, never trusted.
     *
     * @param path the file's on-disk path.
     * @param size the file's size at read time.
     * @param mtimeMs the file's mtime at read time.
     * @param text the file's raw text.
     */
    public ingestDiskText(path: string, size: number, mtimeMs: number, text: string): void {
        this.indexText({ key: normalizeUri(path), path, size, mtimeMs }, text);
        this.unsavedFeeds++;
    }

    /**
     * The on-disk paths of every indexed file under `folderPaths` whose text can contain `name`. A
     * pure word queries its own candidate set. A dotted or otherwise punctuated name
     * (`cosmoteer.rock_1x1`, a faction-prefixed part id) intersects the candidate sets of its word
     * tokens, since a text containing the full name necessarily contains every token as a word. The
     * caller re-reads and substring-checks every candidate either way, so the pre-filter can never
     * change which documents are found. Syncs the index with the disk first.
     *
     * @param name the symbol name being searched.
     * @param folderPaths the project folders to search (coverage grows to include them).
     * @param cancellationToken cancels a sync this query would start.
     * @returns the candidate paths, or undefined when `name` has no word token (caller falls back).
     */
    public async candidateFiles(
        name: string,
        folderPaths: string[],
        cancellationToken: CancellationToken
    ): Promise<string[] | undefined> {
        const tokens = [...new Set(name.match(WORD_RE) ?? [])];
        if (tokens.length === 0) return undefined;
        await this.ensureFresh(folderPaths, cancellationToken);
        // Case-folded: the game resolves names ignoring case, so a file mentioning `enginesmall`
        // is a candidate when searching `EngineSmall` (the per-file resolution confirms real hits).
        // Longest token first: the rarer the token, the smaller the starting set the later
        // (membership-filtered, cheaper) scans intersect against.
        tokens.sort((a, b) => b.length - a.length);
        let keys: Set<string> | undefined;
        for (const token of tokens) {
            const needle = token.toLowerCase();
            const tokenKeys = new Set<string>();
            for (const key of this.keysMentioning(needle)) {
                if (!keys || keys.has(key)) tokenKeys.add(key);
            }
            keys = tokenKeys;
            if (keys.size === 0) break;
        }
        // Coverage may be broader than this query's folders (see `covered`), so candidates outside
        // the requested set are filtered out here.
        const requested = folderPaths.map(prefixOf);
        const paths: string[] = [];
        for (const key of keys ?? []) {
            const file = this.files.get(key);
            if (!file) continue;
            if (!requested.some((prefix) => key === prefix || key.startsWith(`${prefix}/`))) continue;
            paths.push(file.path);
        }
        return paths;
    }

    /**
     * The keys of every file whose word table holds a word containing `needle`. The word table is
     * scanned in full for it, one substring test per distinct word of the whole game and workspace,
     * and a scan asks the same question once per file that names an id, so the answer is kept
     * until the index changes. The memo holds the union sets themselves, which the caller only
     * reads.
     *
     * @param needle the lower-cased token to look for.
     * @returns the keys of the files mentioning it.
     */
    private keysMentioning(needle: string): Set<string> {
        if (this.mentionMemo.revision !== this.contentRevision) {
            this.mentionMemo = { revision: this.contentRevision, byNeedle: new Map() };
        }
        const remembered = this.mentionMemo.byNeedle.get(needle);
        if (remembered) return remembered;
        const keys = new Set<string>();
        for (const [word, sources] of this.byWord) {
            if (!word.includes(needle)) continue;
            for (const key of sources) keys.add(key);
        }
        if (this.mentionMemo.byNeedle.size >= MENTION_MEMO_CAP) this.mentionMemo.byNeedle.clear();
        this.mentionMemo.byNeedle.set(needle, keys);
        return keys;
    }

    /**
     * The normalized keys of every indexed file under `folderPaths` that reads `word`, meaning the
     * word appears somewhere other than in its own declaration (see {@link wordTablesOf}). Answered
     * from the word table, so it costs no file reads. Matching is case-folded, like the game's own
     * name lookup. The index is not synced first: a caller that needs current disk state calls
     * {@link ensureBuilt} once for the whole batch rather than once per word.
     *
     * @param word the identifier to look for. A name holding a non-identifier character can never be
     * a token and answers with no files.
     * @param folderPaths the project folders to search, as a containment filter over the coverage.
     * @returns the keys of the files that read `word`.
     */
    public filesReading(word: string, folderPaths: string[]): string[] {
        const keys = this.byReadWord.get(word.toLowerCase());
        if (!keys) return [];
        const requested = folderPaths.map(prefixOf);
        const out: string[] = [];
        for (const key of keys) {
            if (requested.some((prefix) => key === prefix || key.startsWith(`${prefix}/`))) out.push(key);
        }
        return out;
    }

    /**
     * Builds or refreshes the index without a query. Used by the startup warm-up so the first
     * find-all-references doesn't pay the one-time read of the whole project.
     *
     * @param folderPaths the project folders to cover.
     * @param cancellationToken cancels the sync.
     * @returns once the index is current.
     */
    public async ensureBuilt(folderPaths: string[], cancellationToken: CancellationToken): Promise<void> {
        await this.ensureFresh(folderPaths, cancellationToken);
    }

    /**
     * Re-reads exactly the watcher-dirtied files, without any walk or stat sweep. A no-op when
     * nothing is dirty, so a caller that only needs the dirtied files reflected (the per-file
     * unused-constant pass over a whole-workspace scan) can afford it per query where a full
     * {@link ensureBuilt} sweep would re-stat the project thousands of times.
     *
     * @param cancellationToken cancels the re-reads.
     * @returns once the dirtied files are current.
     */
    public async syncDirty(cancellationToken: CancellationToken): Promise<void> {
        // A running sync empties the dirty set before its updates land, so wait it out first.
        if (this.syncPromise) await this.syncPromise.catch(() => undefined);
        if (this.dirty.size === 0) return;
        if (!this.syncPromise) {
            this.syncPromise = this.syncDirtyFiles(cancellationToken).finally(() => {
                this.syncPromise = undefined;
            });
        }
        await this.syncPromise;
    }

    /**
     * Brings the index in step with the disk. Concurrent callers share one sync. A folder-set
     * change (multi-root update, tests over different fixtures) drops the old state first.
     *
     * @param folderPaths the project folders to cover.
     * @param cancellationToken forwarded to the sync this call starts.
     * @returns once the index matches the disk.
     */
    private async ensureFresh(folderPaths: string[], cancellationToken: CancellationToken): Promise<void> {
        if (folderPaths.some((folder) => !this.isCovered(prefixOf(folder)))) {
            // Never grow coverage under a running sync. Wait it out, then re-check: a concurrent
            // ensureFresh may have covered the same folders meanwhile.
            if (this.syncPromise) await this.syncPromise.catch(() => undefined);
            let grew = false;
            for (const folder of folderPaths) {
                const prefix = prefixOf(folder);
                if (this.isCovered(prefix)) continue;
                // A broader new folder subsumes narrower covered ones. Drop those so the sweep
                // doesn't walk the same files twice.
                this.covered = this.covered.filter(
                    (entry) => !(entry.prefix === prefix || entry.prefix.startsWith(`${prefix}/`))
                );
                this.covered.push({ folder: uriToFsPath(folder), prefix });
                grew = true;
            }
            if (grew) {
                this.artifactFolders ??= this.covered.map((entry) => entry.folder);
                // The added folders' files are unknown, so the watcher fast path below must not
                // skip the sweep that reads them.
                this.fullSyncDone = false;
            }
        }
        // With a watcher, the full walk+stat sweep runs once; afterwards only the files the
        // watcher dirtied are re-checked. Without one (tests, minimal clients), every query
        // keeps the stateless full sweep so external changes are still picked up. The watcher
        // only covers the workspace folders, so files outside them (the game Data tree) are
        // re-swept on a timer: a Steam update or an external edit of a vanilla file is picked
        // up within the interval instead of never.
        const fullSweepDue = Date.now() - this.lastFullSweepMs > FULL_SWEEP_INTERVAL_MS;
        if (this.watcherDriven && this.fullSyncDone && !fullSweepDue) {
            await this.syncDirty(cancellationToken);
            return;
        }
        if (!this.syncPromise) {
            // The sweep walks the whole covered set (not just this query's folders), so entries of
            // other covered folders stay valid instead of being dropped as unseen.
            const sweepFolders = this.covered.map((entry) => entry.folder);
            this.syncPromise = this.syncWithDisk(sweepFolders, cancellationToken).finally(() => {
                this.syncPromise = undefined;
            });
        }
        await this.syncPromise;
    }

    /**
     * Re-checks exactly the watcher-dirtied files: vanished ones are dropped, changed ones
     * re-read. A file that fails mid-sync stays dirty for the next query.
     *
     * @param cancellationToken cancels the re-reads.
     * @returns once the dirtied files are current.
     */
    private async syncDirtyFiles(cancellationToken: CancellationToken): Promise<void> {
        const paths = [...this.dirty];
        this.dirty.clear();
        const changed: Array<{ key: string; path: string; size: number; mtimeMs: number }> = [];
        for (const path of paths) {
            if (cancellationToken.isCancellationRequested) {
                for (const remaining of paths) this.dirty.add(remaining);
                throw new CancellationError();
            }
            const key = normalizeUri(path);
            try {
                const info = await stat(path);
                const known = this.files.get(key);
                if (!known || known.size !== info.size || known.mtimeMs !== info.mtimeMs) {
                    changed.push({ key, path, size: info.size, mtimeMs: info.mtimeMs });
                }
            } catch {
                this.removeSource(key);
            }
        }
        const metaByPath = new Map(changed.map((entry) => [entry.path, entry]));
        // Files whose new text has not been ingested yet. On cancellation they return to the
        // dirty set (like the pre-read check above does). Otherwise their stale entries would
        // look synced forever, since the dirty set was already cleared.
        const pending = new Set(changed.map((entry) => entry.path));
        for await (const { file, text } of readFilesAhead(changed.map((entry) => entry.path))) {
            if (cancellationToken.isCancellationRequested) {
                for (const remaining of pending) this.dirty.add(remaining);
                throw new CancellationError();
            }
            pending.delete(file);
            const meta = metaByPath.get(file)!;
            if (text === undefined) this.removeSource(meta.key);
            else this.indexText(meta, text);
        }
    }

    /**
     * Walks the folders, stats every `.rules` file, and re-reads exactly the files whose identity
     * (size or mtime) differs from the indexed state: everything on a first run, near nothing on
     * a later query. Files that vanished from disk are dropped.
     *
     * @param folderPaths the project folders to walk.
     * @param cancellationToken cancels the walk and the re-reads.
     * @returns once the index matches the disk.
     */
    private async syncWithDisk(folderPaths: string[], cancellationToken: CancellationToken): Promise<void> {
        const firstBuild = this.files.size === 0;
        const work = async (): Promise<void> => {
            // Seed the words from the persisted cache before the sweep: seeded entries whose
            // size+mtime still match are not re-read, so a warm start stats everything but
            // reads almost nothing. The sweep below validates every seeded entry either way.
            // Entries the project walk already fed are fresher than the cache and are kept.
            if (!this.seedAttempted) {
                this.seedAttempted = true;
                await this.trySeedFromCache(this.artifactFolders ?? folderPaths);
            }
            const feedsBefore = this.unsavedFeeds;
            const onDisk: Array<{ key: string; path: string; size: number; mtimeMs: number }> = [];
            const seen = new Set<string>();
            for (const folder of folderPaths) {
                // The shared startup sweep: inside a sweep window this reuses the walk+stat the
                // cache manifest and stamp diff already paid over the same folders.
                const swept = await sweepRulesFiles(uriToFsPath(folder));
                if (cancellationToken.isCancellationRequested) throw new CancellationError();
                for (const { path, size, mtimeMs } of swept) {
                    const key = normalizeUri(path);
                    if (seen.has(key)) continue;
                    seen.add(key);
                    onDisk.push({ key, path, size, mtimeMs });
                }
            }
            // A file the sweep did not see has vanished only if the sweep looked where it lives. The
            // persisted seed holds every folder the last session covered, workshop included, while
            // the first sweep of a session covers the folders bound so far. Dropping the rest here
            // made every start re-read the whole workshop once the scan grew coverage to it.
            const sweptPrefixes = folderPaths.map(prefixOf);
            const swept = (key: string): boolean =>
                sweptPrefixes.some((prefix) => key === prefix || key.startsWith(`${prefix}/`));
            for (const key of [...this.files.keys()]) {
                if (!seen.has(key) && swept(key)) this.removeSource(key);
            }
            const changed = onDisk.filter(({ key, size, mtimeMs }) => {
                const known = this.files.get(key);
                return !known || known.size !== size || known.mtimeMs !== mtimeMs;
            });
            const metaByPath = new Map(changed.map((entry) => [entry.path, entry]));
            for await (const { file, text } of readFilesAhead(changed.map((entry) => entry.path))) {
                if (cancellationToken.isCancellationRequested) throw new CancellationError();
                const meta = metaByPath.get(file)!;
                if (text === undefined) this.removeSource(meta.key);
                else this.indexText(meta, text);
            }
            this.fullSyncDone = true;
            this.lastFullSweepMs = Date.now();
            // Persist the whole index (game tree plus workspace) so the next server start seeds
            // instead of re-reading everything. Safe for workspace files because every seeded
            // entry is stat-validated above before it is trusted. Only worth rewriting when this
            // sweep re-read anything or unpersisted fed entries exist.
            if (changed.length > 0 || feedsBefore > 0 || firstBuild) {
                // Keyed by the first bind's folder set, so the artifact survives coverage growth
                // (a session that also indexed the workshop saves under the same key the next
                // session's startup seed looks up).
                await this.trySaveCache(this.artifactFolders ?? folderPaths);
                // Feeds that arrived during this sync stay counted for the next save.
                this.unsavedFeeds -= feedsBefore;
            }
        };
        // A build that must read the whole project shows an indexing indicator. Later syncs (and
        // a first sync the project walk already fed) are a quick stat sweep and stay silent.
        if (firstBuild) {
            await CosmoteerWorkspaceService.instance.withIndexingProgress('Indexing mentions', () => work());
        } else {
            await work();
        }
    }

    /**
     * The cache artifact name for a folder set. Keyed by the folders (like the project index
     * cache), so two workspaces over the same game install keep separate word caches instead of
     * overwriting each other's on every save.
     *
     * @param folderPaths the project folders the sync covers.
     * @returns the artifact name.
     */
    private cacheNameFor(folderPaths: string[]): string {
        const folderKey = createHash('sha1')
            .update(
                [...folderPaths]
                    .map((folder) => normalizeUri(folder))
                    .sort()
                    .join('\n')
            )
            .digest('hex')
            .slice(0, 16);
        return `mention-cache-${folderKey}`;
    }

    /**
     * Seeds the index with the persisted words when the cache matches the running build and Data
     * root. Purely an optimization: every seeded entry is still validated by the stat sweep of
     * the sync that follows.
     *
     * @param folderPaths the project folders the sync covers, for the cache identity.
     */
    private async trySeedFromCache(folderPaths: string[]): Promise<void> {
        const dataRoot = CosmoteerWorkspaceService.instance.dataRootPath;
        const buildId = serverBuildId();
        if (!dataRoot || !buildId) return;
        try {
            const raw = await readFile(cacheArtifactPath(dataRoot, this.cacheNameFor(folderPaths)), {
                encoding: 'utf-8',
            });
            const cache = JSON.parse(raw) as MentionCacheFile;
            if (cache.formatVersion !== MENTION_CACHE_FORMAT_VERSION) return;
            if (cache.serverBuildId !== buildId) return;
            if (cache.dataRoot !== dataRoot) return;
            if (!Array.isArray(cache.words)) return;
            const table = cache.words;
            for (const [key, path, size, mtimeMs, wordIds, readWordIds] of cache.files) {
                // An entry the project walk fed is fresher than the persisted one, keep it.
                if (this.files.has(key)) continue;
                const words: string[] = [];
                for (const id of wordIds) {
                    const word = table[id];
                    if (word !== undefined) words.push(word);
                }
                const readWords: string[] = [];
                for (const id of readWordIds ?? []) {
                    const word = table[id];
                    if (word !== undefined) readWords.push(word);
                }
                this.files.set(key, { path, size, mtimeMs, words, readWords });
                MentionIndex.addSources(this.byWord, words, key);
                MentionIndex.addSources(this.byReadWord, readWords, key);
            }
        } catch {
            /* no cache or unreadable, the full read builds it fresh */
        }
    }

    /**
     * Persists the whole index, workspace files included (best-effort, atomic rename). Workspace
     * entries are safe to reuse across sessions because the sweep stat-validates every seeded
     * entry before trusting it, exactly like the game-tree entries.
     *
     * @param folderPaths the project folders the sync covers, for the cache identity.
     */
    private async trySaveCache(folderPaths: string[]): Promise<void> {
        const dataRoot = CosmoteerWorkspaceService.instance.dataRootPath;
        const buildId = serverBuildId();
        if (!dataRoot || !buildId) return;
        const words: string[] = [];
        const idByWord = new Map<string, number>();
        const idOf = (word: string): number => {
            let id = idByWord.get(word);
            if (id === undefined) {
                id = words.length;
                words.push(word);
                idByWord.set(word, id);
            }
            return id;
        };
        const entries: MentionCacheFile['files'] = [];
        for (const [key, file] of this.files) {
            entries.push([key, file.path, file.size, file.mtimeMs, file.words.map(idOf), file.readWords.map(idOf)]);
        }
        if (entries.length === 0) return;
        try {
            const target = cacheArtifactPath(dataRoot, this.cacheNameFor(folderPaths));
            await mkdir(dirname(target), { recursive: true });
            const cache: MentionCacheFile = {
                formatVersion: MENTION_CACHE_FORMAT_VERSION,
                serverBuildId: buildId,
                dataRoot,
                words,
                files: entries,
            };
            const temp = `${target}.${process.pid}.tmp`;
            await writeFile(temp, JSON.stringify(cache), { encoding: 'utf-8' });
            await rename(temp, target);
        } catch {
            /* best-effort cache, never fail a query over it */
        }
    }

    /**
     * (Re)indexes one file's text, replacing whatever that file contributed before.
     *
     * @param meta the file's key, path, and on-disk identity.
     * @param text the file's raw text.
     */
    private indexText(meta: { key: string; path: string; size: number; mtimeMs: number }, text: string): void {
        this.removeSource(meta.key);
        this.contentRevision++;
        // Words are stored lower-cased so candidate matching is case-insensitive like the game's
        // name resolution. The raw text keeps its casing; only this index folds.
        const { words, readWords } = wordTablesOf(text);
        this.files.set(meta.key, {
            path: meta.path,
            size: meta.size,
            mtimeMs: meta.mtimeMs,
            words: Array.from(words),
            readWords: Array.from(readWords),
        });
        MentionIndex.addSources(this.byWord, words, meta.key);
        MentionIndex.addSources(this.byReadWord, readWords, meta.key);
    }

    /**
     * Records one file under each of its words. One lookup per word: a first-ever build inserts
     * millions of pairs, and the look-up-then-insert-then-look-up-again form did three.
     *
     * @param table the word table to add to.
     * @param words the file's words.
     * @param key the file's normalized key.
     */
    private static addSources(table: Map<string, Set<string>>, words: Iterable<string>, key: string): void {
        for (const word of words) {
            let sources = table.get(word);
            if (!sources) {
                sources = new Set();
                table.set(word, sources);
            }
            sources.add(key);
        }
    }

    /**
     * Removes everything a file contributed to the index.
     *
     * @param key the file's normalized key.
     */
    private removeSource(key: string): void {
        const file = this.files.get(key);
        if (file) {
            this.contentRevision++;
            for (const word of file.words) {
                const sources = this.byWord.get(word);
                sources?.delete(key);
                if (sources && sources.size === 0) this.byWord.delete(word);
            }
            for (const word of file.readWords) {
                const sources = this.byReadWord.get(word);
                sources?.delete(key);
                if (sources && sources.size === 0) this.byReadWord.delete(word);
            }
        }
        this.files.delete(key);
    }
}
