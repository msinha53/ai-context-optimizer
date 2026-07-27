import { CandidateSource } from './CandidateSource';

/**
 * A single file candidate produced by the Candidate Generation Pipeline.
 *
 * A Candidate is always backed by index metadata — it never contains file
 * content and never requires filesystem access to construct.
 *
 * When the same file is returned by multiple providers the CandidateAggregator
 * merges them into a single Candidate and appends each provider's source entry.
 */
export interface Candidate {
    readonly relativePath:         string;
    readonly fileName:             string;
    readonly language:             string;
    readonly estimatedTokenCount:  number;
    readonly symbolCount:          number;
    readonly lineCount:            number;
    /**
     * All providers that independently retrieved this candidate.
     * Contains at least one entry.  Multiple entries indicate the file was
     * surfaced by more than one retrieval strategy.
     */
    readonly sources:              CandidateSource[];
    /**
     * The highest confidence value across all sources.
     * Used by CandidateAggregator to sort merged candidates.
     */
    readonly mergedConfidence:     number;
}
