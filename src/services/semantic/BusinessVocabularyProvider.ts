import * as fs from 'fs';
import * as path from 'path';
import { ILogger } from '../../models/ILogger';

interface BusinessVocabularyRule {
    readonly canonical: string;
    readonly synonyms: string[];
    readonly expansions: string[];
}

interface SignalWeightConfig {
    readonly keywordSimilarity?: number;
    readonly filenameSimilarity?: number;
    readonly folderSimilarity?: number;
    readonly classNameSimilarity?: number;
    readonly methodSimilarity?: number;
    readonly symbolSimilarity?: number;
    readonly configurationSimilarity?: number;
    readonly dependencyGraphSimilarity?: number;
    readonly crossLayerSimilarity?: number;
    readonly businessVocabularySimilarity?: number;
}

interface CrossLayerRuleConfig {
    readonly frontendFolders?: string[];
    readonly backendFolders?: string[];
    readonly frontendFileHints?: string[];
    readonly backendFileHints?: string[];
    readonly relationshipChain?: string[];
    readonly relationshipTerms?: string[];
}

interface FeatureRuleConfig {
    readonly name?: string;
    readonly keywords?: string[];
}

interface FeatureUnderstandingRuleConfig {
    readonly features?: FeatureRuleConfig[];
    readonly entityTerms?: string[];
    readonly operationTerms?: string[];
}

interface RawBusinessRules {
    readonly vocabulary?: Array<Partial<BusinessVocabularyRule>>;
    readonly signalWeights?: SignalWeightConfig;
    readonly crossLayerRules?: CrossLayerRuleConfig;
    readonly featureUnderstanding?: FeatureUnderstandingRuleConfig;
}

export interface SemanticSignalWeights {
    readonly keywordSimilarity: number;
    readonly filenameSimilarity: number;
    readonly folderSimilarity: number;
    readonly classNameSimilarity: number;
    readonly methodSimilarity: number;
    readonly symbolSimilarity: number;
    readonly configurationSimilarity: number;
    readonly dependencyGraphSimilarity: number;
    readonly crossLayerSimilarity: number;
    readonly businessVocabularySimilarity: number;
}

export interface CrossLayerRules {
    readonly frontendFolders: string[];
    readonly backendFolders: string[];
    readonly frontendFileHints: string[];
    readonly backendFileHints: string[];
    readonly relationshipChain: string[];
    readonly relationshipTerms: string[];
}

export interface FeatureRule {
    readonly name: string;
    readonly keywords: string[];
}

export interface FeatureUnderstandingRules {
    readonly features: FeatureRule[];
    readonly entityTerms: string[];
    readonly operationTerms: string[];
}

export interface BusinessRulesConfig {
    readonly vocabulary: BusinessVocabularyRule[];
    readonly signalWeights: SemanticSignalWeights;
    readonly crossLayerRules: CrossLayerRules;
    readonly featureUnderstanding: FeatureUnderstandingRules;
}

const DEFAULT_SIGNAL_WEIGHTS: SemanticSignalWeights = {
    keywordSimilarity: 0.18,
    filenameSimilarity: 0.16,
    folderSimilarity: 0.11,
    classNameSimilarity: 0.10,
    methodSimilarity: 0.08,
    symbolSimilarity: 0.07,
    configurationSimilarity: 0.06,
    dependencyGraphSimilarity: 0.12,
    crossLayerSimilarity: 0.06,
    businessVocabularySimilarity: 0.06,
};

const DEFAULT_CROSS_LAYER_RULES: CrossLayerRules = {
    frontendFolders: ['src/app', 'components', 'pages', 'views', 'ui', 'frontend'],
    backendFolders: ['api', 'backend', 'server', 'controllers', 'services', 'domain', 'application'],
    frontendFileHints: ['component', 'view', 'page', 'module'],
    backendFileHints: ['controller', 'service', 'repository', 'handler'],
    relationshipChain: ['component', 'service', 'controller', 'dto', 'repository', 'parser', 'settings'],
    relationshipTerms: ['component', 'service', 'controller', 'request', 'dto', 'repository', 'parser', 'settings', 'config'],
};

