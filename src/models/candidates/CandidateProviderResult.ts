import { Candidate } from './Candidate';

/**
 * The result returned by a single ICandidateProvider.retrieve() call.
 */
export interface CandidateProviderResult {
    /** Matches ICandidateProvider.providerName. */
    readonly providerName:    string;
    readonly candidates:      Candidate[];
    /** Wall-clock time taken to execute this provider in milliseconds. */
    readonly retrievalTimeMs: number;
    /** False when the provider threw an unhandled error. */
    readonly success:         boolean;
    /** Populated when success is false. */
    readonly error?:          string;
}
