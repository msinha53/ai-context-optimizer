import { IFeatureUnderstandingService } from '../../interfaces/semantic/IFeatureUnderstandingService';
import { ILogger } from '../../models/ILogger';
import { FeatureAnalysis } from '../../models/semantic/FeatureAnalysis';
import { SemanticDiscoveryRequest } from '../../models/semantic/SemanticDiscoveryRequest';
import { BusinessVocabularyProvider } from './BusinessVocabularyProvider';

/**
 * Feature-understanding stage for semantic discovery.
 *
 * This service is intentionally lightweight and configuration-driven.
 */
export class FeatureUnderstandingService implements IFeatureUnderstandingService {
    constructor(
        private readonly _businessVocabulary: BusinessVocabularyProvider,
        private readonly _logger: ILogger,
    ) {}

    analyze(request: SemanticDiscoveryRequest): FeatureAnalysis {
        const startedAt = Date.now();
        const cfg = this._businessVocabulary.getConfig();

        const promptTokens = tokenize(request.prompt);
        const expanded = this._businessVocabulary.expandKeywords(request.keywords);
        const keywordTokens = new Set<string>([
            ...Array.from(promptTokens),
            ...request.keywords.map(k => normalize(k)),
            ...expanded.expanded.map(k => normalize(k)),
        ]);

        const scoredFeatures = cfg.featureUnderstanding.features
            .map(rule => ({
                name: rule.name,
                score: rule.keywords.reduce((sum, term) => sum + (keywordTokens.has(normalize(term)) ? 1 : 0), 0),
            }))
            .filter(item => item.score > 0)
            .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

        const detectedFeature = scoredFeatures[0]?.name ?? 'General';

        const entityFromIntent = request.intentAnalysis?.entities
            .map(e => String(e.value).trim())
            .find(v => v.length > 1) ?? '';

        const configuredEntities = new Set(cfg.featureUnderstanding.entityTerms.map(normalize));
        const vocabEntity = expanded.matchedBusinessTerms
            .find(term => configuredEntities.has(normalize(term))) ?? '';

        const detectedBusinessEntity = entityFromIntent || vocabEntity || '';

        const technologies = new Set<string>();
        for (const tech of request.intentAnalysis?.technologies ?? []) {
            const val = String(tech).trim();
            if (val.length > 0) {
                technologies.add(val);
            }
        }

        const operations = new Set<string>();
        for (const op of request.intentAnalysis?.operations ?? []) {
            const val = String(op).trim();
            if (val.length > 0) {
                operations.add(val);
            }
        }
        for (const op of cfg.featureUnderstanding.operationTerms) {
            if (keywordTokens.has(normalize(op))) {
                operations.add(op);
            }
        }

        const analysis: FeatureAnalysis = {
            detectedFeature,
            detectedBusinessEntity,
            businessVocabularyMatches: dedupe(expanded.matchedBusinessTerms),
            detectedTechnologies: Array.from(technologies),
            detectedOperations: Array.from(operations),
            candidateFeatures: scoredFeatures.map(f => f.name),
            intentAnalysis: request.intentAnalysis,
            analysisMs: Date.now() - startedAt,
            analysedAt: new Date().toISOString(),
        };

        this._logger.info(
            `[FeatureUnderstanding] feature="${analysis.detectedFeature}", ` +
            `entity="${analysis.detectedBusinessEntity || 'n/a'}", ` +
            `vocabulary=${analysis.businessVocabularyMatches.length} in ${analysis.analysisMs}ms.`,
        );

        return analysis;
    }
}

function tokenize(text: string): Set<string> {
    return new Set(
        String(text)
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
            .toLowerCase()
            .split(/[^a-z0-9]+/)
            .map(t => t.trim())
            .filter(t => t.length > 1),
    );
}

function normalize(value: string): string {
    return String(value).toLowerCase().replace(/[^a-z0-9]/g, '').trim();
}

function dedupe(values: string[]): string[] {
    return Array.from(new Set(values.map(v => String(v).trim()).filter(v => v.length > 0)));
}
