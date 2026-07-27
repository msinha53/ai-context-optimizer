import { DependencyNodeSummary } from './DependencyNodeSummary';

/**
 * Aggregate graph-topology statistics produced by the Dependency Query Engine.
 * More detailed than DependencyStatistics (which covers node/edge counts);
 * this focuses on structural properties: depth, cycles, and connectivity.
 */
export interface DependencyQueryStatistics {
    /** Mean BFS depth across all source nodes (nodes with no incoming edges). */
    readonly averageGraphDepth:   number;
    /** Maximum BFS depth from any source node. Represents the longest chain. */
    readonly maximumGraphDepth:   number;
    /** Mean total-edge count across all non-isolated nodes. */
    readonly averageConnectivity: number;
    /** Node with the highest combined in+out edge count. */
    readonly mostConnectedNode:   DependencyNodeSummary | null;
    /** Node with the highest number of incoming edges (most widely used). */
    readonly mostReferencedNode:  DependencyNodeSummary | null;
    /** Number of distinct cycles detected in the graph. */
    readonly totalCycles:         number;
    /** Number of nodes with zero edges (neither a dependency nor a dependent). */
    readonly isolatedNodeCount:   number;
}
