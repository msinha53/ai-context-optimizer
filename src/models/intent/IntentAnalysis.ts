import { IntentType }       from './IntentType';
import { TechnologyType }   from './TechnologyType';
import { OperationType }    from './OperationType';
import { IntentKeyword }    from './IntentKeyword';
import { IntentEntity }     from './IntentEntity';
import { IntentStatistics } from './IntentStatistics';

/**
 * Complete result of a single intent analysis pass.
 *
 * All arrays are read-only and pre-sorted by descending relevance.
 */
export interface IntentAnalysis {
    /** The single highest-confidence intent detected. */
    readonly primaryIntent:     IntentType;
    /**
     * Additional intents with at least one keyword match, sorted
     * descending by score. Excludes the primary intent.
     */
    readonly secondaryIntents:  IntentType[];
    /** Technologies detected in the prompt (deduplicated). */
    readonly technologies:      TechnologyType[];
    /** Operations detected in the prompt (deduplicated). */
    readonly operations:        OperationType[];
    /**
     * Stop-word-filtered, synonym-expanded keywords extracted from
     * the prompt.  Capped by IntentRequest.maxKeywords.
     */
    readonly keywords:          IntentKeyword[];
    /**
     * Named entities (class names, file names, interfaces, …) heuristically
     * extracted from the prompt.  Capped by IntentRequest.maxEntities.
     */
    readonly entities:          IntentEntity[];
    /** Overall confidence score: 0 – 100. */
    readonly confidence:        number;
    /** Names of every rule that contributed to the result. */
    readonly matchedRules:      string[];
    /** Non-blocking issues discovered during analysis. */
    readonly warnings:          string[];
    /** Actionable improvements the caller might apply to the prompt. */
    readonly recommendations:   string[];
    /** Per-phase timing and volume statistics. */
    readonly statistics:        IntentStatistics;
    /** ISO 8601 timestamp when analysis completed. */
    readonly analysedAt:        string;
    /**
     * The action verb from the prompt that determined the primary intent
     * (e.g. "refactor"). Empty string when no action verb was detected.
     */
    readonly matchedAction:     string;
    /**
     * The domain keyword from the prompt that contributed to the primary intent
     * (e.g. "authentication"). Empty string when no domain keyword was detected.
     */
    readonly matchedDomain:     string;
    /**
     * Human-readable explanation of why the primary intent was chosen.
     * Suitable for display in the dashboard.
     */
    readonly primaryReason:     string;
}
