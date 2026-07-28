import * as path from 'path';
import { ISemanticCandidateDiscoveryService } from '../../interfaces/semantic/ISemanticCandidateDiscoveryService';
import { IFeatureUnderstandingService } from '../../interfaces/semantic/IFeatureUnderstandingService';
import { IWorkspaceQueryService } from '../../interfaces/query/IWorkspaceQueryService';
import { IDependencyQueryService } from '../../interfaces/dependency/query/IDependencyQueryService';
import { ILogger } from '../../models/ILogger';
import { SemanticDiscoveryRequest } from '../../models/semantic/SemanticDiscoveryRequest';
import { SemanticDiscoveryResult } from '../../models/semantic/SemanticDiscoveryResult';
import { SemanticCandidate, SemanticCandidateSignalScores } from '../../models/semantic/SemanticCandidate';
import { WorkspaceSemanticFile, WorkspaceSemanticIndex } from './WorkspaceSemanticIndex';
import { BusinessVocabularyProvider, SemanticSignalWeights } from './BusinessVocabularyProvider';
import { FeatureAnalysis } from '../../models/semantic/FeatureAnalysis';

interface MutableSemanticCandidate {
    file: WorkspaceSemanticFile;
    signals: SemanticCandidateSignalScores;
    matchedTerms: Set<string>;
    matchedBusinessTerms: Set<string>;
    reasons: Set<string>;
}

const DEFAULT_MIN_CONFIDENCE = 12;

export class SemanticCandidateDiscoveryService implements ISemanticCandidateDiscoveryService {
    constructor(
        private readonly _queryService: IWorkspaceQueryService,
        private readonly _dependencyQueryService: IDependencyQueryService,
        private readonly _businessVocabulary: BusinessVocabularyProvider,
        private readonly _featureUnderstanding: IFeatureUnderstandingService,
        private readonly _workspaceSemanticIndex: WorkspaceSemanticIndex,
        private readonly _logger: ILogger,
    ) {}

