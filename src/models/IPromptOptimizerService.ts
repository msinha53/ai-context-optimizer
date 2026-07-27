import { OptimizePromptResult } from './OptimizePromptResult';

export interface IPromptOptimizerService {
    optimize(prompt: string): Promise<OptimizePromptResult>;
}
