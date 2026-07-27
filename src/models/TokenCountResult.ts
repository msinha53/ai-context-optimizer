export interface TokenCountResult {
    tokenCount: number;
    characterCount: number;
    wordCount: number;
    estimatedCost?: number;
    modelName?: string;
}
