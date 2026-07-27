import { ContextBudget, TokenBudget } from '../../models/context/ContextBudget';

/** Characters-per-token approximation for prompt estimation. */
const CHARS_PER_TOKEN = 4;

/**
 * Pure utility class for ContextBudget construction and calculations.
 * No state, no dependencies — every method is a pure function.
 */
export class ContextBudgetCalculator {

    /**
     * Creates a budget from an explicit token count and an optional reserved
     * amount for the prompt.
     */
    static from(maxTokens: number, reservedForPrompt: number = 0): ContextBudget {
        const reserved  = Math.max(0, reservedForPrompt);
        const available = Math.max(0, maxTokens - reserved);
        return { maxTokens, reservedForPrompt: reserved, availableTokens: available };
    }

    /** Creates a budget from a TokenBudget preset with no reserved tokens. */
    static fromPreset(preset: TokenBudget): ContextBudget {
        return ContextBudgetCalculator.from(preset);
    }

    /**
     * Estimates the number of tokens in a text string using a simple
     * characters-per-token ratio (~4 chars/token for English/code).
     * Does not call ITokenCounterService — keeps assembly synchronous.
     */
    static estimateTokens(text: string): number {
        if (!text) { return 0; }
        return Math.ceil(text.length / CHARS_PER_TOKEN);
    }

    /** Returns the percentage of the budget consumed: used / max × 100. */
    static usagePercent(budget: ContextBudget, usedTokens: number): number {
        if (budget.maxTokens <= 0) { return 0; }
        return Math.min(100, Math.round((usedTokens / budget.maxTokens) * 100));
    }
}
