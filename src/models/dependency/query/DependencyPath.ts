import { DependencyNodeSummary }   from './DependencyNodeSummary';
import { DependencyRelationship }  from './DependencyRelationship';

/**
 * The result of a shortest-path search between two graph nodes.
 * Computed using Breadth-First Search so the returned path is
 * guaranteed to be the shortest directed path in the graph.
 */
export interface DependencyPath {
    readonly sourceId:      string;
    readonly targetId:      string;
    /** Ordered list of nodes from source to target (inclusive). */
    readonly nodes:         DependencyNodeSummary[];
    /** Ordered list of edges connecting consecutive nodes. */
    readonly relationships: DependencyRelationship[];
    /** Number of edges (= nodes.length − 1). Zero when source === target. */
    readonly length:        number;
}
