import { FileRole } from '../relevance/FileRole';

/**
 * A single node in the rendered dependency chain tree.
 */
export interface DependencyChainNode {
    /** Display name of the symbol / file stem. */
    readonly name:         string;
    /** Workspace-relative path of the file. */
    readonly relativePath: string;
    /** Structural role inferred by RoleClassifier. */
    readonly role:         FileRole;
}

/**
 * A compact depth-1 dependency tree rooted at the primary entity.
 *
 * Built by DependencyAwareRanker when scope == SingleClass.
 * Rendered as the "## Dependency Chain" section in the Copilot prompt.
 *
 * Constraints:
 *  - Maximum depth:  1 (direct dependencies only).
 *  - Maximum nodes:  8 (chain entries, excluding the root).
 *  - Available only when the dependency graph has been built.
 */
export interface DependencyChainResult {
    /** Display name of the root entity (e.g. "WorkspaceIndexerService"). */
    readonly root:        string;
    /** Workspace-relative path of the root entity file. */
    readonly rootPath:    string;
    /** Direct dependency nodes, ordered by FILE_ROLE_PRIORITY then name. */
    readonly nodes:       DependencyChainNode[];
    /** False when no dependency graph exists or no primary entity was found. */
    readonly isAvailable: boolean;
}
