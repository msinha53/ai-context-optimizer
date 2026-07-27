/**
 * Token and size metrics for a generated Copilot prompt.
 * All values are informational — they never modify prompt content.
 */
export interface CopilotPromptStatistics {
    /** Total estimated tokens across all included sections. */
    readonly estimatedTokens:     number;
    /** Total characters in the full prompt. */
    readonly estimatedCharacters: number;
    /** Number of sections included in the prompt. */
    readonly sectionCount:        number;
    /**
     * Token reduction percentage relative to the original full context
     * (contextPackage.summary.estimatedTotalTokens).
     */
    readonly tokenReductionPct:   number;
    /**
     * Percentage of the requested token budget consumed (0–100).
     * 0 if no budget was set.
     */
    readonly budgetUsagePct:      number;
    /** Per-section token estimates, keyed by CopilotPromptSection.id. */
    readonly sectionSizes:        Readonly<Record<string, number>>;
    /** Wall-clock time to generate this prompt in milliseconds. */
    readonly generationMs:        number;
}
