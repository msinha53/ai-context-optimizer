import { SensitiveMatch }      from './SensitiveMatch';
import { PromptQualityResult } from './PromptQualityResult';
import { OptimizePromptResult } from './OptimizePromptResult';

export interface ValidationReport {
    originalPrompt:     string;
    /** Prompt after optional masking (equals originalPrompt when wasMasked is false). */
    processedPrompt:    string;
    optimizedPrompt:    string;
    sensitiveMatches:   SensitiveMatch[];
    wasMasked:          boolean;
    qualityBefore:      PromptQualityResult;
    qualityAfter:       PromptQualityResult;
    optimizationResult: OptimizePromptResult;
    timestamp:          string;
}
