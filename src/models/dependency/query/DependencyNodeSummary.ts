import { DependencyNodeType } from '../DependencyType';

/**
 * Lightweight, serialisable representation of a graph node returned
 * by query operations. Adds computed edge-count metrics that are
 * absent from the raw DependencyNode model.
 */
export interface DependencyNodeSummary {
    readonly id:            string;
    readonly label:         string;
    readonly type:          DependencyNodeType;
    readonly relativePath:  string;
    readonly line?:         number;
    /** Number of edges pointing INTO this node (other nodes that use/import it). */
    readonly incomingEdges: number;
    /** Number of edges going OUT from this node (things this node depends on). */
    readonly outgoingEdges: number;
    /** Sum of incomingEdges + outgoingEdges. */
    readonly totalEdges:    number;
}
