import { writeFileSync } from 'fs';
import { clearBaseFileCache } from '../../../src/features/refactor/shared-base/base-index';
import { invalidateEffectiveChainCache } from '../../../src/semantics/effective-group';
import { clearNavigationMemo } from '../../../src/semantics/navigate-reference';
import { clearFsCaches } from '../../../src/workspace/fs-cache';

/**
 * Writes a rules file and drops every cache the server drops when a watched file changes. Several
 * writes within one millisecond keep the same timestamp, so a cache keyed on it would otherwise
 * hand the next read the tree of the previous text.
 *
 * @param path the file to write.
 * @param text its new content.
 */
export const writeRules = (path: string, text: string): void => {
    writeFileSync(path, text);
    clearFsCaches();
    clearNavigationMemo();
    invalidateEffectiveChainCache();
    clearBaseFileCache();
};
