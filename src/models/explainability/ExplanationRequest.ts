import { IntentAnalysis }  from '../intent/IntentAnalysis';
import { ScoringResult }  from '../relevance/ScoringResult';
import { ContextPackage } from '../context/ContextPackage';
import { EntityAnalysisResult } from '../relevance/EntityMatchResult';

/**
 * Input to IExplainabilityService.explain().
 *
 * All data is sourced from the preceding pipeline phases;
 * the explainability engine never re-scores or re-analyses.
 */
export interface ExplanationRequest {
    /** Original user prompt. */
    readonly prompt:           string;
    /** Intent analysis from Phase 0 of the orchestrator (may be null). */
    readonly intentAnalysis:   IntentAnalysis | null;
    /** Scored and sorted candidates from Phase 3 (Relevance Ranking). */
    readonly rankedCandidates: ScoringResult[];
    /** Assembled context package from Phase 4. */
    readonly contextPackage:   ContextPackage;
    /**
     * Entity analysis result from Phase 3.5.  When provided, explanation
     * providers can surface entity-match or not-found reasons.
     */
    readonly entityAnalysis?:  EntityAnalysisResult | null;
    /**
     * How many top-ranked files to explain.
     * Defaults to the number of files included in contextPackage.
     */
    readonly topN?:            number;
}
