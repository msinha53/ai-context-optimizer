import { DependencyNodeType } from './DependencyType';

/**
 * A vertex in the dependency graph.
 * Each node represents one meaningful symbol (class, interface, method, etc.)
 * or one file-level entity (File, Configuration).
 */
export interface DependencyNode {
    /**
     * Stable unique identifier.
     * Format: `{type}:{relativePath}:{label}`
     * For external namespace nodes: `Namespace:::{label}`
     */
    readonly id:           string;
    readonly type:         DependencyNodeType;
    /** Human-readable display name (symbol name or file name). */
    readonly label:        string;
    /** Relative workspace path of the file this node originates from. */
    readonly relativePath: string;
    /** 1-based line number within the source file, if determinable. */
    readonly line?:        number;
}
