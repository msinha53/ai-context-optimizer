import { DependencyNodeType }         from '../../../models/dependency/DependencyType';
import { DependencyNodeSummary }       from '../../../models/dependency/query/DependencyNodeSummary';
import { DependencyRelationship }      from '../../../models/dependency/query/DependencyRelationship';
import { DependencyPath }              from '../../../models/dependency/query/DependencyPath';
import { DependencyQueryResult }       from '../../../models/dependency/query/DependencyQueryResult';
import { DependencyCycle }             from '../../../models/dependency/query/DependencyCycle';
import { DependencyImpactReport }      from '../../../models/dependency/query/DependencyImpactReport';
import { DependencyQueryStatistics }   from '../../../models/dependency/query/DependencyQueryStatistics';
import { QuerySearchOptions }          from '../../../models/dependency/query/QuerySearchOptions';

// Re-export for consumer convenience
export type {
    DependencyNodeSummary,
    DependencyRelationship,
    DependencyPath,
    DependencyQueryResult,
    DependencyCycle,
    DependencyImpactReport,
    DependencyQueryStatistics,
    QuerySearchOptions,
};

/**
 * Read-only query API over the in-memory dependency graph.
 *
 * Constraints:
 * - MUST NOT modify the graph.
 * - MUST NOT trigger a graph rebuild.
 * - MUST NOT access the filesystem.
 * - Returns empty collections (never throws) when the graph is absent.
 */
export interface IDependencyQueryService {
    // ── Direct traversal ─────────────────────────────────────────────────────

    /**
     * Returns both direct and indirect nodes that the given node depends on
     * (following outgoing edges transitively).
     */
    findDependencies(nodeId: string): DependencyQueryResult;

    /**
     * Returns both direct and indirect nodes that depend on the given node
     * (following incoming edges transitively).
     */
    findDependents(nodeId: string): DependencyQueryResult;

    /** Returns only depth-1 outgoing neighbours. */
    findDirectDependencies(nodeId: string): DependencyNodeSummary[];

    /** Returns all transitive outgoing neighbours beyond depth 1. */
    findIndirectDependencies(nodeId: string): DependencyNodeSummary[];

    // ── Path finding ─────────────────────────────────────────────────────────

    /**
     * Finds the shortest directed path between two nodes using BFS.
     * Returns null when no path exists.
     */
    findShortestPath(sourceNodeId: string, targetNodeId: string): DependencyPath | null;

    // ── Graph analysis ────────────────────────────────────────────────────────

    /** Detects all cycles in the graph. Results are cached per graph build. */
    findCycles(): DependencyCycle[];

    /** Returns up to `limit` nodes with the highest combined edge count. */
    findMostConnectedNodes(limit: number): DependencyNodeSummary[];

    /** Returns up to `limit` connected nodes with the lowest combined edge count. */
    findLeastConnectedNodes(limit: number): DependencyNodeSummary[];

    /** Returns nodes with no incoming or outgoing edges. */
    findIsolatedNodes(): DependencyNodeSummary[];

    // ── Filtering ─────────────────────────────────────────────────────────────

    /** Returns all nodes matching the given type. */
    findNodesByType(type: DependencyNodeType): DependencyNodeSummary[];

    /**
     * Returns nodes whose label matches the keyword.
     * Case-insensitive, partial match by default.
     * Pass `options.exactMatch = true` for an exact match.
     * Pass `options.filterByType` to scope results to a specific node type.
     */
    findNodesByName(keyword: string, options?: QuerySearchOptions): DependencyNodeSummary[];

    /** Returns all Namespace nodes (convenience wrapper). */
    findNamespaces(): DependencyNodeSummary[];

    /** Returns all Configuration nodes (convenience wrapper). */
    findConfigurationNodes(): DependencyNodeSummary[];

    // ── Impact analysis ───────────────────────────────────────────────────────

    /**
     * Produces a full impact report for the given node:
     * its own dependencies, and all symbols/files that would be affected
     * if the node changed.
     */
    generateImpactReport(nodeId: string): DependencyImpactReport;

    // ── Statistics ────────────────────────────────────────────────────────────

    /**
     * Returns aggregate topology statistics for the current graph.
     * Expensive properties (depth, cycles) are cached per graph build.
     */
    getQueryStatistics(): DependencyQueryStatistics;
}