const DEFAULT_FEATURE_RULES: FeatureUnderstandingRules = {
    features: [
        { name: 'Upload', keywords: ['upload', 'import', 'browse', 'dragdrop', 'multipart', 'file'] },
        { name: 'Authentication', keywords: ['authentication', 'auth', 'login', 'signin', 'jwt', 'oauth', 'okta', 'identity'] },
        { name: 'Realtime Communication', keywords: ['signalr', 'websocket', 'stream', 'reconnect', 'hub'] },
        { name: 'Database', keywords: ['sql', 'postgres', 'postgresql', 'entity', 'repository', 'query', 'database'] },
    ],
    entityTerms: ['unt', 'las', 'witsml', 'etp', 'trajectory', 'well', 'wellbore', 'mudlog', 'channel'],
    operationTerms: ['improve', 'fix', 'optimize', 'refactor', 'review', 'add', 'update', 'enhance'],
};

/**
 * Loads semantic business rules from resources/business-rules.json.
 * Falls back to safe defaults when the file is missing or malformed.
 */
export class BusinessVocabularyProvider {
    private readonly _config: BusinessRulesConfig;
    private readonly _index: Map<string, { canonical: string; expansions: string[] }>;

    constructor(
        private readonly _resourcesPath: string,
        private readonly _logger: ILogger,
    ) {
        this._config = this.load();
        this._index = this.buildIndex(this._config.vocabulary);
    }

    getConfig(): BusinessRulesConfig {
        return this._config;
    }

    expandKeywords(keywords: string[]): { expanded: string[]; matchedBusinessTerms: string[] } {
        const cleaned = this.cleanArray(keywords);
        const expanded = new Set<string>(cleaned);
        const matchedBusinessTerms = new Set<string>();

        for (const kw of cleaned) {
            const hit = this._index.get(kw);
            if (!hit) { continue; }

            matchedBusinessTerms.add(hit.canonical);
            expanded.add(hit.canonical);
            for (const t of hit.expansions) {
                expanded.add(t);
            }
        }

        return {
            expanded: Array.from(expanded),
            matchedBusinessTerms: Array.from(matchedBusinessTerms),
        };
    }

    private load(): BusinessRulesConfig {
        const p = path.join(this._resourcesPath, 'business-rules.json');

        try {
            if (!fs.existsSync(p)) {
                this._logger.warn(`[BusinessVocabularyProvider] Missing business rules at "${p}". Using defaults.`);
                return this.defaults();
            }

            const raw = fs.readFileSync(p, 'utf8');
            const json = JSON.parse(raw) as RawBusinessRules;
            const cfg = this.parse(json);
            this._logger.info(
                `[BusinessVocabularyProvider] Loaded ${cfg.vocabulary.length} vocabulary rule(s) from "${p}".`,
            );
            return cfg;
        } catch (err) {
            this._logger.warn(
                `[BusinessVocabularyProvider] Failed to load business rules. Using defaults. Reason: ${err instanceof Error ? err.message : String(err)}`,
            );
            return this.defaults();
        }
    }

