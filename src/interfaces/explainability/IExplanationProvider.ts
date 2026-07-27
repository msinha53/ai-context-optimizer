import { ExplanationCategory } from '../../models/explainability/ExplanationCategory';
import { ExplanationReason }   from '../../models/explainability/ExplanationReason';
import { ScoringResult }       from '../../models/relevance/ScoringResult';
import { IntentAnalysis }      from '../../models/intent/IntentAnalysis';
import { ContextPackage }      from '../../models/context/ContextPackage';
import { EntityAnalysisResult } from '../../models/relevance/EntityMatchResult';

/**
 * Read-only context passed to every IExplanationProvider.explain() call.
 *
 * Contains all upstream pipeline outputs so providers can generate
 * evidence without re-computing any scores.
 */
export interface ExplanationProviderContext {
    /** Original user prompt. */
    readonly prompt:           string;
    /** Intent analysis from Phase 0 (may be null). */
    readonly intentAnalysis:   IntentAnalysis | null;
    /** All ranked candidates from Phase 3, sorted descending by score. */
    readonly allRankedFiles:   ScoringResult[];
    /** Assembled context package from Phase 4. */
    readonly contextPackage:   ContextPackage;
    /** Entity analysis result from Phase 3.5 (RC3.4.2.3).  May be null. */
    readonly entityAnalysis:   EntityAnalysisResult | null;
}

/**
 * A single, focused explanation provider.
 *
 * Each provider explains exactly one type of relevance signal.
 * Providers are injected into ExplainabilityService via the constructor;
 * adding a new provider requires ZERO changes inside ExplainabilityService.
 *
 * Contracts:
 * - MUST NOT re-score or re-rank candidates.
 * - MUST NOT access the filesystem directly.
 * - MUST return an empty array (never throw) on any internal failure.
 * - MUST be stateless with respect to the candidate — all state is in the context.
 */
export interface IExplanationProvider {
    /** Unique identifier used for logging and deduplication. */
    readonly providerId: string;
    /** The explanation category this provider generates reasons for. */
    readonly category:   ExplanationCategory;
    /**
     * Generates zero or more ExplanationReason entries for the given candidate.
     *
     * @param candidate - The scored file being explained.
     * @param context   - Upstream pipeline outputs (immutable).
     */
    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[];
}
