import { IValidationStep, ValidationContext } from '../../models/IValidationStep';
import { IPromptOptimizerService }            from '../../models/IPromptOptimizerService';

/**
 * Step 3 — Optimizes the processed prompt (removes filler phrases, normalizes
 * whitespace, etc.) and stores the result for subsequent steps.
 */
export class PromptOptimizationStep implements IValidationStep {
    readonly name = 'PromptOptimization';

    constructor(private readonly optimizer: IPromptOptimizerService) {}

    async execute(context: ValidationContext): Promise<void> {
        context.optimizationResult = await this.optimizer.optimize(context.processedPrompt);
    }
}
