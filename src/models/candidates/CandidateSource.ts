import { CandidateSourceType } from './CandidateSourceType';

/**
 * Records which provider retrieved a particular candidate and with what
 * retrieval confidence.
 *
 * A file retrieved by multiple providers will have multiple CandidateSource
 * entries, all preserved on the merged Candidate.
 */
export interface CandidateSource {
    /** The ICandidateProvider.providerName that produced this source entry. */
    readonly providerName: string;
    /** Retrieval strategy that surfaced the candidate. */
    readonly sourceType:   CandidateSourceType;
    /**
     * Retrieval confidence 0–100.
     * Represents how confidently the provider believes this file matches the
     * request.  This is NOT a final relevance score — it reflects retrieval
     * quality only and feeds into mergedConfidence on the Candidate.
     */
    readonly confidence:   number;
}
