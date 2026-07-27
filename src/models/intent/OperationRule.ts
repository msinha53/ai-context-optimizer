/**
 * Configuration record for a single operation detection rule.
 *
 * Loaded from `resources/intent-rules.json` via IIntentRuleConfigurationProvider.
 */
export interface OperationRule {
    /** Maps to an OperationType value (e.g. "Optimize"). */
    readonly name:     string;
    /** Trigger keywords for this operation (all lowercase). */
    readonly keywords: string[];
}
