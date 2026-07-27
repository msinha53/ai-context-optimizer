import { IDomainAnalysisService } from '../../interfaces/domain/IDomainAnalysisService';
import { IDomainRuleProvider } from '../../interfaces/domain/IDomainRuleProvider';
import { DomainAnalysis, DetectedDomain } from '../../models/domain/DomainAnalysis';
import { DomainRule } from '../../models/domain/DomainRule';

export class DomainAnalyzer implements IDomainAnalysisService {

    constructor(
        private readonly _ruleProvider: IDomainRuleProvider,
    ) {}

    analyze(query: string, keywords: string[], detectedTechnologies: string[]): DomainAnalysis {
        const cfg = this._ruleProvider.getConfiguration();
        const promptLower = query.toLowerCase();
        const tokenSet = new Set<string>([
            ...keywords.map(k => k.toLowerCase()),
            ...promptLower.split(/[^a-z0-9]+/).filter(Boolean),
        ]);

        const techSet = new Set(detectedTechnologies.map(t => t.toLowerCase()));

        const detectedDomains: DetectedDomain[] = cfg.domains
            .map(rule => this.scoreDomain(rule, promptLower, tokenSet, techSet))
            .filter((d): d is DetectedDomain => d !== null)
            .sort((a, b) => b.confidence - a.confidence);

        const folderSignals = new Set<string>();
        const symbolSignals = new Set<string>();
        const keywordSignals = new Set<string>();

        for (const d of detectedDomains) {
            const matchedRule = cfg.domains.find(r => r.name.toLowerCase() === d.domain.toLowerCase());
            if (!matchedRule) { continue; }
            for (const f of matchedRule.folderHints) { folderSignals.add(f); }
            for (const s of matchedRule.symbolHints) { symbolSignals.add(s); }
            for (const k of matchedRule.keywords) { keywordSignals.add(k); }
        }

        const primary = detectedDomains[0];
        return {
            detectedDomains,
            primaryDomain: primary?.domain ?? 'Unknown',
            primaryDomainConfidence: primary?.confidence ?? 0,
            folderSignals: Array.from(folderSignals),
            symbolSignals: Array.from(symbolSignals),
            keywordSignals: Array.from(keywordSignals),
            detectedTechnologies,
            hasSemanticMatch: detectedDomains.length > 0 || detectedTechnologies.length > 0,
            analysedAt: new Date().toISOString(),
        };
    }

    private scoreDomain(
        rule: DomainRule,
        promptLower: string,
        tokenSet: Set<string>,
        techSet: Set<string>,
    ): DetectedDomain | null {
        const keywordHits = rule.keywords.filter(k => tokenSet.has(k) || promptLower.includes(k));
        const technologyHits = rule.technologyHints.filter(t => techSet.has(t));

        if (keywordHits.length === 0 && technologyHits.length === 0) {
            return null;
        }

        const keywordRatio = rule.keywords.length > 0
            ? Math.min(1, keywordHits.length / Math.min(4, rule.keywords.length))
            : 0;
        const technologyRatio = rule.technologyHints.length > 0
            ? Math.min(1, technologyHits.length / rule.technologyHints.length)
            : 0;

        const confidence = Math.min(
            100,
            Math.round(keywordRatio * 85 + technologyRatio * 15),
        );

        return {
            domain: rule.name,
            confidence,
            matchedKeywords: keywordHits,
            matchedTechnologyHints: technologyHits,
        };
    }
}
