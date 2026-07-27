import { SmartContextRequest } from '../../models/smartcontext/SmartContextRequest';
import { SmartContextResult }  from '../../models/smartcontext/SmartContextResult';

/**
 * Transforms the context package from the Assembly phase into compact,
 * AI-optimised structured summaries.
 *
 * Contracts:
 * - MUST NOT re-score or re-rank candidates.
 * - MUST NOT access the filesystem.
 * - MUST reuse all upstream pipeline outputs (intent, ranking, context).
 * - MUST return a valid SmartContextResult even when all generators produce
 *   no output (e.g. when the workspace index is empty).
 * - Quality scores are INFORMATIONAL — they must not influence ranking.
 *
 * Open/Closed Principle:
 * The service must never instantiate generators directly.
 * Adding new generators requires ZERO modifications to this service.
 */
export interface ISmartContextGenerationService {
    /**
     * Generates compact, AI-ready context representations for all files
     * in the given context package.
     *
     * @param request - All pipeline outputs from Phases 0–4.
     * @returns       - A fully-populated SmartContextResult; never null.
     */
    generate(request: SmartContextRequest): SmartContextResult;
}
