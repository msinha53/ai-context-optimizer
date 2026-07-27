import { ICandidateProvider }     from '../../../interfaces/candidates/ICandidateProvider';
import { CandidateSourceType }    from '../../../models/candidates/CandidateSourceType';
import { CandidateRequest }       from '../../../models/candidates/CandidateRequest';
import { CandidateProviderResult } from '../../../models/candidates/CandidateProviderResult';

/**
 * Architecture placeholder for a future Git-integration provider.
 *
 * In a future sprint this provider will query the workspace VCS history
 * to surface recently changed files as candidates.
 *
 * Current behaviour: always returns an empty candidate list with success=true.
 * The provider is registered so the pipeline infrastructure is exercised and
 * logged without requiring any real implementation.
 */
export class RecentChangeCandidateProvider implements ICandidateProvider {

    readonly providerName = 'RecentChangeCandidateProvider';
    readonly sourceType   = CandidateSourceType.Recent;

    retrieve(_request: CandidateRequest): CandidateProviderResult {
        return {
            providerName:    this.providerName,
            candidates:      [],
            retrievalTimeMs: 0,
            success:         true,
        };
    }
}
