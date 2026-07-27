import { IntentRequest }  from '../../models/intent/IntentRequest';
import { IntentAnalysis } from '../../models/intent/IntentAnalysis';

/**
 * Analyses a user prompt and returns a rich semantic breakdown.
 *
 * Implementations MUST:
 * - Be pure and side-effect-free.
 * - Never throw; return a valid (possibly low-confidence) IntentAnalysis on error.
 * - Reuse the existing keyword extraction service for base tokenisation.
 */
export interface IIntentAnalysisService {
    /**
     * Performs a full rule-based intent analysis on the supplied prompt.
     *
     * @param request - Analysis configuration and the raw user prompt.
     * @returns       - A fully-populated IntentAnalysis; never null.
     */
    analyze(request: IntentRequest): IntentAnalysis;
}