    discover(request: SemanticDiscoveryRequest): SemanticDiscoveryResult {
        const startedAt = Date.now();
        const rules = this._businessVocabulary.getConfig();

        const featureAnalysis = this._featureUnderstanding.analyze(request);
        const discoverySeedTerms = [
            ...request.keywords,
            featureAnalysis.detectedFeature,
            featureAnalysis.detectedBusinessEntity,
            ...featureAnalysis.detectedOperations,
            ...featureAnalysis.candidateFeatures,
        ].filter(v => String(v).trim().length > 0);

        const expanded = this._businessVocabulary.expandKeywords(discoverySeedTerms);
        const terms = Array.from(new Set(expanded.expanded));
        const domainTerms = this.extractDomainTerms(featureAnalysis);
        const technologyTerms = featureAnalysis.detectedTechnologies.map(normalizeToken);

        const semanticFiles = this._workspaceSemanticIndex.getFiles(
            request.indexVersion,
            rules.crossLayerRules.frontendFolders,
            rules.crossLayerRules.backendFolders,
        );

        const hitCounts: Record<string, number> = {
            keywordSimilarity: 0,
            businessVocabularySimilarity: 0,
            filenameSimilarity: 0,
            folderSimilarity: 0,
            namespaceSimilarity: 0,
            classNameSimilarity: 0,
            methodSimilarity: 0,
            symbolSimilarity: 0,
            configurationSimilarity: 0,
            dependencyGraphSimilarity: 0,
            crossLayerSimilarity: 0,
            technologySimilarity: 0,
            domainSimilarity: 0,
        };

        const candidates = new Map<string, MutableSemanticCandidate>();

        for (const file of semanticFiles) {
            const signals = this.computeSignals(
                file,
                terms,
                expanded.matchedBusinessTerms,
                technologyTerms,
                domainTerms,
            );
            const confidence = this.weightedConfidence(signals, rules.signalWeights);
            if (confidence < DEFAULT_MIN_CONFIDENCE) { continue; }

            const state = this.upsertCandidate(candidates, file);
            state.signals = maxSignals(state.signals, signals);

            for (const t of terms) {
                if (matchesAny(file.allTokens, t)) {
                    state.matchedTerms.add(t);
                }
            }

            for (const bt of expanded.matchedBusinessTerms) {
                if (matchesAny(file.allTokens, bt)) {
                    state.matchedBusinessTerms.add(bt);
                }
            }

            addReasons(state, signals);
            accumulateSignalHits(signals, hitCounts);
        }

        // Dependency expansion: find graph-neighbor file candidates from semantic terms.
        const dependencyMatchedPaths = new Set<string>();
        for (const term of terms) {
            const nodes = this._dependencyQueryService.findNodesByName(term);
            for (const node of nodes.slice(0, 30)) {
                this.addDependencyNodePath(node.relativePath, candidates, semanticFiles, dependencyMatchedPaths);

                const out = this._dependencyQueryService.findDependencies(node.id);
                const inc = this._dependencyQueryService.findDependents(node.id);
                for (const dep of [...out.directDependencies, ...inc.directDependencies]) {
                    this.addDependencyNodePath(dep.relativePath, candidates, semanticFiles, dependencyMatchedPaths);
                }
            }
        }

        // Cross-layer expansion: connect frontend/backend files sharing terms.
        const crossLayerResult = this.applyCrossLayerExpansion(
            candidates,
            semanticFiles,
            terms,
            rules.crossLayerRules,
        );

        // Materialize immutable result sorted by confidence.
        const materialized = Array.from(candidates.values())
            .map(c => this.toSemanticCandidate(c, rules.signalWeights))
            .sort((a, b) => b.confidence - a.confidence)
            .slice(0, Math.max(1, request.maxCandidates));

        this._logger.info(
            `[SemanticCandidateDiscovery] expanded ${request.keywords.length} keyword(s) to ${terms.length}, ` +
            `discovered ${materialized.length} candidate(s) in ${Date.now() - startedAt}ms.`,
        );

        return {
            candidates: materialized,
            expandedKeywords: terms,
            featureAnalysis,
            statistics: {
                durationMs: Date.now() - startedAt,
                featureAnalysisMs: featureAnalysis.analysisMs,
                baseKeywordCount: request.keywords.length,
                expandedKeywordCount: terms.length,
                candidatesDiscovered: materialized.length,
                vocabularyMatches: materialized.filter(c => c.matchedBusinessTerms.length > 0).length,
                businessEntityMatches: materialized.filter(c =>
                    featureAnalysis.detectedBusinessEntity.length > 0 &&
                    c.matchedTerms.some(t => normalizeToken(t) === normalizeToken(featureAnalysis.detectedBusinessEntity)),
                ).length,
                folderMatches: materialized.filter(c => c.signals.folderSimilarity > 0).length,
                dependencyMatches: dependencyMatchedPaths.size,
                crossLayerMatches: crossLayerResult.paths.size,
                namespaceMatches: materialized.filter(c => c.signals.namespaceSimilarity > 0).length,
                technologyMatches: materialized.filter(c => c.signals.technologySimilarity > 0).length,
                domainMatches: materialized.filter(c => c.signals.domainSimilarity > 0).length,
                crossLayerRelationships: Array.from(crossLayerResult.relationships),
                signalHits: hitCounts,
            },
        };
    }

    private computeSignals(
        file: WorkspaceSemanticFile,
        terms: string[],
        matchedBusinessTerms: string[],
        technologyTerms: string[],
        domainTerms: string[],
    ): SemanticCandidateSignalScores {
        const keywordSimilarity = this.bestTokenSimilarity(file.allTokens, terms);
        const filenameSimilarity = this.bestTokenSimilarity(file.fileNameTokens, terms);
        const folderSimilarity = this.bestTokenSimilarity(file.folderTokens, terms);
        const namespaceSimilarity = this.bestTokenSimilarity(file.namespaceTokens, terms);
        const classNameSimilarity = this.bestTokenSimilarity(file.classTokens, terms);
        const methodSimilarity = this.bestTokenSimilarity(file.methodTokens, terms);
        const symbolSimilarity = this.bestTokenSimilarity(file.symbolTokens, terms);

        const configurationSimilarity = file.isConfiguration
            ? Math.max(0, this.bestTokenSimilarity(file.allTokens, ['config', 'settings', ...terms]) * 0.85)
            : 0;

        const businessVocabularySimilarity = matchedBusinessTerms.length > 0
            ? this.bestTokenSimilarity(file.allTokens, matchedBusinessTerms)
            : 0;

        const technologySimilarity = technologyTerms.length > 0
            ? this.bestTokenSimilarity(file.allTokens, technologyTerms)
            : 0;

        const domainSimilarity = domainTerms.length > 0
            ? Math.max(
                this.bestTokenSimilarity(file.folderTokens, domainTerms),
                this.bestTokenSimilarity(file.symbolTokens, domainTerms),
            )
            : 0;

        return {
            keywordSimilarity,
            businessVocabularySimilarity,
            filenameSimilarity,
            folderSimilarity,
            namespaceSimilarity,
            classNameSimilarity,
            methodSimilarity,
            symbolSimilarity,
            configurationSimilarity,
            dependencyGraphSimilarity: 0,
            crossLayerSimilarity: 0,
            technologySimilarity,
            domainSimilarity,
        };
    }

