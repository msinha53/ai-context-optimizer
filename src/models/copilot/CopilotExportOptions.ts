import { CopilotPromptStyle } from './CopilotPromptStyle';
import { LLMTarget }          from './LLMTarget';

/**
 * Serialisation options for exporting a CopilotPromptResult.
 */
export interface CopilotExportOptions {
    /** Target output format: 'markdown' | 'json' | 'plaintext'. */
    readonly format:           string;
    /** Prompt style used during generation. */
    readonly style:            CopilotPromptStyle;
    /** Target LLM this export is intended for. */
    readonly target:           LLMTarget;
    /** Maximum tokens to include in the exported prompt. 0 = no limit. */
    readonly maxTokens:        number;
    /** Include pipeline metadata (version, timestamps, statistics). */
    readonly includeMetadata:  boolean;
}
