import { PipelineValidationRequest } from '../../models/pipeline/PipelineValidationRequest';
import { PipelineValidationResult }  from '../../models/pipeline/PipelineValidationResult';

/**
 * Orchestrates all registered IPipelineStageValidator implementations
 * and produces a complete pipeline validation report.
 *
 * Contracts:
 * - MUST NOT re-run any pipeline phase.
 * - MUST NOT modify any pipeline output.
 * - MUST return a valid PipelineValidationResult even when all validators fail.
 * - MUST accept any non-null PipelineValidationRequest without throwing.
 * - Must never instantiate validators directly (OCP).
 */
export interface IPipelineValidationService {
    /**
     * Runs all registered validators against the provided pipeline outputs
     * and assembles a full diagnostic report.
     *
     * @param request - All phase outputs from the orchestrator (read-only).
     * @returns       - A fully populated PipelineValidationResult.
     */
    validate(request: PipelineValidationRequest): PipelineValidationResult;
}
