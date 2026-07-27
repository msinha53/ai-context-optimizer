/** The category of a node in the dependency graph. */
export type DependencyNodeType =
    | 'Class'
    | 'Interface'
    | 'Method'
    | 'Function'
    | 'Enum'
    | 'Struct'
    | 'Record'
    | 'Namespace'
    | 'File'
    | 'Configuration';

/** The semantics of a directed edge between two nodes. */
export type DependencyEdgeType =
    | 'Imports'
    | 'Uses'
    | 'Implements'
    | 'Extends'
    | 'References'
    | 'Contains'
    | 'Calls'
    | 'Registers'
    | 'DependsOn';
