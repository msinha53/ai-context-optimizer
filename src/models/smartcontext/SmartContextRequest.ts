import { ContextBudget }   from '../context/ContextBudget';
import { ContextPackage }  from '../context/ContextPackage';
import { IntentAnalysis }  from '../intent/IntentAnalysis';
import { ScoringResult }   from '../relevance/ScoringResult';

/**
 * Input contract for ISmartContextGenerationService.generate().
 *
 * All pipeline outputs from Phases 0–4 are forwarded here so generators
 * can consume intent, ranking, and context data without recomputing anything.
 */
export interface SmartContextRequest {
    /** Original user prompt. */
    readonly prompt:           string;
    /** Full intent analysis from Phase 0. Null only when phase 0 failed. */
    readonly intentAnalysis:   IntentAnalysis | null;
    /** All ranked candidates from Phase 3, sorted descending by finalScore. */
    readonly rankedCandidates: ScoringResult[];
    /** Assembled context package from Phase 4. */
    readonly contextPackage:   ContextPackage;
    /** Resolved token budget from Phase 4. */
    readonly budget:           ContextBudget;
    /**
     * Maximum number of files to process.
     * Defaults to all files included in contextPackage.
     */
    readonly topN?:            number;
}
