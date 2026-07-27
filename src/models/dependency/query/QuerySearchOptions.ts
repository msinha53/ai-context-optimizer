import { DependencyNodeType } from '../DependencyType';

/**
 * Optional search modifiers for name-based node queries.
 * All options are optional; omitting them applies the defaults
 * (case-insensitive partial match, no type filter).
 */
export interface QuerySearchOptions {
    /**
     * When true the keyword must match the node label exactly
     * (case-insensitive). When false (default) a partial substring
     * match is used.
     */
    exactMatch?:    boolean;
    /**
     * When set, only nodes of the given type are returned.
     * Combines with the name filter using AND logic.
     */
    filterByType?:  DependencyNodeType;
}
