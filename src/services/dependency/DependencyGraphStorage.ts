import { DependencyGraph }      from '../../models/dependency/DependencyGraph';
import { DependencyStatistics } from '../../models/dependency/DependencyStatistics';

/**
 * Stores the current dependency graph and its precomputed statistics.
 *
 * Separated from DependencyGraphBuilderService to allow future incremental
 * updates (add/remove/update individual nodes) without a full rebuild.
 *
 * All mutations are intentionally package-private to the dependency layer.
 * External consumers should read via IDependencyGraphService.
 */
export class DependencyGraphStorage {
    private _graph: DependencyGraph      | null = null;
    private _stats: DependencyStatistics | null = null;

    /** Stores a newly built graph alongside its statistics. */
    store(graph: DependencyGraph, stats: DependencyStatistics): void {
        this._graph = graph;
        this._stats = stats;
    }

    /** Returns the stored graph, or null. */
    getGraph(): DependencyGraph | null {
        return this._graph;
    }

    /** Returns the stored statistics, or null. */
    getStatistics(): DependencyStatistics | null {
        return this._stats;
    }

    /** Returns true when a graph has been stored. */
    isAvailable(): boolean {
        return this._graph !== null;
    }

    /** Clears the stored graph and statistics. */
    clear(): void {
        this._graph = null;
        this._stats = null;
    }
}
