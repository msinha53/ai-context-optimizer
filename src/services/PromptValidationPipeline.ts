import { IPromptValidationPipeline }        from '../models/IPromptValidationPipeline';
import { IValidationStep, ValidationContext } from '../models/IValidationStep';
import { SensitiveMatch }                   from '../models/SensitiveMatch';
import { ValidationReport }                 from '../models/ValidationReport';
import { PromptQualityResult, ComplexityLevel, ScoreBreakdownItem } from '../models/PromptQualityResult';

/** Empty quality result used when a quality step was skipped. */
const EMPTY_QUALITY: PromptQualityResult = {
    score:                    0,
    scoreBreakdown:           [],
    issues:                   [],
    suggestions:              [],
    strengths:                [],
    complexity:               'low' as ComplexityLevel,
    estimatedAiUnderstanding: 0,
};

/**
 * Orchestrates prompt validation by executing a configurable list of
 * IValidationStep implementations in sequence.
 *
 * New steps can be added by injecting them via the constructor without
 * modifying this class (Open/Closed Principle).
 */
export class PromptValidationPipeline implements IPromptValidationPipeline {
    constructor(private readonly steps: IValidationStep[]) {}

    async run(
        prompt:       string,
        applyMasking: boolean,
        preScan?:     SensitiveMatch[],
    ): Promise<ValidationReport> {
        const context: ValidationContext = {
            originalPrompt:    prompt,
            applyMasking,
            preScan,
            processedPrompt:   prompt,
            sensitiveMatches:  [],
            wasMasked:         false,
            qualityBefore:     undefined,
            qualityAfter:      undefined,
            optimizationResult: undefined,
        };

        for (const step of this.steps) {
            await step.execute(context);
        }

        if (!context.optimizationResult) {
            throw new Error('Validation pipeline: optimization step produced no result.');
        }

        return {
            originalPrompt:     context.originalPrompt,
            processedPrompt:    context.processedPrompt,
            optimizedPrompt:    context.optimizationResult.optimizedPrompt,
            sensitiveMatches:   context.sensitiveMatches,
            wasMasked:          context.wasMasked,
            qualityBefore:      context.qualityBefore  ?? { ...EMPTY_QUALITY },
            qualityAfter:       context.qualityAfter   ?? { ...EMPTY_QUALITY },
            optimizationResult: context.optimizationResult,
            timestamp:          new Date().toISOString(),
        };
    }
}
