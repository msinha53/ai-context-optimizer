import { SensitiveMatch }      from './SensitiveMatch';
import { PromptQualityResult } from './PromptQualityResult';
import { OptimizePromptResult } from './OptimizePromptResult';

/**
 * Shared mutable context threaded through each validation step.
 * Steps read relevant fields and write their outputs.
 */
export interface ValidationContext {
    // ── Inputs (set by the pipeline, effectively immutable after creation) ────
    readonly originalPrompt: string;
    readonly applyMasking:   boolean;
    /**
     * Pre-scanned matches from the command's pre-check.
     * - `undefined` → the step performs its own scan.
     * - `[]`        → scanning is disabled; treat as no findings.
     * - `[...]`     → use provided results and skip re-scanning.
     */
    readonly preScan: SensitiveMatch[] | undefined;

    // ── Outputs (populated by steps in execution order) ───────────────────────
    processedPrompt:    string;
    sensitiveMatches:   SensitiveMatch[];
    wasMasked:          boolean;
    qualityBefore:      PromptQualityResult | undefined;
    qualityAfter:       PromptQualityResult | undefined;
    optimizationResult: OptimizePromptResult | undefined;
}

/**
 * Single pluggable validation step.
 *
 * Implement this interface to extend the pipeline without modifying
 * existing step or pipeline code (Open/Closed Principle).
 */
export interface IValidationStep {
    /** Human-readable name used in diagnostics and logging. */
    readonly name: string;
    execute(context: ValidationContext): Promise<void>;
}
