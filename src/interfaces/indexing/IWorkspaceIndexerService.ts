import { WorkspaceIndex } from '../../models/indexing/WorkspaceIndex';

/**
 * Orchestrates workspace file discovery, parsing, and index construction.
 *
 * Implementations must be asynchronous and must never block the UI thread.
 * Indexing failures on individual files must be logged and swallowed —
 * the overall operation must always complete.
 */
export interface IWorkspaceIndexerService {
    /**
     * Returns the existing index if one has already been built,
     * otherwise triggers a full build and waits for it to complete.
     */
    buildIndex(): Promise<WorkspaceIndex>;

    /** Discards the current index and rebuilds from scratch. */
    rebuildIndex(): Promise<WorkspaceIndex>;

    /** Returns the most recently built index, or null if none exists yet. */
    getIndex(): WorkspaceIndex | null;

    /** Returns true while an indexing operation is currently running. */
    isIndexing(): boolean;

    /**
     * Registers a callback that is invoked every time a new index becomes available.
     * Multiple handlers can be registered; all are called in registration order.
     */
    onIndexReady(handler: (index: WorkspaceIndex) => void): void;
}