    private bestTokenSimilarity(tokens: Set<string>, terms: string[]): number {
        if (tokens.size === 0 || terms.length === 0) { return 0; }

        let best = 0;
        for (const term of terms) {
            const score = tokenMatchScore(tokens, term);
            if (score > best) {
                best = score;
            }
        }

        return best;
    }

    private weightedConfidence(signals: SemanticCandidateSignalScores, weights: SemanticSignalWeights): number {
        const weighted =
            signals.keywordSimilarity * weights.keywordSimilarity +
            signals.businessVocabularySimilarity * weights.businessVocabularySimilarity +
            signals.filenameSimilarity * weights.filenameSimilarity +
            signals.folderSimilarity * weights.folderSimilarity +
            signals.namespaceSimilarity * weights.symbolSimilarity +
            signals.classNameSimilarity * weights.classNameSimilarity +
            signals.methodSimilarity * weights.methodSimilarity +
            signals.symbolSimilarity * weights.symbolSimilarity +
            signals.configurationSimilarity * weights.configurationSimilarity +
            signals.dependencyGraphSimilarity * weights.dependencyGraphSimilarity +
            signals.crossLayerSimilarity * weights.crossLayerSimilarity +
            signals.technologySimilarity * weights.keywordSimilarity +
            signals.domainSimilarity * weights.folderSimilarity;

        const totalWeight =
            weights.keywordSimilarity + weights.businessVocabularySimilarity +
            weights.filenameSimilarity + weights.folderSimilarity +
            weights.classNameSimilarity + weights.methodSimilarity + weights.symbolSimilarity +
            weights.configurationSimilarity + weights.dependencyGraphSimilarity +
            weights.crossLayerSimilarity + weights.keywordSimilarity + weights.folderSimilarity;

        if (totalWeight <= 0) { return 0; }
        return Math.round((weighted / totalWeight) * 100);
    }

    private addDependencyNodePath(
        relativePath: string,
        candidates: Map<string, MutableSemanticCandidate>,
        semanticFiles: WorkspaceSemanticFile[],
        matchedPaths: Set<string>,
    ): void {
        if (!relativePath) { return; }
        const normalized = relativePath.replace(/\\/g, '/');
        const file = semanticFiles.find(f => f.file.relativePath === normalized);
        if (!file) { return; }

        const state = this.upsertCandidate(candidates, file);
        state.signals = {
            ...state.signals,
            dependencyGraphSimilarity: Math.max(state.signals.dependencyGraphSimilarity, 0.65),
        };
        state.reasons.add('Dependency graph neighbor of semantic term match');
        matchedPaths.add(normalized);
    }

    private applyCrossLayerExpansion(
        candidates: Map<string, MutableSemanticCandidate>,
        semanticFiles: WorkspaceSemanticFile[],
        terms: string[],
        crossLayerRules: {
            frontendFileHints: string[];
            backendFileHints: string[];
            relationshipChain: string[];
            relationshipTerms: string[];
        },
    ): { paths: Set<string>; relationships: Set<string> } {
        const touched = new Set<string>();
        const relationships = new Set<string>();
        const normalizedTerms = terms.filter(t => t.length > 2);

        const frontendSeeds = semanticFiles.filter(f =>
            f.layer === 'frontend' && this.bestTokenSimilarity(f.allTokens, normalizedTerms) > 0.35,
        );
        const backendSeeds = semanticFiles.filter(f =>
            f.layer === 'backend' && this.bestTokenSimilarity(f.allTokens, normalizedTerms) > 0.35,
        );

        for (const front of frontendSeeds) {
            const stem = path.basename(front.file.fileName, path.extname(front.file.fileName)).toLowerCase();
            const bridge = tokenizeLocal(stem);
            const backMatches = backendSeeds.filter(b => hasIntersection(bridge, b.allTokens) ||
                crossLayerRules.backendFileHints.some(h => b.file.fileName.toLowerCase().includes(h)) ||
                crossLayerRules.relationshipTerms.some(h => b.file.fileName.toLowerCase().includes(h)));

            for (const b of backMatches.slice(0, 5)) {
                const backState = this.upsertCandidate(candidates, b);
                backState.signals = {
                    ...backState.signals,
                    crossLayerSimilarity: Math.max(backState.signals.crossLayerSimilarity, 0.6),
                };
                backState.reasons.add('Cross-layer pair detected (frontend → backend)');
                touched.add(b.file.relativePath);
                relationships.add(`${front.file.fileName} -> ${b.file.fileName}`);

                const frontState = this.upsertCandidate(candidates, front);
                frontState.signals = {
                    ...frontState.signals,
                    crossLayerSimilarity: Math.max(frontState.signals.crossLayerSimilarity, 0.45),
                };
                frontState.reasons.add('Cross-layer pair detected (frontend ↔ backend)');
                touched.add(front.file.relativePath);
            }

            const chainMatches = semanticFiles.filter(candidate =>
                candidate !== front &&
                (hasIntersection(bridge, candidate.allTokens) ||
                crossLayerRules.relationshipChain.some(rel => candidate.file.fileName.toLowerCase().includes(rel))),
            );

            for (const link of chainMatches.slice(0, 8)) {
                const state = this.upsertCandidate(candidates, link);
                state.signals = {
                    ...state.signals,
                    crossLayerSimilarity: Math.max(state.signals.crossLayerSimilarity, 0.52),
                };
                state.reasons.add('Cross-layer relationship chain expansion');
                touched.add(link.file.relativePath);
                relationships.add(`${front.file.fileName} -> ${link.file.fileName}`);
            }
        }

        return { paths: touched, relationships };
    }

