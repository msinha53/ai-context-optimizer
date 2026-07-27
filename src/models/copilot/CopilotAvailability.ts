/**
 * Snapshot of GitHub Copilot Chat extension availability at a point in time.
 *
 * Produced by ICopilotAvailabilityService.checkAvailability().
 * Consumed by the one-click workflow in GenerateCopilotPromptCommand and
 * recorded to the dashboard.
 */
export interface CopilotAvailability {
    /** True when the GitHub Copilot Chat extension is present in the host. */
    readonly installed:    boolean;
    /** True when the extension is installed AND its activation has completed. */
    readonly enabled:      boolean;
    /** Semver version string extracted from the extension manifest, or null. */
    readonly version:      string | null;
    /** The extension identifier that was queried. */
    readonly extensionId:  string;
    /** ISO 8601 timestamp of when this check was performed. */
    readonly checkedAt:    string;
}
