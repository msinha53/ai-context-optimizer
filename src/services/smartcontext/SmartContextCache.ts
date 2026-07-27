import { SmartContextFile } from '../../models/smartcontext/SmartContextFile';

/**
 * In-memory cache for SmartContextFile results.
 *
 * Cache key encodes everything that could affect the generated content:
 * - prompt           : intent changes invalidate the cache
 * - relativePath     : scopes the entry to a single file
 * - assembledAt      : Context Assembly timestamp (changes when files change)
 * - intentVersion    : IntentAnalysis.analysedAt (changes when intent changes)
 *
 * This cache is intentionally separate from RelevanceScoreCache and
 * ContextAssemblyCache — do not merge them.
 */
export class SmartContextCache {

    private readonly _store = new Map<string, SmartContextFile>();

    /**
     * Builds the deterministic cache key.
     *
     * @param prompt       - User prompt string.
     * @param relativePath - File path relative to workspace root.
     * @param assembledAt  - ContextPackage.assembledAt timestamp.
     * @param intentVersion - IntentAnalysis.analysedAt timestamp (or null).
     */
    buildKey(
        prompt:        string,
        relativePath:  string,
        assembledAt:   string,
        intentVersion: string | null,
    ): string {
        return `${prompt}|${relativePath}|${assembledAt}|${intentVersion ?? ''}`;
    }

    get(key: string): SmartContextFile | undefined {
        return this._store.get(key);
    }

    set(key: string, file: SmartContextFile): void {
        this._store.set(key, file);
    }

    /** Removes all cached entries. */
    clear(): void {
        this._store.clear();
    }

    get size(): number {
        return this._store.size;
    }
}
