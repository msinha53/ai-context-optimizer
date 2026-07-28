import { SemanticDiscoveryRequest } from '../../models/semantic/SemanticDiscoveryRequest';
import { SemanticDiscoveryResult } from '../../models/semantic/SemanticDiscoveryResult';

/**
 * Broad semantic retrieval stage that runs before relevance ranking.
 *
 * This service expands prompt terms and surfaces potentially-relevant files
 * using multiple independent semantic signals. It never performs final file
 * selection and never replaces the ranking stage.
 */
export interface ISemanticCandidateDiscoveryService {
    discover(request: SemanticDiscoveryRequest): SemanticDiscoveryResult;
}
