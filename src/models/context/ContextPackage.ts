import { ContextSection }    from './ContextSection';
import { ContextBudget }     from './ContextBudget';
import { ContextSummary }    from './ContextSummary';
import { ContextAssemblyStatistics } from './ContextAssemblyStatistics';

/**
 * The fully assembled AI context package.
 *
 * Contains all sections of files, budget accounting, statistics, and the
 * metadata needed to cache and reproduce the package.
 */
export interface ContextPackage {
    /** The original user prompt this package was assembled for. */
    readonly prompt:       string;
    /** Ordered list of file sections (primary → supporting). */
    readonly sections:     ContextSection[];
    /** Resolved budget used during assembly. */
    readonly budget:       ContextBudget;
    /** High-level coverage and exclusion summary. */
    readonly summary:      ContextSummary;
    /** Detailed per-section file counts. */
    readonly statistics:   ContextAssemblyStatistics;
    /** ISO 8601 timestamp of when this package was assembled. */
    readonly assembledAt:  string;
    /** Time taken to assemble this package in milliseconds. */
    readonly elapsedMs:    number;
    /** Semantic index build timestamp used during assembly (for cache validation). */
    readonly indexVersion: string | null;
    /** Dependency graph build timestamp used during assembly (for cache validation). */
    readonly graphVersion: string | null;
}
