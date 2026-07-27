import { ExplanationReasonType } from './ExplanationReasonType';
import { ExplanationReason }     from './ExplanationReason';

/**
 * Aggregate explanation summary for the entire context package.
 */
export interface ExplanationSummary {
    /** Number of files that were explained. */
    readonly totalFilesExplained:  number;
    /** Primary intent detected in the prompt (e.g. "BugFix"). */
    readonly topIntent:            string;
    /** Most prominent technology detected (null if none). */
    readonly topTechnology:        string | null;
    /** The ExplanationReasonType that appeared most frequently across all files. */
    readonly dominantReasonType:   ExplanationReasonType;
    /**
     * One-paragraph human-readable summary of why these files were selected.
     *
     * Example:
     *   "5 files selected for the BugFix request involving SignalR."
     */
    readonly shortSummary:         string;
    /** Up to 5 most important reasons aggregated across all explained files. */
    readonly topReasons:           ExplanationReason[];
}
