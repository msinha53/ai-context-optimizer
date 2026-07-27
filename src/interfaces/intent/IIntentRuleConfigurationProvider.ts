import { IntentRule }       from '../../models/intent/IntentRule';
import { TechnologyRule }   from '../../models/intent/TechnologyRule';
import { OperationRule }    from '../../models/intent/OperationRule';
import { SynonymRule }      from '../../models/intent/SynonymRule';
import { StopWordRule }     from '../../models/intent/StopWordRule';

// ── Confidence Weights ────────────────────────────────────────────────────────

/**
 * Fractional weights used by ConfidenceCalculator.
 * All weights MUST sum to 1.0.
 *
 * Formula: confidence = actionMatch×0.60 + domainMatch×0.25 + technologyMatch×0.10 + contextBonus×0.05
 */
export interface ConfidenceWeights {
    /**
     * Weight for action verb keyword matches (60% — dominant).
     * A matched action verb always determines the primary intent.
     */
    readonly actionMatch:     number;
    /**
     * Weight for domain/contextual keyword matches (25% — secondary).
     * Domain nouns support an intent but cannot override an action verb.
     */
    readonly domainMatch:     number;
    /** Weight for detected technology count (normalised). */
    readonly technologyMatch: number;
    /** Weight for contextual bonus signals (keyword richness, entity count). */
    readonly contextBonus:    number;
}

// ── Configuration Shape ───────────────────────────────────────────────────────

/**
 * Fully-hydrated rule configuration consumed by IntentRuleEngine.
 */
export interface IntentRuleConfiguration {
    readonly intents:             IntentRule[];
    readonly technologies:        TechnologyRule[];
    readonly operations:          OperationRule[];
    readonly synonyms:            SynonymRule[];
    readonly stopWords:           StopWordRule;
    readonly confidenceWeights:   ConfidenceWeights;
}

// ── Provider Interface ────────────────────────────────────────────────────────

/**
 * Loads, validates, and caches intent rules.
 *
 * Implementations MUST:
 * - Return a valid IntentRuleConfiguration on every call.
 * - Never throw; fall back to built-in defaults when configuration is
 *   missing or invalid.
 * - Cache the parsed configuration so JSON is not re-parsed per request.
 */
export interface IIntentRuleConfigurationProvider {
    /**
     * Returns the current (cached) rule configuration.
     * Always returns a fully-populated configuration; never returns null.
     */
    getConfiguration(): IntentRuleConfiguration;
}
