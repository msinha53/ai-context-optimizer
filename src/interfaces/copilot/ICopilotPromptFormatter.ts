import { CopilotPromptStyle }   from '../../models/copilot/CopilotPromptStyle';
import { CopilotPromptSection } from '../../models/copilot/CopilotPromptSection';
import { CopilotPromptRequest } from '../../models/copilot/CopilotPromptRequest';
import { LLMTarget }            from '../../models/copilot/LLMTarget';

/**
 * Transforms a CopilotPromptRequest into an ordered list of prompt sections.
 *
 * Contracts:
 * - MUST NOT rerun any pipeline phase.
 * - MUST NOT modify AIResponse in any way.
 * - MUST return a non-null, non-empty sections array.
 * - MUST handle null pipeline outputs (intentAnalysis, smartContext, etc.) gracefully.
 *
 * Open/Closed Principle:
 * Adding a new prompt style requires implementing this interface and
 * injecting it into CopilotIntegrationService — ZERO changes inside the service.
 */
export interface ICopilotPromptFormatter {
    /** The prompt style this formatter handles. */
    readonly style: CopilotPromptStyle;
    /** LLM targets this formatter produces output for. */
    readonly supportedTargets: LLMTarget[];

    /**
     * Builds the ordered list of prompt sections for the given request.
     *
     * @param request - Full pipeline outputs (read-only).
     * @returns       - Non-empty array of CopilotPromptSection, sorted by priority.
     */
    format(request: CopilotPromptRequest): CopilotPromptSection[];
}
