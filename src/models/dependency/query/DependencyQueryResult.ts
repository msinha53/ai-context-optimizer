import { DependencyNodeSummary } from './DependencyNodeSummary';

/**
 * The result of a dependency or dependent traversal query.
 * Separates direct (depth-1) from indirect (depth > 1) neighbours
 * so callers can present layered information without extra queries.
 */
export interface DependencyQueryResult {
    readonly nodeId:                string;
    /** Summary of the queried node itself; null if the node does not exist. */
    readonly nodeSummary:           DependencyNodeSummary | null;
    /** Nodes reachable in exactly one hop. */
    readonly directDependencies:    DependencyNodeSummary[];
    /** Nodes reachable in two or more hops (transitive, excluding direct). */
    readonly indirectDependencies:  DependencyNodeSummary[];
    readonly totalDirectCount:      number;
    readonly totalIndirectCount:    number;
    /** Maximum BFS depth reached during traversal. */
    readonly maxDepth:              number;
}
