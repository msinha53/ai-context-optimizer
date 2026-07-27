import { ContextPackage }  from '../../models/context/ContextPackage';
import { ContextRequest }  from '../../models/context/ContextRequest';

/**
 * In-memory LRU-style cache for assembled context packages.
 *
 * Cache key encodes: indexVersion + graphVersion + prompt +
 * maxTokens + assembly option flags.  Any change to input data
 * produces a different key, ensuring stale packages are never returned.
 */
export class ContextAssemblyCache {

    private readonly _store = new Map<string, ContextPackage>();
    private readonly _maxEntries: number;

    constructor(maxEntries: number = 32) {
        this._maxEntries = Math.max(1, maxEntries);
    }

    makeKey(request: ContextRequest): string {
        const o = request.options;
        const opts = [
            o.includeComments        ? '1' : '0',
            o.includeImports         ? '1' : '0',
            o.includeTests           ? '1' : '0',
            o.includeGeneratedCode   ? '1' : '0',
            o.preferSummaries        ? '1' : '0',
            o.oversizedFileThreshold,
            o.maxFiles,
        ].join('|');
        return [
            request.indexVersion  ?? '',
            request.graphVersion  ?? '',
            request.budget.maxTokens,
            request.prompt,
            opts,
        ].join('\x00');
    }

    get(key: string): ContextPackage | undefined {
        return this._store.get(key);
    }

    set(key: string, pkg: ContextPackage): void {
        // Evict oldest entry when capacity is reached
        if (!this._store.has(key) && this._store.size >= this._maxEntries) {
            const oldest = this._store.keys().next().value;
            if (oldest !== undefined) {
                this._store.delete(oldest);
            }
        }
        this._store.set(key, pkg);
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
