import { ConfidenceWeights } from '../../../interfaces/intent/IIntentRuleConfigurationProvider';

/**
 * Input bundle for a single confidence calculation.
 */
export interface ConfidenceInput {
    /**
     * True when at least one action verb from the primary intent rule was
     * matched in the prompt. Triggers the 90–100% confidence band.
     */
    readonly actionMatchFound:     boolean;
    /**
     * 0–100 score derived from action keyword matching of the primary intent.
     * Computed as: expCurve(actionMatched) × rule.confidence
     */
    readonly actionMatchScore:     number;
    /** Number of distinct technologies detected. */
    readonly technologyMatchCount: number;
    /**
     * Number of domain keywords matched for the primary intent.
     * Used to compute the domain component of confidence.
     */
    readonly domainMatchCount:     number;
    /** Total meaningful (non-stop-word) keywords in the prompt. */
    readonly totalKeywords:        number;
    /** Fractional weights loaded from configuration. */
    readonly weights:              ConfidenceWeights;
}

/**
 * Calculates the overall intent analysis confidence score.
 *
 * Formula (per spec RC3.4.2.2):
 *   actionPart  = (actionMatchScore / 100)        * weights.actionMatch
 *   domainPart  = min(1, domainMatchCount / 3)    * weights.domainMatch
 *   techPart    = min(1, technologyCount / 3)     * weights.technologyMatch
 *   ctxPart     = min(1, totalKeywords / 5)       * weights.contextBonus
 *
 *   raw = (actionPart + domainPart + techPart + ctxPart) × 100
 *
 * Confidence bands (enforced per spec):
 *   Explicit action verb detected : 90–100%
 *   Domain keywords only           : 40–65%
 *   No clear signals               : 0–39%
 */
export class ConfidenceCalculator {

    calculate(input: ConfidenceInput): number {
        const { weights } = input;

        const actionPart = (input.actionMatchScore  / 100)             * weights.actionMatch;
        const domainPart = Math.min(1, input.domainMatchCount  / 3)    * weights.domainMatch;
        const techPart   = Math.min(1, input.technologyMatchCount / 3) * weights.technologyMatch;
        const ctxPart    = Math.min(1, input.totalKeywords     / 5)    * weights.contextBonus;

        const raw = Math.round((actionPart + domainPart + techPart + ctxPart) * 100);

        // Enforce confidence bands per spec
        if (input.actionMatchFound) {
            // Explicit action verb: 90–100%
            return Math.min(100, Math.max(90, raw));
        }
        if (input.domainMatchCount > 0) {
            // Domain keywords only: 40–65%
            return Math.min(65, Math.max(40, raw));
        }
        return Math.min(100, Math.max(0, raw));
    }
}
