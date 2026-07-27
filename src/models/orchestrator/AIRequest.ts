import { CandidateFilter, defaultCandidateFilter }               from '../candidates/CandidateFilter';
import { ContextAssemblyOptions, defaultContextAssemblyOptions }  from '../context/ContextAssemblyOptions';
import { TokenBudget }                                            from '../context/ContextBudget';

/**
 * Input contract for IAIRelevanceOrchestrator.run().
 *
 * All fields carry sensible defaults via `defaultAIRequest()`.
 * Callers that need fine-grained control may override individual fields.
 */
export interface AIRequest {
    /** The raw user prompt. */
    readonly prompt:        string;
    /**
     * Maximum tokens for the assembled context package.
     * Defaults to 16 000 (TokenBudget.Budget16K).
     */
    readonly tokenBudget:   number;
    /**
     * Cap on the total merged candidates produced by the candidate pipeline.
     * Default: 100.
     */
    readonly maxCandidates: number;
    /** Candidate scope constraints forwarded to the Candidate Aggregator. */
    readonly filters:       CandidateFilter;
    /** Context-assembly behaviour flags forwarded to ContextAssemblyService. */
    readonly options:       ContextAssemblyOptions;
}

/**
 * Creates a request with all defaults applied.
 *
 * @param prompt      - The user's natural-language prompt.
 * @param tokenBudget - Token ceiling for the assembled context package.
 */
export function defaultAIRequest(
    prompt:      string,
    tokenBudget: number = TokenBudget.Budget16K,
): AIRequest {
    return {
        prompt,
        tokenBudget,
        maxCandidates: 100,
        filters:       defaultCandidateFilter(),
        options:       defaultContextAssemblyOptions(),
    };
}
