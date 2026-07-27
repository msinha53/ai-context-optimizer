import { ExplanationItem } from '../../models/explainability/ExplanationItem';

/**
 * Simple in-memory cache for ExplanationItem results.
 *
 * Cache key incorporates:
 *  - prompt         : ensures intent changes invalidate the cache
 *  - relativePath   : scopes the entry to a single file
 *  - finalScore     : ensures re-scoring triggers re-explanation
 *  - intentVersion  : ISO 8601 timestamp from IntentAnalysis.analysedAt
 *
 * This cache is intentionally separate from the candidate and context
 * assembly caches — do not merge them.
 */
export class ExplanationCache {

    private readonly _store = new Map<string, ExplanationItem>();

    /** Builds the deterministic cache key. */
    buildKey(
        prompt:        string,
        relativePath:  string,
        finalScore:    number,
        intentVersion: string | null,
    ): string {
        return `${prompt}|${relativePath}|${finalScore.toFixed(4)}|${intentVersion ?? ''}`;
    }

    get(key: string): ExplanationItem | undefined {
        return this._store.get(key);
    }

    set(key: string, item: ExplanationItem): void {
        this._store.set(key, item);
    }

    /** Removes all cached entries. */
    clear(): void {
        this._store.clear();
    }

    get size(): number {
        return this._store.size;
    }
}
