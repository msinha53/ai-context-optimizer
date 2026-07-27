/**
 * A single keyword extracted and enriched during intent analysis.
 *
 * Tracks the original form, the canonical form after synonym expansion,
 * and whether the term was resolved through a synonym mapping.
 */
export interface IntentKeyword {
    /** Original term as it appeared in the prompt (lowercased). */
    readonly term:      string;
    /** Lowercased, trimmed form used for rule matching. */
    readonly normalized: string;
    /** True when this term was expanded from a configured synonym. */
    readonly isSynonym: boolean;
    /**
     * The canonical representative of this term's synonym group.
     * Equal to `normalized` when `isSynonym` is false.
     * E.g., "repair" resolves to canonical "fix".
     */
    readonly canonical: string;
    /** Number of times this term (or its synonyms) appeared in the prompt. */
    readonly frequency: number;
}
