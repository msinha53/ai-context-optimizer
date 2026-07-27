import { PipelineStage }           from '../../models/pipeline/PipelineStage';
import { PipelineStageResult }     from '../../models/pipeline/PipelineStageResult';
import { PipelineValidationRequest } from '../../models/pipeline/PipelineValidationRequest';

/**
 * A single-stage read-only validator.
 *
 * Contracts:
 * - MUST NOT re-run any pipeline phase.
 * - MUST NOT modify pipeline output.
 * - MUST return a valid PipelineStageResult even on unexpected input.
 * - MUST return an empty issues array (never throw) on internal failure.
 *
 * Open/Closed Principle:
 * Adding a new stage validator requires injecting it into
 * PipelineValidationService via the constructor array —
 * ZERO modifications inside PipelineValidationService.
 */
export interface IPipelineStageValidator {
    /** Stage this validator targets. */
    readonly stage:   PipelineStage;
    /** Validator version string for audit and diagnostics. */
    readonly version: string;
    /**
     * Validates the given stage within the context of the full pipeline run.
     *
     * @param request - All pipeline outputs and phase timings (read-only).
     * @returns       - A fully populated PipelineStageResult.
     */
    validate(request: PipelineValidationRequest): PipelineStageResult;
}
