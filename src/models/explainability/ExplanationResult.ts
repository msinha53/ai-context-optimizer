import { ExplanationRequest }    from './ExplanationRequest';
import { ExplanationItem }       from './ExplanationItem';
import { ExplanationSummary }    from './ExplanationSummary';
import { ExplanationStatistics } from './ExplanationStatistics';

/**
 * The complete output of a single IExplainabilityService.explain() call.
 */
export interface ExplanationResult {
    /** The original request that produced this result. */
    readonly request:     ExplanationRequest;
    /**
     * Per-file explanations sorted in the same order as the input
     * rankedCandidates (descending by relevance score).
     */
    readonly items:       ExplanationItem[];
    /** Aggregate summary across all explained files. */
    readonly summary:     ExplanationSummary;
    /** Performance and volume statistics. */
    readonly statistics:  ExplanationStatistics;
    /** ISO 8601 timestamp when the explanation was generated. */
    readonly generatedAt: string;
}
