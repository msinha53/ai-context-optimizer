import { PromptQualityResult } from './PromptQualityResult';

export interface IPromptQualityAnalyzerService {
    analyze(prompt: string): PromptQualityResult;
}
