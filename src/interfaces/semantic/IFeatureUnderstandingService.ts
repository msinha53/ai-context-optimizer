import { SemanticDiscoveryRequest } from '../../models/semantic/SemanticDiscoveryRequest';
import { FeatureAnalysis } from '../../models/semantic/FeatureAnalysis';

/**
 * Interprets a prompt into implementation-focused feature metadata.
 */
export interface IFeatureUnderstandingService {
    analyze(request: SemanticDiscoveryRequest): FeatureAnalysis;
}
