import { DependencyGraph }      from '../../models/dependency/DependencyGraph';
import { DependencyStatistics } from '../../models/dependency/DependencyStatistics';

/**
 * Builds and vends the workspace dependency graph.
 *
 * Constraints:
 * - MUST NOT access the file system.
 * - MUST NOT parse source files.
 * - Reads only from the workspace semantic index via IWorkspaceQueryService.
 * - File-level errors must be swallowed; the build always produces a result.
 */
export interface IDependencyGraphService {
    /**
     * Returns the existing graph if one is already stored; otherwise triggers
     * a full build. Resolves when the graph is ready.
     */
    buildGraph(): Promise<DependencyGraph>;

    /** Discards the current graph and rebuilds entirely from the current index. */
    rebuildGraph(): Promise<DependencyGraph>;

    /** Returns the most recently built graph, or null if none has been built. */
    getGraph(): DependencyGraph | null;

    /** Returns true while a build is in progress. */
    isBuilding(): boolean;

    /**
     * Returns statistics for the current graph, or null if no graph exists.
     * Statistics are computed during the build pass and cached.
     */
    getStatistics(): DependencyStatistics | null;

    /**
     * Registers a callback invoked every time a new graph becomes available.
     * Multiple handlers can be registered; all are called in registration order.
     */
    onGraphReady(handler: (graph: DependencyGraph) => void): void;
}
