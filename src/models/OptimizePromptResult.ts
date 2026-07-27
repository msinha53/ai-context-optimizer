export interface OptimizePromptResult {
    originalPrompt: string;
    optimizedPrompt: string;
    originalTokenCount: number;
    optimizedTokenCount: number;
    reductionPercentage: number;
    suggestions: string[];
}
