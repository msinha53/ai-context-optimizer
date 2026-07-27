import { DependencyNodeSummary } from './DependencyNodeSummary';

/**
 * A detailed impact analysis for a specific node.
 * Answers: "if this symbol changes, what else is affected?"
 */
export interface DependencyImpactReport {
    /** The analysed node; null when the node id was not found in the graph. */
    readonly node:                  DependencyNodeSummary | null;
    /** Nodes this node directly depends on (outgoing depth-1 edges). */
    readonly directDependencies:    DependencyNodeSummary[];
    /** Nodes this node transitively depends on (depth > 1). */
    readonly indirectDependencies:  DependencyNodeSummary[];
    /**
     * Unique relative file paths that transitively depend on this node
     * (i.e. would be affected by a change).
     */
    readonly affectedFiles:         string[];
    /** All nodes that transitively depend on (use/import) this node. */
    readonly affectedSymbols:       DependencyNodeSummary[];
    /** Maximum BFS depth of the outward dependency tree. */
    readonly dependencyDepth:       number;
    /**
     * 0–100 score representing how well-connected this node is relative
     * to the most-connected node in the graph.
     */
    readonly connectivityScore:     number;
}
