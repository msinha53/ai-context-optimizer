import { DependencyNodeSummary } from './DependencyNodeSummary';

/**
 * A cycle detected in the dependency graph.
 * Nodes are listed in traversal order; the last node has an edge back
 * to the first node, completing the cycle.
 */
export interface DependencyCycle {
    /** Stable identifier derived from a sorted hash of the participating node ids. */
    readonly id:     string;
    /** Nodes that form the cycle, in traversal order. */
    readonly nodes:  DependencyNodeSummary[];
    /** Number of nodes (= number of back-edges) in this cycle. */
    readonly length: number;
}
