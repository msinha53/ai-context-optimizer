/**
 * Configuration record for a single technology detection rule.
 *
 * Loaded from `resources/intent-rules.json` via IIntentRuleConfigurationProvider.
 */
export interface TechnologyRule {
    /** Maps to a TechnologyType value (e.g. "SignalR"). */
    readonly name:     string;
    /** Trigger keywords for this technology (all lowercase). */
    readonly keywords: string[];
}
