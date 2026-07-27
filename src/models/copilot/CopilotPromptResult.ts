import { CopilotPromptRequest }    from './CopilotPromptRequest';
import { CopilotPromptSection }    from './CopilotPromptSection';
import { CopilotPromptStatistics } from './CopilotPromptStatistics';
import { CopilotWorkflowSummary }  from './CopilotWorkflowSummary';

/**
 * The complete output of a single ICopilotIntegrationService.generate() call.
 *
 * Immutable snapshot — copy commands and export commands read from this
 * without modifying it.
 */
export interface CopilotPromptResult {
    /** The request that produced this result. */
    readonly request:     CopilotPromptRequest;
    /** Ordered sections that make up the prompt, sorted by priority. */
    readonly sections:    CopilotPromptSection[];
    /** Fully assembled prompt string ready to copy or export. */
    readonly fullPrompt:  string;
    /** Token and size metrics for the generated prompt. */
    readonly statistics:  CopilotPromptStatistics;
    /** Workflow lifecycle tracking (copy, export status). */
    readonly workflow:    CopilotWorkflowSummary;
    /** ISO 8601 timestamp when this result was generated. */
    readonly generatedAt: string;
}
