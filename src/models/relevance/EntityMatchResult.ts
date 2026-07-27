import { EntityType } from '../intent/IntentEntity';

/**
 * The outcome of attempting to match a single named entity against the
 * workspace semantic index.
 */
export type EntityMatchStatus = 'Exact' | 'Fuzzy' | 'NotFound';

/**
 * Match result for one named entity extracted from the prompt.
 */
export interface EntityMatch {
    /** Original entity value as it appeared in the prompt. */
    readonly entityValue:   string;
    /** Classified type of the entity. */
    readonly entityType:    EntityType;
    /** How well the entity was matched against the workspace. */
    readonly matchStatus:   EntityMatchStatus;
    /** Workspace-relative path of the matched file, or null when not found. */
    readonly relativePath:  string | null;
    /** Name of the matched symbol (class / interface / …), or null on file-level match. */
    readonly symbolName:    string | null;
    /** Similarity 0–100.  100 = exact match. */
    readonly similarity:    number;
    /**
     * Score boost applied to the matched file's final relevance score.
     * 0 when the entity was not found.
     */
    readonly boostScore:    number;
    /**
     * Name of the most similar entity found when matchStatus is 'Fuzzy'
     * or 'NotFound'.  Null on an exact match.
     */
    readonly closestMatch:  string | null;
    /** True when similarity search was used because no exact match existed. */
    readonly fallbackUsed:  boolean;
}

/**
 * Aggregate entity-aware analysis result for the full prompt.
 * Produced by EntityMatchService and stored on AIResponse.
 */
export interface EntityAnalysisResult {
    /** One EntityMatch per extracted entity, preserving original order. */
    readonly entities:        EntityMatch[];
    /** Number of entities that had an exact match in the workspace. */
    readonly exactMatchCount: number;
    /** Number of entities matched via similarity / fuzzy search. */
    readonly fuzzyMatchCount: number;
    /** Number of entities not found at any confidence level. */
    readonly notFoundCount:   number;
    /**
     * Human-readable fallback message when any entity was not found.
     * Null when every entity matched exactly.
     *
     * Example:
     *   "AuthenticationService was not found in this workspace.
     *    Showing the closest related files instead."
     */
    readonly fallbackMessage: string | null;
    /** Wall-clock milliseconds for the entity analysis phase. */
    readonly analysisMs:      number;
    /** ISO 8601 timestamp when the analysis completed. */
    readonly analysedAt:      string;
}
