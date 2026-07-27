import { AIRequest }         from '../../models/orchestrator/AIRequest';
import { AIResponse }        from '../../models/orchestrator/AIResponse';
import { CancellationToken } from '../../models/orchestrator/CancellationToken';

/**
 * Coordinates the full AI relevance pipeline.
 *
 * The orchestrator is a pure coordinator — it contains no business logic.
 * It delegates to:
 *   1. IRelevanceScorerService   → keyword extraction
 *   2. ICandidateAggregator      → candidate generation
 *   3. IRelevanceEngine          → relevance ranking
 *   4. IContextAssemblyService   → context assembly
 *
 * Pipeline:
 *   Prompt → Keywords → Candidates → Ranked → Context Package → AIResponse
 *
 * Constraints:
 * - MUST NOT contain ranking algorithms.
 * - MUST NOT contain assembly logic.
 * - MUST NOT access the filesystem.
 * - MUST return a partial AIResponse rather than throw on provider failures.
 */
export interface IAIRelevanceOrchestrator {
    /**
     * Executes the full pipeline synchronously and returns the complete result.
     *
     * @param request           - Pipeline configuration and user prompt.
     * @param cancellationToken - Optional stub for future async cancellation.
     */
    run(request: AIRequest, cancellationToken?: CancellationToken): AIResponse;
}
