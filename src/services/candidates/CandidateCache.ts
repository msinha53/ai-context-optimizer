import { CandidateProviderResult } from '../../models/candidates/CandidateProviderResult';
import { CandidateRequest }        from '../../models/candidates/CandidateRequest';
import { CandidateFilter }         from '../../models/candidates/CandidateFilter';

/**
 * In-memory LRU cache for per-provider CandidateProviderResult objects.
 *
 * Cache key encodes:
 *   indexVersion + graphVersion + providerName + prompt + filter options
 *
 * A cache miss for any key component forces a fresh provider execution.
 * The cache is shared across all providers via the CandidateAggregator.
 */
export class CandidateCache {

    private readonly _store    = new Map<string, CandidateProviderResult>();
    private readonly _maxEntries: number;

    constructor(maxEntries: number = 64) {
        this._maxEntries = Math.max(1, maxEntries);
    }

    makeKey(providerName: string, request: CandidateRequest): string {
        const f    = request.filters;
        const opts = [
            f.languages?.join(',')           ?? '',
            f.extensions?.join(',')          ?? '',
            f.folderPaths?.join(',')         ?? '',
            f.namespaces?.join(',')          ?? '',
            f.nodeTypes?.join(',')           ?? '',
            String(f.maxResultsPerProvider   ?? ''),
        ].join('|');

        return [
            request.indexVersion  ?? '',
            request.graphVersion  ?? '',
            providerName,
            request.prompt,
            opts,
        ].join('\x00');
    }

    get(key: string): CandidateProviderResult | undefined {
        return this._store.get(key);
    }

    set(key: string, result: CandidateProviderResult): void {
        if (!this._store.has(key) && this._store.size >= this._maxEntries) {
            const oldest = this._store.keys().next().value;
            if (oldest !== undefined) { this._store.delete(oldest); }
        }
        this._store.set(key, result);
    }

    has(key: string): boolean {
        return this._store.has(key);
    }

    clear(): void {
        this._store.clear();
    }

    get size(): number {
        return this._store.size;
    }
}