    private upsertCandidate(
        candidates: Map<string, MutableSemanticCandidate>,
        file: WorkspaceSemanticFile,
    ): MutableSemanticCandidate {
        const existing = candidates.get(file.file.relativePath);
        if (existing) {
            return existing;
        }

        const created: MutableSemanticCandidate = {
            file,
            signals: zeroSignals(),
            matchedTerms: new Set<string>(),
            matchedBusinessTerms: new Set<string>(),
            reasons: new Set<string>(),
        };
        candidates.set(file.file.relativePath, created);
        return created;
    }

    private toSemanticCandidate(
        state: MutableSemanticCandidate,
        weights: SemanticSignalWeights,
    ): SemanticCandidate {
        const confidence = this.weightedConfidence(state.signals, weights);
        return {
            relativePath: state.file.file.relativePath,
            fileName: state.file.file.fileName,
            language: state.file.file.language,
            estimatedTokenCount: state.file.file.estimatedTokenCount,
            symbolCount: state.file.file.symbolCount,
            lineCount: state.file.file.lineCount,
            confidence,
            signals: state.signals,
            matchedSignals: signalNames(state.signals),
            matchedTerms: Array.from(state.matchedTerms),
            matchedBusinessTerms: Array.from(state.matchedBusinessTerms),
            reasons: Array.from(state.reasons),
        };
    }

    private extractDomainTerms(featureAnalysis: FeatureAnalysis): string[] {
        const fromIntent = featureAnalysis.intentAnalysis?.matchedDomain
            ? [featureAnalysis.intentAnalysis.matchedDomain]
            : [];

        return Array.from(new Set([
            ...fromIntent,
            featureAnalysis.detectedFeature,
            featureAnalysis.detectedBusinessEntity,
        ].map(normalizeToken).filter(v => v.length > 1)));
    }
}

function zeroSignals(): SemanticCandidateSignalScores {
    return {
        keywordSimilarity: 0,
        businessVocabularySimilarity: 0,
        filenameSimilarity: 0,
        folderSimilarity: 0,
        namespaceSimilarity: 0,
        classNameSimilarity: 0,
        methodSimilarity: 0,
        symbolSimilarity: 0,
        configurationSimilarity: 0,
        dependencyGraphSimilarity: 0,
        crossLayerSimilarity: 0,
        technologySimilarity: 0,
        domainSimilarity: 0,
    };
}

