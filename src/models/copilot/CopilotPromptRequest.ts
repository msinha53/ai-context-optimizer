import { AIResponse }            from '../orchestrator/AIResponse';
import { CopilotPromptStyle }    from './CopilotPromptStyle';
import { CopilotExportOptions }  from './CopilotExportOptions';
import { LLMTarget }             from './LLMTarget';

/**
 * Input to ICopilotIntegrationService.generate().
 *
 * Consumes existing AIResponse pipeline outputs — never reruns the pipeline.
 */
export interface CopilotPromptRequest {
    /** The full AI pipeline response to transform into a Copilot prompt. */
    readonly aiResponse:     AIResponse;
    /** Controls the depth and focus of the generated prompt. */
    readonly style:          CopilotPromptStyle;
    /** Target LLM for the generated prompt. */
    readonly target:         LLMTarget;
    /** Export options applied when serialising the result. */
    readonly exportOptions:  CopilotExportOptions;
    /**
     * Maximum tokens for the assembled prompt (0 = use target default).
     * Applies on top of the AI pipeline's context budget.
     */
    readonly maxPromptTokens: number;
    /** ISO 8601 timestamp when this request was created. */
    readonly requestedAt:    string;
}
