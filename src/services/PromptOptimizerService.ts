import { IPromptOptimizerService } from '../models/IPromptOptimizerService';
import { OptimizePromptResult } from '../models/OptimizePromptResult';
import { ITokenCounterService } from '../models/ITokenCounterService';
import { IPromptOptimizer } from '../models/IPromptOptimizer';

export class PromptOptimizerService implements IPromptOptimizerService {
    constructor(
        private readonly promptOptimizer: IPromptOptimizer,
        private readonly tokenCounter: ITokenCounterService
    ) {}

    async optimize(prompt: string): Promise<OptimizePromptResult> {
        const originalResult = await this.tokenCounter.countTokens(prompt);

        const { optimizedText, appliedRules } = this.promptOptimizer.optimize(prompt);

        const optimizedResult = await this.tokenCounter.countTokens(optimizedText);

        const reductionPercentage =
            originalResult.tokenCount > 0
                ? Math.round(
                      ((originalResult.tokenCount - optimizedResult.tokenCount) /
                          originalResult.tokenCount) *
                          100
                  )
                : 0;

        return {
            originalPrompt: prompt,
            optimizedPrompt: optimizedText,
            originalTokenCount: originalResult.tokenCount,
            optimizedTokenCount: optimizedResult.tokenCount,
            reductionPercentage,
            suggestions: appliedRules,
        };
    }
}
