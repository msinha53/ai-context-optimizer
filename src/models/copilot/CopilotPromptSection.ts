/**
 * A single discrete section within the assembled Copilot prompt.
 *
 * Each formatter produces one or more sections that are ordered by
 * priority and joined to form the final prompt string.
 */
export interface CopilotPromptSection {
    /** Stable machine-readable identifier (e.g. 'user-prompt', 'smart-context'). */
    readonly id:       string;
    /** Human-readable section heading. */
    readonly title:    string;
    /** Fully rendered section content (ready to include in the prompt). */
    readonly content:  string;
    /** Estimated tokens for this section — Math.ceil(content.length / 4). */
    readonly tokens:   number;
    /** Lower value = earlier position in the final prompt. */
    readonly priority: number;
    /** Whether this section is currently included in the full prompt. */
    readonly included: boolean;
}
