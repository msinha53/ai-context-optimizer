import { DependencyEdgeType } from './DependencyType';

/**
 * A directed edge between two nodes in the dependency graph.
 * Edges are immutable; rebuild the graph to reflect structural changes.
 */
export interface DependencyEdge {
    /**
     * Stable unique identifier.
     * Format: `{fromId}--{type}-->{toId}`
     */
    readonly id:     string;
    readonly fromId: string;
    readonly toId:   string;
    readonly type:   DependencyEdgeType;
}
