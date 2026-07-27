import { CopilotPromptRequest }  from '../../models/copilot/CopilotPromptRequest';
import { CopilotPromptResult }   from '../../models/copilot/CopilotPromptResult';
import { CopilotPromptStyle }    from '../../models/copilot/CopilotPromptStyle';
import { ICopilotPromptFormatter } from './ICopilotPromptFormatter';

/**
 * Orchestrates all registered ICopilotPromptFormatter implementations and
 * ICopilotExporter implementations to produce a ready-to-use Copilot prompt.
 *
 * Contracts:
 * - MUST NOT rerun any pipeline phase.
 * - MUST NOT modify AIResponse.
 * - MUST accept any valid CopilotPromptRequest without throwing.
 * - MUST fall back to Balanced style if the requested formatter is not registered.
 * - Must never instantiate formatters or exporters directly (OCP).
 */
export interface ICopilotIntegrationService {
    /**
     * Generates a fully formatted Copilot prompt from the existing pipeline output.
     *
     * @param request - All pipeline outputs + style preferences (read-only).
     * @returns       - Fully populated CopilotPromptResult.
     */
    generate(request: CopilotPromptRequest): CopilotPromptResult;

    /**
     * Serialises a CopilotPromptResult in the specified format.
     *
     * @param result - The generated prompt result.
     * @param format - 'markdown' | 'json' | 'plaintext'.
     * @throws {Error} if no exporter is registered for the format.
     */
    exportResult(result: CopilotPromptResult, format: string): string;

    /** Returns all registered export format identifiers. */
    get supportedExportFormats(): string[];

    /** Returns the registered formatter for the given style, or null. */
    getFormatterForStyle(style: CopilotPromptStyle): ICopilotPromptFormatter | null;
}
