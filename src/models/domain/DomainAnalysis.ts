export interface DetectedDomain {
    readonly domain: string;
    readonly confidence: number;
    readonly matchedKeywords: string[];
    readonly matchedTechnologyHints: string[];
}

export interface DomainAnalysis {
    readonly detectedDomains: DetectedDomain[];
    readonly primaryDomain: string;
    readonly primaryDomainConfidence: number;
    readonly folderSignals: string[];
    readonly symbolSignals: string[];
    readonly keywordSignals: string[];
    readonly detectedTechnologies: string[];
    readonly hasSemanticMatch: boolean;
    readonly analysedAt: string;
}