function maxSignals(
    left: SemanticCandidateSignalScores,
    right: SemanticCandidateSignalScores,
): SemanticCandidateSignalScores {
    return {
        keywordSimilarity: Math.max(left.keywordSimilarity, right.keywordSimilarity),
        businessVocabularySimilarity: Math.max(left.businessVocabularySimilarity, right.businessVocabularySimilarity),
        filenameSimilarity: Math.max(left.filenameSimilarity, right.filenameSimilarity),
        folderSimilarity: Math.max(left.folderSimilarity, right.folderSimilarity),
        namespaceSimilarity: Math.max(left.namespaceSimilarity, right.namespaceSimilarity),
        classNameSimilarity: Math.max(left.classNameSimilarity, right.classNameSimilarity),
        methodSimilarity: Math.max(left.methodSimilarity, right.methodSimilarity),
        symbolSimilarity: Math.max(left.symbolSimilarity, right.symbolSimilarity),
        configurationSimilarity: Math.max(left.configurationSimilarity, right.configurationSimilarity),
        dependencyGraphSimilarity: Math.max(left.dependencyGraphSimilarity, right.dependencyGraphSimilarity),
        crossLayerSimilarity: Math.max(left.crossLayerSimilarity, right.crossLayerSimilarity),
        technologySimilarity: Math.max(left.technologySimilarity, right.technologySimilarity),
        domainSimilarity: Math.max(left.domainSimilarity, right.domainSimilarity),
    };
}

function addReasons(candidate: MutableSemanticCandidate, signals: SemanticCandidateSignalScores): void {
    if (signals.keywordSimilarity > 0) { candidate.reasons.add('Keyword similarity'); }
    if (signals.businessVocabularySimilarity > 0) { candidate.reasons.add('Business vocabulary expansion'); }
    if (signals.filenameSimilarity > 0) { candidate.reasons.add('Filename similarity'); }
    if (signals.folderSimilarity > 0) { candidate.reasons.add('Folder similarity'); }
    if (signals.namespaceSimilarity > 0) { candidate.reasons.add('Namespace similarity'); }
    if (signals.classNameSimilarity > 0) { candidate.reasons.add('Class-name similarity'); }
    if (signals.methodSimilarity > 0) { candidate.reasons.add('Method similarity'); }
    if (signals.symbolSimilarity > 0) { candidate.reasons.add('Symbol similarity'); }
    if (signals.configurationSimilarity > 0) { candidate.reasons.add('Configuration similarity'); }
    if (signals.dependencyGraphSimilarity > 0) { candidate.reasons.add('Dependency graph relationship'); }
    if (signals.crossLayerSimilarity > 0) { candidate.reasons.add('Cross-layer relationship'); }
    if (signals.technologySimilarity > 0) { candidate.reasons.add('Technology similarity'); }
    if (signals.domainSimilarity > 0) { candidate.reasons.add('Domain similarity'); }
}

function accumulateSignalHits(signals: SemanticCandidateSignalScores, hitCounts: Record<string, number>): void {
    for (const [k, v] of Object.entries(signals)) {
        if (v > 0) {
            hitCounts[k] = (hitCounts[k] ?? 0) + 1;
        }
    }
}

function matchesAny(tokens: Set<string>, term: string): boolean {
    return tokenMatchScore(tokens, term) > 0;
}

function tokenMatchScore(tokens: Set<string>, term: string): number {
    const t = normalizeToken(term);
    if (t.length < 2) { return 0; }

    if (tokens.has(t)) { return 1.0; }

    for (const token of tokens) {
        if (token.includes(t) || t.includes(token)) {
            return 0.78;
        }
        if (token.startsWith(t) || t.startsWith(token)) {
            return 0.7;
        }
        if (diceCoefficient(token, t) >= 0.75) {
            return 0.62;
        }
    }

    return 0;
}

function normalizeToken(value: string): string {
    return String(value).toLowerCase().replace(/[^a-z0-9]/g, '').trim();
}

function diceCoefficient(a: string, b: string): number {
    if (a.length < 2 || b.length < 2) { return 0; }

    const aBigrams = new Map<string, number>();
    for (let i = 0; i < a.length - 1; i++) {
        const bi = a.substring(i, i + 2);
        aBigrams.set(bi, (aBigrams.get(bi) ?? 0) + 1);
    }

    let overlap = 0;
    for (let i = 0; i < b.length - 1; i++) {
        const bi = b.substring(i, i + 2);
        const count = aBigrams.get(bi) ?? 0;
        if (count > 0) {
            aBigrams.set(bi, count - 1);
            overlap++;
        }
    }

    return (2 * overlap) / (a.length - 1 + b.length - 1);
}

function tokenizeLocal(text: string): Set<string> {
    const normalized = text
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .toLowerCase();

    return new Set(normalized
        .split(/[^a-z0-9]+/)
        .map(t => t.trim())
        .filter(t => t.length > 1));
}

function hasIntersection(left: Set<string>, right: Set<string>): boolean {
    for (const item of left) {
        if (right.has(item)) { return true; }
    }
    return false;
}

function signalNames(signals: SemanticCandidateSignalScores): string[] {
    return Object.entries(signals)
        .filter(([, value]) => value > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([name]) => name);
}
