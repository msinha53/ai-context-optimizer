import { ScoringResult } from '../../models/relevance/ScoringResult';

/**
 * Optional in-memory cache for scored results.
 *
 * Cache key is composed of:
 *   indexVersion  — ISO 8601 timestamp of the current semantic index build
 *   graphVersion  — ISO 8601 timestamp of the current dependency graph build
 *   query         — the raw user query string
 *   relativePath  — the candidate file's relative path
 *
 * The cache is entirely in-memory and intentionally never persisted.
 * It is invalidated by calling clear() or invalidate().
 */
export class RelevanceScoreCache {

    private readonly _store = new Map<string, ScoringResult>();

    // ── Key construction ──────────────────────────────────────────────────────

    private makeKey(
        indexVersion: string | null,
        graphVersion: string | null,
        query:        string,
        relativePath: string,
    ): string {
        return `${indexVersion ?? ''}|${graphVersion ?? ''}|${query}|${relativePath}`;
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /** Returns a cached result, or undefined when not cached. */
    get(
        indexVersion: string | null,
        graphVersion: string | null,
        query:        string,
        relativePath: string,
    ): ScoringResult | undefined {
        return this._store.get(this.makeKey(indexVersion, graphVersion, query, relativePath));
    }

    /** Stores a scored result in the cache. */
    set(
        indexVersion: string | null,
        graphVersion: string | null,
        query:        string,
        relativePath: string,
        result:       ScoringResult,
    ): void {
        this._store.set(this.makeKey(indexVersion, graphVersion, query, relativePath), result);
    }

    /** Returns true when a result is cached for the given key components. */
    has(
        indexVersion: string | null,
        graphVersion: string | null,
        query:        string,
        relativePath: string,
    ): boolean {
        return this._store.has(this.makeKey(indexVersion, graphVersion, query, relativePath));
    }

    /**
     * Removes all cached entries whose keys match the provided versions.
     * Use this when the index or graph is rebuilt to avoid stale results.
     */
    invalidate(indexVersion: string | null, graphVersion: string | null): void {
        const prefix = `${indexVersion ?? ''}|${graphVersion ?? ''}|`;
        for (const key of this._store.keys()) {
            if (key.startsWith(prefix)) {
                this._store.delete(key);
            }
        }
    }

    /** Removes all cached entries. */
    clear(): void {
        this._store.clear();
    }

    /** Returns the number of cached entries. */
    get size(): number {
        return this._store.size;
    }
}
