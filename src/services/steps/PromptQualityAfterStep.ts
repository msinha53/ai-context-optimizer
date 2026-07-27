import { IValidationStep, ValidationContext } from '../../models/IValidationStep';
import { IPromptQualityAnalyzerService }      from '../../models/IPromptQualityAnalyzerService';

/**
 * Step 4 — Analyses the quality of the optimized prompt to show the
 * before/after quality improvement.
 * Skipped gracefully if the optimization step did not produce a result.
 */
export class PromptQualityAfterStep implements IValidationStep {
    readonly name = 'QualityAnalysisAfter';

    constructor(private readonly analyzer: IPromptQualityAnalyzerService) {}

    async execute(context: ValidationContext): Promise<void> {
        if (!context.optimizationResult) { return; }
        context.qualityAfter = this.analyzer.analyze(context.optimizationResult.optimizedPrompt);
    }
}
