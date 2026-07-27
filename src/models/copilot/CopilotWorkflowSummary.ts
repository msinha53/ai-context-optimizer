/**
 * Tracks the lifecycle actions taken on a generated Copilot prompt.
 * Populated incrementally as the user interacts with the result.
 */
export interface CopilotWorkflowSummary {
    /** True once the prompt has been generated successfully. */
    readonly promptGenerated: boolean;
    /** True once the prompt has been copied to the clipboard. */
    readonly promptCopied:    boolean;
    /** True once the prompt has been exported to a file or channel. */
    readonly promptExported:  boolean;
    /** Export format used (null if not yet exported). */
    readonly exportFormat:    string | null;
    /** ISO 8601 timestamp of the most recent workflow action. */
    readonly completedAt:     string;
}
