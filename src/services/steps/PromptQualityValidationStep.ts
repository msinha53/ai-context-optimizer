import { IValidationStep, ValidationContext } from '../../models/IValidationStep';
import { IPromptQualityAnalyzerService }      from '../../models/IPromptQualityAnalyzerService';

/**
 * Step 2 — Analyses the quality of the processed (possibly masked) prompt
 * before it is optimized.
 */
export class PromptQualityValidationStep implements IValidationStep {
    readonly name = 'QualityAnalysisBefore';

    constructor(private readonly analyzer: IPromptQualityAnalyzerService) {}

    async execute(context: ValidationContext): Promise<void> {
        context.qualityBefore = this.analyzer.analyze(context.processedPrompt);
    }
}
