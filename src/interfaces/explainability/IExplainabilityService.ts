import { ExplanationRequest } from '../../models/explainability/ExplanationRequest';
import { ExplanationResult }  from '../../models/explainability/ExplanationResult';

/**
 * Explains why each file in the context package was selected.
 *
 * Contracts:
 * - MUST NOT re-score or re-rank candidates.
 * - MUST NOT access the filesystem.
 * - MUST reuse existing intent analysis, dependency data, and relevance scores.
 * - MUST return a valid ExplanationResult even when no providers produce reasons.
 */
export interface IExplainabilityService {
    /**
     * Generates per-file explanations and an aggregate summary for the
     * given context package and its upstream pipeline outputs.
     *
     * @param request - All data from the preceding pipeline phases.
     * @returns       - A fully-populated ExplanationResult; never null.
     */
    explain(request: ExplanationRequest): ExplanationResult;
}
