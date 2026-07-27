import { DependencyEdgeType } from '../DependencyType';
import { DependencyNodeSummary } from './DependencyNodeSummary';

/**
 * A directed relationship (edge) between two summarised nodes.
 * Used in path results to describe each step of a traversal.
 */
export interface DependencyRelationship {
    readonly fromNode: DependencyNodeSummary;
    readonly toNode:   DependencyNodeSummary;
    readonly edgeType: DependencyEdgeType;
}
