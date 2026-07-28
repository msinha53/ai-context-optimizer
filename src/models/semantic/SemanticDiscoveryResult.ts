import { SemanticCandidate } from './SemanticCandidate';
import { SemanticDiscoveryStatistics } from './SemanticDiscoveryStatistics';
import { FeatureAnalysis } from './FeatureAnalysis';

export interface SemanticDiscoveryResult {
    readonly candidates: SemanticCandidate[];
    readonly expandedKeywords: string[];
    readonly featureAnalysis: FeatureAnalysis;
    readonly statistics: SemanticDiscoveryStatistics;
}
