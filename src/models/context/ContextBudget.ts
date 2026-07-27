/**
 * Preset token budget sizes for AI context packages.
 *
 * Numeric values represent the maximum token count for the full context
 * (including the user prompt).  The engine reserves a portion for the
 * prompt and makes the remainder available for file content.
 */
export enum TokenBudget {
    Budget8K   =   8_000,
    Budget16K  =  16_000,
    Budget32K  =  32_000,
    Budget64K  =  64_000,
    Budget128K = 128_000,
}

/**
 * A resolved budget instance used during context assembly.
 *
 * `reservedForPrompt` is estimated at assembly time from the prompt length.
 * `availableTokens` is the budget the engine actually has for file content.
 */
export interface ContextBudget {
    /** Total token ceiling including prompt and all file content. */
    readonly maxTokens:          number;
    /** Tokens reserved for the user prompt (estimated from character count). */
    readonly reservedForPrompt:  number;
    /** Tokens available for file content = maxTokens − reservedForPrompt. */
    readonly availableTokens:    number;
}
