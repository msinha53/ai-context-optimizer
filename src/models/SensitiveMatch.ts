export type SensitiveSeverity = 'critical' | 'high' | 'medium' | 'low';
export type RiskLevel         = 'critical' | 'high' | 'medium' | 'low';

export interface SensitiveMatch {
    type:            string;
    severity:        SensitiveSeverity;
    /** Overall risk classification (may differ from severity based on context). */
    riskLevel:       RiskLevel;
    /** Detection confidence 0–100. Higher values indicate more specific, less ambiguous patterns. */
    confidenceScore: number;
    /** Short explanation of what triggered this detection. */
    reason:          string;
    matchedValue:    string;
    maskedValue:     string;
    startPosition:   number;
    endPosition:     number;
    description:     string;
    recommendation:  string;
}
