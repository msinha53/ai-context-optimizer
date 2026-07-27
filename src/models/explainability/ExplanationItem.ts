import { ExplanationReason } from './ExplanationReason';

/**
 * Full explanation for a single file selected by the AI pipeline.
 */
export interface ExplanationItem {
    /** Workspace-relative path of the explained file. */
    readonly relativePath:       string;
    /** Confidence score 0 – 100 from the relevance engine (not recalculated). */
    readonly confidence:         number;
    /** One-sentence human-readable summary of why this file was selected. */
    readonly overallExplanation: string;
    /**
     * All explanation reasons sorted descending by weight.
     * May be empty if no provider found a signal for this file.
     */
    readonly reasons:            ExplanationReason[];
    /** Convenience reference to reasons[0]; null when reasons is empty. */
    readonly topReason:          ExplanationReason | null;
}
