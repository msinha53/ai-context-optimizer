import { FileRole } from '../relevance/FileRole';

/**
 * Structural section that a file belongs to within a context package.
 * Sections are rendered in the order declared below.
 */
export type ContextSectionType =
    | 'primary'
    | 'direct-dependency'
    | 'interface'
    | 'implementation'
    | 'configuration'
    | 'shared-model'
    | 'supporting';

/** Summary produced for oversized files instead of including them in full. */
export interface ContextFileSummary {
    readonly fileName:        string;
    /** Class and interface names defined in the file. */
    readonly classes:         string[];
    /** Public method and function names. */
    readonly methods:         string[];
    /** Heuristic one-liner describing the file's purpose. */
    readonly purpose:         string;
    /** Number of direct dependency edges from this file in the graph. */
    readonly dependencyCount: number;
}

/**
 * A single file within a context package, enriched with metadata
 * and an optional summary for oversized content.
 */
export interface ContextFile {
    readonly relativePath:     string;
    readonly fileName:         string;
    readonly language:         string;
    /** Estimated token cost charged against the budget. */
    readonly estimatedTokens:  number;
    /** Original estimated token count before any summary compression. */
    readonly originalEstimatedTokens: number;
    /** Section category this file belongs to. */
    readonly inclusionReason:  ContextSectionType;
    /** Relevance score 0–100 from the scoring engine. */
    readonly relevanceScore:   number;
    /** Confidence 0–100 from the scoring engine. */
    readonly confidence:       number;
    readonly symbolCount:      number;
    readonly lineCount:        number;
    /** Pre-defined sort priority (lower = earlier in output). */
    readonly sectionIndex:     number;
    /** Top symbol names (classes, interfaces, methods) from the index. */
    readonly symbols:          string[];
    /** IDs of dependency graph nodes this file directly imports. */
    readonly dependsOn:        string[];
    /** True when the file was too large and a summary was used. */
    readonly isSummarized:     boolean;
    /** Present when `isSummarized` is true. */
    readonly summary?:         ContextFileSummary;
    /**
     * Structural role assigned by RoleClassifier during dependency-aware
     * re-ranking (Phase 3.7).  Null when Phase 3.7 did not run (non-SingleClass scope).
     */
    readonly fileRole?:        FileRole;
}
