import { TokenCountResult } from './TokenCountResult';

export interface ITokenCounterService {
    countTokens(text: string, modelName?: string): Promise<TokenCountResult>;
}
