import { IntentAnalysis } from '../intent/IntentAnalysis';

/**
 * Input contract for semantic candidate discovery.
 */
export interface SemanticDiscoveryRequest {
    readonly prompt: string;
    readonly keywords: string[];
    readonly maxCandidates: number;
    readonly indexVersion: string | null;
    readonly graphVersion: string | null;
    readonly intentAnalysis: IntentAnalysis | null;
}
