/**
 * Prompt-optimization abstraction.
 * Replace RuleBasedPromptOptimizer with an AI-powered implementation
 * in a future sprint without changing any service code.
 */
export interface PromptOptimizationResult {
    optimizedText: string;
    appliedRules: string[];
}

export interface IPromptOptimizer {
    optimize(text: string): PromptOptimizationResult;
}
