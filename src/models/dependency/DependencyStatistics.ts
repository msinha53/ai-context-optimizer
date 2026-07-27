/** A node entry in the top-connected-nodes list. */
export interface DependencyTopNode {
    readonly nodeId:       string;
    readonly label:        string;
    readonly type:         string;
    readonly relativePath: string;
    readonly totalEdges:   number;
}

/**
 * Aggregate statistics computed from a DependencyGraph.
 * Produced by DependencyGraphBuilderService and stored alongside the graph.
 */
export interface DependencyStatistics {
    readonly totalNodes:                 number;
    readonly totalEdges:                 number;
    readonly totalClasses:               number;
    readonly totalInterfaces:            number;
    readonly totalNamespaces:            number;
    readonly totalFiles:                 number;
    readonly totalConfigFiles:           number;
    /** Mean edge count per node (incoming + outgoing), rounded to 2 d.p. */
    readonly averageDependenciesPerNode: number;
    /** Up to 10 nodes with the highest combined in+out edge count. */
    readonly topConnectedNodes:          DependencyTopNode[];
    readonly builtAt:                    string;  // ISO 8601
    readonly elapsedMs:                  number;
}
