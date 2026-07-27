import { ScoringResult }         from '../relevance/ScoringResult';
import { ContextBudget }         from './ContextBudget';
import { ContextAssemblyOptions } from './ContextAssemblyOptions';

/**
 * Input contract for IContextAssemblyService.assemble().
 *
 * The caller is responsible for providing pre-ranked candidates.
 * The assembly service is responsible only for budgeting, sectioning,
 * deduplication, and packaging — never for scoring or file I/O.
 */
export interface ContextRequest {
    /** The user's natural-language prompt. */
    readonly prompt:            string;
    /**
     * Candidates pre-scored and sorted descending by relevance.
     * Produced by IRelevanceEngine.score().
     */
    readonly rankedCandidates:  ScoringResult[];
    /** Token budget resolved before calling assemble(). */
    readonly budget:            ContextBudget;
    /** Assembly behaviour flags. */
    readonly options:           ContextAssemblyOptions;
    /** ISO 8601 timestamp of the current semantic index build (for caching). */
    readonly indexVersion:      string | null;
    /** ISO 8601 timestamp of the current dependency graph build (for caching). */
    readonly graphVersion:      string | null;
}
