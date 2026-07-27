import { CopilotPromptResult } from '../../models/copilot/CopilotPromptResult';

/**
 * Strategy interface for serialising a CopilotPromptResult into a
 * specific output format.
 *
 * Mirrors the existing IContextExporter architecture — new formats are
 * added by implementing this interface and injecting into
 * CopilotIntegrationService. The service never changes for new formats (OCP).
 */
export interface ICopilotExporter {
    /**
     * Stable, case-sensitive format identifier.
     * Examples: 'markdown', 'json', 'plaintext'.
     */
    readonly format: string;

    /**
     * Serialises the prompt result into a string.
     * Must be a pure function — same input always produces same output.
     *
     * @param result - The fully populated Copilot prompt result.
     * @returns A non-null, non-empty string in the target format.
     */
    export(result: CopilotPromptResult): string;
}