    private parse(raw: RawBusinessRules): BusinessRulesConfig {
        const vocabulary = Array.isArray(raw.vocabulary)
            ? raw.vocabulary
                .filter(v => typeof v?.canonical === 'string')
                .map(v => ({
                    canonical: String(v.canonical).toLowerCase(),
                    synonyms: this.cleanArray(v.synonyms),
                    expansions: this.cleanArray(v.expansions),
                }))
            : [];

        const signalWeights: SemanticSignalWeights = {
            keywordSimilarity: this.safeWeight(raw.signalWeights?.keywordSimilarity, DEFAULT_SIGNAL_WEIGHTS.keywordSimilarity),
            filenameSimilarity: this.safeWeight(raw.signalWeights?.filenameSimilarity, DEFAULT_SIGNAL_WEIGHTS.filenameSimilarity),
            folderSimilarity: this.safeWeight(raw.signalWeights?.folderSimilarity, DEFAULT_SIGNAL_WEIGHTS.folderSimilarity),
            classNameSimilarity: this.safeWeight(raw.signalWeights?.classNameSimilarity, DEFAULT_SIGNAL_WEIGHTS.classNameSimilarity),
            methodSimilarity: this.safeWeight(raw.signalWeights?.methodSimilarity, DEFAULT_SIGNAL_WEIGHTS.methodSimilarity),
            symbolSimilarity: this.safeWeight(raw.signalWeights?.symbolSimilarity, DEFAULT_SIGNAL_WEIGHTS.symbolSimilarity),
            configurationSimilarity: this.safeWeight(raw.signalWeights?.configurationSimilarity, DEFAULT_SIGNAL_WEIGHTS.configurationSimilarity),
            dependencyGraphSimilarity: this.safeWeight(raw.signalWeights?.dependencyGraphSimilarity, DEFAULT_SIGNAL_WEIGHTS.dependencyGraphSimilarity),
            crossLayerSimilarity: this.safeWeight(raw.signalWeights?.crossLayerSimilarity, DEFAULT_SIGNAL_WEIGHTS.crossLayerSimilarity),
            businessVocabularySimilarity: this.safeWeight(raw.signalWeights?.businessVocabularySimilarity, DEFAULT_SIGNAL_WEIGHTS.businessVocabularySimilarity),
        };

        const crossLayerRules: CrossLayerRules = {
            frontendFolders: this.cleanArray(raw.crossLayerRules?.frontendFolders, DEFAULT_CROSS_LAYER_RULES.frontendFolders),
            backendFolders: this.cleanArray(raw.crossLayerRules?.backendFolders, DEFAULT_CROSS_LAYER_RULES.backendFolders),
            frontendFileHints: this.cleanArray(raw.crossLayerRules?.frontendFileHints, DEFAULT_CROSS_LAYER_RULES.frontendFileHints),
            backendFileHints: this.cleanArray(raw.crossLayerRules?.backendFileHints, DEFAULT_CROSS_LAYER_RULES.backendFileHints),
            relationshipChain: this.cleanArray(raw.crossLayerRules?.relationshipChain, DEFAULT_CROSS_LAYER_RULES.relationshipChain),
            relationshipTerms: this.cleanArray(raw.crossLayerRules?.relationshipTerms, DEFAULT_CROSS_LAYER_RULES.relationshipTerms),
        };

        const featureUnderstanding: FeatureUnderstandingRules = {
            features: this.parseFeatureRules(raw.featureUnderstanding?.features),
            entityTerms: this.cleanArray(raw.featureUnderstanding?.entityTerms, DEFAULT_FEATURE_RULES.entityTerms),
            operationTerms: this.cleanArray(raw.featureUnderstanding?.operationTerms, DEFAULT_FEATURE_RULES.operationTerms),
        };

        return {
            vocabulary,
            signalWeights,
            crossLayerRules,
            featureUnderstanding,
        };
    }

    private defaults(): BusinessRulesConfig {
        return {
            vocabulary: [],
            signalWeights: DEFAULT_SIGNAL_WEIGHTS,
            crossLayerRules: DEFAULT_CROSS_LAYER_RULES,
            featureUnderstanding: DEFAULT_FEATURE_RULES,
        };
    }

    private parseFeatureRules(raw?: FeatureRuleConfig[] | null): FeatureRule[] {
        if (!Array.isArray(raw)) {
            return DEFAULT_FEATURE_RULES.features;
        }

        const parsed = raw
            .filter(r => typeof r?.name === 'string')
            .map(r => ({
                name: String(r.name).trim(),
                keywords: this.cleanArray(r.keywords),
            }))
            .filter(r => r.name.length > 0 && r.keywords.length > 0);

        return parsed.length > 0 ? parsed : DEFAULT_FEATURE_RULES.features;
    }

    private buildIndex(vocabulary: BusinessVocabularyRule[]): Map<string, { canonical: string; expansions: string[] }> {
        const idx = new Map<string, { canonical: string; expansions: string[] }>();

        for (const rule of vocabulary) {
            const canonical = rule.canonical.toLowerCase();
            const expansions = Array.from(new Set([
                ...rule.expansions.map(v => v.toLowerCase()),
                ...rule.synonyms.map(v => v.toLowerCase()),
            ]));

            idx.set(canonical, { canonical, expansions });
            for (const s of rule.synonyms) {
                idx.set(s.toLowerCase(), { canonical, expansions });
            }
        }

        return idx;
    }

    private cleanArray(values?: string[] | null, fallback: string[] = []): string[] {
        if (!Array.isArray(values)) { return [...fallback]; }
        return Array.from(new Set(values
            .map(v => String(v).trim().toLowerCase())
            .filter(v => v.length > 0)));
    }

    private safeWeight(value: number | undefined, fallback: number): number {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            return fallback;
        }
        return value;
    }
}
