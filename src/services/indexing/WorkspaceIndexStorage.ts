import { IndexedFile } from '../../models/indexing/IndexedFile';

/**
 * In-memory store for indexed files keyed by relative path.
 *
 * Responsibilities:
 * - O(1) lookup and upsert by relative path.
 * - Staleness detection for incremental re-indexing.
 *
 * Designed to be extended with a persistent caching layer
 * (e.g. serialise to a workspace-scoped Memento) without
 * changing the service's public interface.
 */
export class WorkspaceIndexStorage {
    private readonly _store = new Map<string, IndexedFile>();

    /** Inserts or replaces the indexed file record. */
    upsert(file: IndexedFile): void {
        this._store.set(file.relativePath, file);
    }

    /** Returns the stored record for the given relative path, or undefined. */
    get(relativePath: string): IndexedFile | undefined {
        return this._store.get(relativePath);
    }

    /** Returns all stored file records. */
    getAll(): IndexedFile[] {
        return Array.from(this._store.values());
    }

    /** Returns true when the given relative path has a stored record. */
    has(relativePath: string): boolean {
        return this._store.has(relativePath);
    }

    /**
     * Returns true when the stored entry is absent or its modifiedAt
     * timestamp differs from the provided value (supports incremental indexing).
     */
    isStale(relativePath: string, modifiedAt: string): boolean {
        const stored = this._store.get(relativePath);
        return !stored || stored.modifiedAt !== modifiedAt;
    }

    /** Removes the record for the given relative path. */
    remove(relativePath: string): void {
        this._store.delete(relativePath);
    }

    /** Clears all stored records. */
    clear(): void {
        this._store.clear();
    }

    /** Total number of stored records. */
    get size(): number {
        return this._store.size;
    }
}
