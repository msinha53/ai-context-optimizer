import { CandidateSourceType }    from '../../models/candidates/CandidateSourceType';
import { CandidateRequest }       from '../../models/candidates/CandidateRequest';
import { CandidateProviderResult } from '../../models/candidates/CandidateProviderResult';

/**
 * Retrieves a set of candidate files from a single source strategy.
 *
 * Design principles (SOLID):
 * - Each provider is independently responsible for ONE retrieval strategy.
 * - Providers are stateless with respect to individual requests — all
 *   per-request state lives in CandidateRequest.
 * - Adding a new provider requires zero changes to CandidateAggregator (OCP).
 * - Providers MUST NOT access the filesystem, parse files, or score candidates.
 * - Providers MUST NOT instantiate other providers or the aggregator.
 *
 * Constraints:
 * - MUST return an empty result rather than throw on unrecoverable errors.
 * - MUST respect CandidateRequest.filters.maxResultsPerProvider.
 * - MUST be independently unit-testable via constructor injection only.
 */
export interface ICandidateProvider {
    /** Stable, human-readable identifier. Used in logging and cache keys. */
    readonly providerName: string;
    /** Primary retrieval strategy this provider implements. */
    readonly sourceType:   CandidateSourceType;
    /**
     * Retrieves candidates for the given request.
     * Always returns a result — never throws.
     */
    retrieve(request: CandidateRequest): CandidateProviderResult;
}
