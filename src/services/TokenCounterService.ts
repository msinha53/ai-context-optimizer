import { ITokenCounterService } from '../models/ITokenCounterService';
import { TokenCountResult } from '../models/TokenCountResult';
import { ITokenizer } from '../models/ITokenizer';

export class TokenCounterService implements ITokenCounterService {
    constructor(private readonly tokenizer: ITokenizer) {}

    async countTokens(text: string, modelName?: string): Promise<TokenCountResult> {
        const characterCount = text.length;
        const wordCount = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
        const tokenCount = this.tokenizer.tokenize(text);

        return {
            tokenCount,
            characterCount,
            wordCount,
            modelName: modelName ?? 'simple',
        };
    }
}
