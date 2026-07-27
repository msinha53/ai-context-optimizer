import { ExplanationCategory }   from './ExplanationCategory';
import { ExplanationReasonType } from './ExplanationReasonType';

/**
 * A single signal explaining why a file was selected.
 *
 * Supports both simple-mode display (category + reason) and
 * advanced-mode display (all fields including confidence, evidence, weight).
 */
export interface ExplanationReason {
    /** Broad category this reason belongs to. */
    readonly category:    ExplanationCategory;
    /** Fine-grained type of the signal. */
    readonly reasonType:  ExplanationReasonType;
    /** Human-readable explanation (e.g. "Implements ISignalRService"). */
    readonly reason:      string;
    /** Confidence of this individual signal: 0 – 100. */
    readonly confidence:  number;
    /** Specific evidence supporting the reason (e.g. "Program.cs → SignalRService"). */
    readonly evidence:    string;
    /**
     * Sort weight — derived from the category's CATEGORY_WEIGHT value.
     * Higher = more prominent in the explanation list.
     */
    readonly weight:      number;
}
