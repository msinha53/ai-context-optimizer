/**
 * Configuration record for a single intent rule.
 *
 * Loaded from `resources/intent-rules.json` via IIntentRuleConfigurationProvider.
 */
export interface IntentRule {
    /** Maps to an IntentType value (e.g. "BugFix"). */
    readonly name:          string;
    /**
     * Action verb keywords that strongly signal the user's requested operation
     * (e.g. "refactor", "fix", "optimize"). These receive 60% weight in scoring
     * and always dominate domain keyword matches.
     */
    readonly actionKeywords: string[];
    /**
     * Domain / contextual keywords (nouns, topics) that support this intent
     * but must never override a matched action verb.
     * Receive 25% weight in scoring.
     */
    readonly keywords:       string[];
    /**
     * Base confidence assigned when at least one keyword matches.
     * Actual confidence is scaled by the fraction of keywords that matched.
     * Range: 0 – 100.
     */
    readonly confidence:     number;
}
