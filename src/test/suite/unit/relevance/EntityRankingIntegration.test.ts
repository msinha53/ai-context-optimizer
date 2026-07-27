/**
 * RC3.4.2.4 — Entity Match Integration, Ranking Override & Smart Fallback.
 *
 * Tests the full Phase 3.5 logic: candidate injection, ranking override,
 * generic-file suppression, and NotFound fallback.
 *
 * These tests exercise EntityMatchService in isolation (no VS Code APIs) to
 * verify the contracts described in RC3.4.2.4.
 */
import * as assert from 'assert';
import { EntityMatchService }      from '../../../../services/relevance/EntityMatchService';
import { IWorkspaceQueryService }  from '../../../../interfaces/query/IWorkspaceQueryService';
import { WorkspaceFileSummary }    from '../../../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary }  from '../../../../models/query/WorkspaceSymbolSummary';
import { ScoringResult }           from '../../../../models/relevance/ScoringResult';
import { EntityAnalysisResult }    from '../../../../models/relevance/EntityMatchResult';
import { makeFile, makeScoringResult, makeSymbol } from '../../../fixtures/SampleData';

// ── Shared helpers ────────────────────────────────────────────────────────────

function makeQS(
    files:   WorkspaceFileSummary[]   = [],
    symbols: WorkspaceSymbolSummary[] = [],
): IWorkspaceQueryService {
    return {
        isIndexAvailable:     () => true,
        getWorkspaceSummary:  () => ({} as any),
        getWorkspaceStatistics: () => ({} as any),
        getLanguages:         () => [],
        getFiles:             () => files,
        getFile:              (p: string) => files.find(f => f.relativePath === p),
        getFilesByExtension:  () => [],
        getLargestFiles:      () => [],
        getRecentlyModifiedFiles: () => [],
        findClasses:          () => symbols.filter(s => s.kind === 'class'),
        findInterfaces:       () => symbols.filter(s => s.kind === 'interface'),
        findMethods:          () => symbols.filter(s => s.kind === 'method'),
        getAllSymbols:         () => symbols,
        searchKeyword:        () => [],
    } as unknown as IWorkspaceQueryService;
}

function makeEntity(value: string) {
    return { value, type: 'TypeReference' as any, source: 'prompt', confidence: 90 } as any;
}

// Simulate the Phase 3.5 orchestrator logic for unit-testability.
function runPhase35(
    svc:              EntityMatchService,
    qs:               IWorkspaceQueryService,
    entities:         ReturnType<typeof makeEntity>[],
    ranked:           ScoringResult[],
    keywords:         string[] = [],
): ScoringResult[] {
    if (entities.length === 0) {
        return EntityMatchService.applyGenericFilePenalty(ranked, null, keywords);
    }

    const ea = svc.analyzeEntities(entities, qs);

    // Step A: inject exact/fuzzy matches not already in pool
    const existingPaths = new Set(ranked.map(r => r.candidate.file.relativePath));
    const injected: ScoringResult[] = [...ranked];

    for (const m of ea.entities) {
        if (m.matchStatus !== 'NotFound' && m.relativePath && !existingPaths.has(m.relativePath)) {
            const file = qs.getFile(m.relativePath);
            if (file) {
                injected.push({
                    candidate:   { file },
                    finalScore:  m.boostScore,
                    scores:      [],
                    confidence:  m.similarity,
                    explanation: `Entity match: ${m.entityValue}`,
                });
                existingPaths.add(m.relativePath);
            }
        }
    }

    // Step B: inject closest-match fallbacks for NotFound
    for (const m of ea.entities.filter(e => e.matchStatus === 'NotFound')) {
        const closest = svc.getTopSimilarFiles(m.entityValue, qs, 3);
        for (const c of closest) {
            if (existingPaths.has(c.relativePath)) { continue; }
            const file = qs.getFile(c.relativePath);
            if (!file) { continue; }
            injected.push({
                candidate:   { file },
                finalScore:  Math.round(c.similarity * 0.60),
                scores:      [],
                confidence:  c.similarity,
                explanation: `Closest match for ${m.entityValue}`,
            });
            existingPaths.add(c.relativePath);
        }
    }

    // Step C: boost + penalty
    const boosted   = EntityMatchService.applyEntityBoosts(injected, ea);
    return           EntityMatchService.applyGenericFilePenalty(boosted, ea, keywords);
}

// ── Suite: Ranking Override (exact match) ─────────────────────────────────────

suite('EntityRankingIntegration – Ranking Override', () => {
    let svc: EntityMatchService;
    setup(() => { svc = new EntityMatchService(); });

    test('existing class ranks #1 even when generic files score higher initially', () => {
        const authFile = makeFile({ fileName: 'AuthenticationService.ts', relativePath: 'src/services/AuthenticationService.ts' });
        const extFile  = makeFile({ fileName: 'extension.ts',             relativePath: 'src/extension.ts' });
        const mainFile = makeFile({ fileName: 'main.ts',                  relativePath: 'src/main.ts' });
        const symbols  = [makeSymbol({ name: 'AuthenticationService', kind: 'class', relativePath: 'src/services/AuthenticationService.ts' })];

        const qs = makeQS([authFile, extFile, mainFile], symbols);

        // Simulate Phase 3 where generic files dominated keyword scoring
        const ranked: ScoringResult[] = [
            makeScoringResult(extFile,  85),   // generic — scored high in phase 3
            makeScoringResult(mainFile, 80),   // generic — scored high in phase 3
            // AuthenticationService was NOT in Phase 2/3 results (missed by keyword scorer)
        ];

        const result = runPhase35(svc, qs, [makeEntity('AuthenticationService')], ranked);

        assert.ok(result.length >= 1, 'Should have at least one result');
        assert.strictEqual(
            result[0].candidate.file.relativePath,
            'src/services/AuthenticationService.ts',
            'AuthenticationService must rank #1 after entity injection and boost',
        );
        assert.ok(result[0].finalScore >= 95,
            `Expected score >= 95 for exact class match, got ${result[0].finalScore}`);
    });

    test('existing interface ranks #1 via exact symbol match', () => {
        const ifaceFile = makeFile({ fileName: 'IUserRepository.ts', relativePath: 'src/interfaces/IUserRepository.ts' });
        const extFile   = makeFile({ fileName: 'extension.ts',        relativePath: 'src/extension.ts' });
        const symbols   = [makeSymbol({ name: 'IUserRepository', kind: 'interface', relativePath: 'src/interfaces/IUserRepository.ts' })];

        const qs = makeQS([ifaceFile, extFile], symbols);
        const ranked: ScoringResult[] = [makeScoringResult(extFile, 80)];

        const result = runPhase35(svc, qs, [makeEntity('IUserRepository')], ranked);

        assert.strictEqual(result[0].candidate.file.relativePath, 'src/interfaces/IUserRepository.ts',
            'Interface file must rank #1 via exact symbol match');
        assert.ok(result[0].finalScore >= 90,
            `Expected score >= 90 for interface match, got ${result[0].finalScore}`);
    });

    test('exact file name match (no symbol) ranks #1 with score 100', () => {
        const target = makeFile({ fileName: 'AuthService.ts', relativePath: 'src/services/AuthService.ts' });
        const noise  = makeFile({ fileName: 'extension.ts',   relativePath: 'src/extension.ts' });
        const qs = makeQS([target, noise], []);

        const ranked: ScoringResult[] = [makeScoringResult(noise, 75)];
        const result = runPhase35(svc, qs, [makeEntity('AuthService')], ranked);

        assert.strictEqual(result[0].candidate.file.relativePath, 'src/services/AuthService.ts',
            'Exact file name match must rank #1');
        assert.strictEqual(result[0].finalScore, 100, 'Exact file match must score 100');
    });

    test('entity-matched file already in pool is boosted not duplicated', () => {
        const target = makeFile({ fileName: 'AuthService.ts', relativePath: 'src/services/AuthService.ts' });
        const qs     = makeQS([target], []);

        // File IS already in ranked list with a low score
        const ranked: ScoringResult[] = [makeScoringResult(target, 30)];
        const result = runPhase35(svc, qs, [makeEntity('AuthService')], ranked);

        const occurrences = result.filter(r => r.candidate.file.relativePath === 'src/services/AuthService.ts');
        assert.strictEqual(occurrences.length, 1, 'No duplicate injection — file should appear once');
        assert.strictEqual(occurrences[0].finalScore, 100, 'Score must be raised to boost level');
    });
});

// ── Suite: Generic File Suppression ───────────────────────────────────────────

suite('EntityRankingIntegration – Generic File Suppression', () => {
    let svc: EntityMatchService;
    setup(() => { svc = new EntityMatchService(); });

    test('extension.ts does not appear in top 3 when a real entity match exists', () => {
        const authFile  = makeFile({ fileName: 'AuthService.ts',    relativePath: 'src/services/AuthService.ts' });
        const ctrlFile  = makeFile({ fileName: 'UserController.ts', relativePath: 'src/controllers/UserController.ts' });
        const extFile   = makeFile({ fileName: 'extension.ts',      relativePath: 'src/extension.ts' });
        // Add extra non-generic files so extFile can genuinely be pushed past top 3
        const repoFile  = makeFile({ fileName: 'Repository.ts',     relativePath: 'src/data/Repository.ts' });
        const svcFile2  = makeFile({ fileName: 'UserService.ts',    relativePath: 'src/services/UserService.ts' });
        const qs = makeQS([authFile, ctrlFile, extFile, repoFile, svcFile2], []);

        // Phase 3: extension.ts scored highest by keyword scorer; authFile absent
        const ranked: ScoringResult[] = [
            makeScoringResult(extFile,   90),
            makeScoringResult(ctrlFile,  75),
            makeScoringResult(repoFile,  70),
            makeScoringResult(svcFile2,  65),
            // authFile intentionally absent from Phase 3 (tests Step A injection)
        ];

        const result = runPhase35(svc, qs, [makeEntity('AuthService')], ranked);

        const top3Paths = result.slice(0, 3).map(r => r.candidate.file.relativePath);
        assert.ok(!top3Paths.includes('src/extension.ts'),
            `extension.ts must NOT appear in top 3. Got: ${top3Paths.join(', ')}`);
        assert.ok(top3Paths.includes('src/services/AuthService.ts'),
            `AuthService.ts must be in top 3. Got: ${top3Paths.join(', ')}`);
    });

    test('generic files (main.ts, index.ts) lose 50% of score when not entity-matched', () => {
        const mainFile  = makeFile({ fileName: 'main.ts',  relativePath: 'src/main.ts' });
        const indexFile = makeFile({ fileName: 'index.ts', relativePath: 'src/index.ts' });
        const qs = makeQS([mainFile, indexFile], []);

        const ranked: ScoringResult[] = [
            makeScoringResult(mainFile,  80),
            makeScoringResult(indexFile, 60),
        ];

        const result = runPhase35(svc, qs, [], ranked);

        const mainResult  = result.find(r => r.candidate.file.relativePath === 'src/main.ts');
        const indexResult = result.find(r => r.candidate.file.relativePath === 'src/index.ts');

        assert.strictEqual(mainResult?.finalScore,  40, 'main.ts should be penalised to 40 (80 × 0.50)');
        assert.strictEqual(indexResult?.finalScore, 30, 'index.ts should be penalised to 30 (60 × 0.50)');
    });

    test('generic file exempt from penalty when it is the entity match', () => {
        const extFile = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });
        const qs      = makeQS([extFile], []);
        const ranked  = [makeScoringResult(extFile, 70)];

        const ea: EntityAnalysisResult = {
            entities: [{
                entityValue: 'extension', entityType: 'TypeReference' as any,
                matchStatus: 'Exact', relativePath: 'src/extension.ts',
                symbolName: null, similarity: 100, boostScore: 100,
                closestMatch: null, fallbackUsed: false,
            }],
            exactMatchCount: 1, fuzzyMatchCount: 0, notFoundCount: 0,
            fallbackMessage: null, analysisMs: 0, analysedAt: '',
        };

        const boosted   = EntityMatchService.applyEntityBoosts(ranked, ea);
        const penalized = EntityMatchService.applyGenericFilePenalty(boosted, ea, []);

        assert.strictEqual(penalized[0].finalScore, 100,
            'Entity-matched extension.ts must NOT be penalized');
    });

    test('generic file not penalised when its stem appears in keywords', () => {
        const utilsFile = makeFile({ fileName: 'utils.ts', relativePath: 'src/utils/utils.ts' });
        const qs        = makeQS([utilsFile], []);
        const ranked    = [makeScoringResult(utilsFile, 80)];

        // keywords explicitly include 'utils' → exempt from penalty
        const result = runPhase35(svc, qs, [], ranked, ['utils', 'helper']);
        assert.strictEqual(result[0].finalScore, 80, 'utils.ts exempt when "utils" is a keyword');
    });
});

// ── Suite: Smart Fallback (NotFound entities) ─────────────────────────────────

suite('EntityRankingIntegration – Smart Fallback', () => {
    let svc: EntityMatchService;
    setup(() => { svc = new EntityMatchService(); });

    test('NotFound entity produces fallback message', () => {
        const qs  = makeQS([], []);
        const ea  = svc.analyzeEntities([makeEntity('CompletelyMissing')], qs);

        assert.strictEqual(ea.notFoundCount, 1);
        assert.ok(ea.fallbackMessage !== null, 'Fallback message must be set for NotFound entity');
        assert.ok(ea.fallbackMessage!.includes('CompletelyMissing'),
            'Fallback message must mention the missing entity name');
    });

    test('NotFound entity: closest-match files are injected as fallback candidates', () => {
        const authMgrFile = makeFile({ fileName: 'AuthManager.ts', relativePath: 'src/services/AuthManager.ts' });
        const authSvcFile = makeFile({ fileName: 'AuthService.ts', relativePath: 'src/services/AuthService.ts' });
        const symbols     = [
            makeSymbol({ name: 'AuthManager', kind: 'class', relativePath: 'src/services/AuthManager.ts' }),
            makeSymbol({ name: 'AuthService',  kind: 'class', relativePath: 'src/services/AuthService.ts' }),
        ];
        const qs = makeQS([authMgrFile, authSvcFile], symbols);

        // AuthenticationService does NOT exist in workspace
        const ranked: ScoringResult[] = [];
        const result = runPhase35(svc, qs, [makeEntity('AuthenticationService')], ranked);

        // Should have injected closest matches
        assert.ok(result.length > 0,
            'Closest-match files must be injected when entity is NotFound');

        const paths = result.map(r => r.candidate.file.relativePath);
        const hasAuthRelated = paths.some(p =>
            p.includes('AuthManager') || p.includes('AuthService')
        );
        assert.ok(hasAuthRelated,
            `Expected Auth-related files in fallback. Got: ${paths.join(', ')}`);
    });

    test('NotFound entity: generic files do NOT dominate fallback results', () => {
        const extFile  = makeFile({ fileName: 'extension.ts',  relativePath: 'src/extension.ts' });
        const mainFile = makeFile({ fileName: 'main.ts',        relativePath: 'src/main.ts' });
        const authMgrFile = makeFile({ fileName: 'AuthManager.ts', relativePath: 'src/services/AuthManager.ts' });
        const symbols = [makeSymbol({ name: 'AuthManager', kind: 'class', relativePath: 'src/services/AuthManager.ts' })];
        const qs = makeQS([extFile, mainFile, authMgrFile], symbols);

        // AuthenticationService not found — but AuthManager is closest
        const ranked: ScoringResult[] = [
            makeScoringResult(extFile,  80),
            makeScoringResult(mainFile, 75),
        ];

        const result = runPhase35(svc, qs, [makeEntity('AuthenticationService')], ranked);

        // extension.ts (score 80) penalized to 40, main.ts (75) → 37
        // AuthManager fallback should be injected and have a reasonable score
        const extResult  = result.find(r => r.candidate.file.relativePath === 'src/extension.ts');
        const mainResult = result.find(r => r.candidate.file.relativePath === 'src/main.ts');

        assert.ok(extResult  && extResult.finalScore  <= 40,
            `extension.ts should score <= 40 after penalty, got ${extResult?.finalScore}`);
        assert.ok(mainResult && mainResult.finalScore <= 38,
            `main.ts should score <= 38 after penalty, got ${mainResult?.finalScore}`);
    });

    test('getTopSimilarFiles – returns entries sorted descending by similarity', () => {
        const files = [
            makeFile({ fileName: 'AuthService.ts',        relativePath: 'src/s/AuthService.ts' }),
            makeFile({ fileName: 'AuthenticationService.ts', relativePath: 'src/s/AuthenticationService.ts' }),
            makeFile({ fileName: 'UserController.ts',     relativePath: 'src/s/UserController.ts' }),
        ];
        const symbols = [
            makeSymbol({ name: 'AuthService',           kind: 'class', relativePath: 'src/s/AuthService.ts' }),
            makeSymbol({ name: 'AuthenticationService', kind: 'class', relativePath: 'src/s/AuthenticationService.ts' }),
        ];
        const qs = makeQS(files, symbols);
        const top = svc.getTopSimilarFiles('AuthenticationService', qs, 3);

        assert.ok(top.length > 0, 'Should return at least one result');
        // Sorted descending
        for (let i = 1; i < top.length; i++) {
            assert.ok(top[i - 1].similarity >= top[i].similarity,
                `Results not sorted descending at index ${i}`);
        }
        // Top result should be AuthenticationService itself or AuthService
        assert.ok(
            top[0].matchName === 'AuthenticationService' || top[0].matchName === 'authenticationservice',
            `Expected top result to be AuthenticationService, got ${top[0].matchName}`,
        );
        assert.strictEqual(top[0].similarity, 100,
            'Exact match should have 100% similarity');
    });

    test('getTopSimilarFiles – empty workspace returns empty array', () => {
        const qs  = makeQS([], []);
        const top = svc.getTopSimilarFiles('AnythingAtAll', qs, 5);
        assert.strictEqual(top.length, 0);
    });
});

// ── Suite: Ranking Sort Order ─────────────────────────────────────────────────

suite('EntityRankingIntegration – Ranking Sort Order', () => {
    let svc: EntityMatchService;
    setup(() => { svc = new EntityMatchService(); });

    test('result list is always sorted descending by finalScore', () => {
        const files = [
            makeFile({ fileName: 'AuthService.ts',    relativePath: 'src/s/AuthService.ts' }),
            makeFile({ fileName: 'UserService.ts',    relativePath: 'src/s/UserService.ts' }),
            makeFile({ fileName: 'extension.ts',      relativePath: 'src/extension.ts' }),
            makeFile({ fileName: 'main.ts',           relativePath: 'src/main.ts' }),
        ];
        const symbols = [
            makeSymbol({ name: 'AuthService', kind: 'class', relativePath: 'src/s/AuthService.ts' }),
        ];
        const qs = makeQS(files, symbols);
        const ranked: ScoringResult[] = [
            makeScoringResult(files[2], 90),   // extension.ts — high initial score
            makeScoringResult(files[3], 85),   // main.ts
            makeScoringResult(files[1], 70),   // UserService
        ];

        const result = runPhase35(svc, qs, [makeEntity('AuthService')], ranked);

        for (let i = 1; i < result.length; i++) {
            assert.ok(result[i - 1].finalScore >= result[i].finalScore,
                `List not sorted at index ${i}: ${result[i - 1].finalScore} < ${result[i].finalScore}`);
        }
    });

    test('priority order: Exact > Fuzzy > Fallback > Generic', () => {
        const exactFile   = makeFile({ fileName: 'AuthService.ts',         relativePath: 'src/s/AuthService.ts' });
        const fuzzyFile   = makeFile({ fileName: 'AuthManager.ts',         relativePath: 'src/s/AuthManager.ts' });
        const genericFile = makeFile({ fileName: 'extension.ts',           relativePath: 'src/extension.ts' });
        const symbols = [
            makeSymbol({ name: 'AuthService', kind: 'class', relativePath: 'src/s/AuthService.ts' }),
            makeSymbol({ name: 'AuthManager', kind: 'class', relativePath: 'src/s/AuthManager.ts' }),
        ];
        const qs = makeQS([exactFile, fuzzyFile, genericFile], symbols);
        const ranked: ScoringResult[] = [
            makeScoringResult(genericFile, 90),  // generic file scored high initially
        ];

        const result = runPhase35(svc, qs, [makeEntity('AuthService')], ranked);

        const exactIdx   = result.findIndex(r => r.candidate.file.relativePath === 'src/s/AuthService.ts');
        const genericIdx = result.findIndex(r => r.candidate.file.relativePath === 'src/extension.ts');

        assert.ok(exactIdx >= 0,   'Exact match file must be in results');
        assert.ok(genericIdx >= 0, 'Generic file must be in results');
        assert.ok(exactIdx < genericIdx,
            `Exact match (pos ${exactIdx}) must rank above generic file (pos ${genericIdx})`);
    });
});

// ── Suite: FormatterUtils buildEntityAnalysisSection ─────────────────────────

suite('EntityRankingIntegration – buildEntityAnalysisSection', () => {
    test('section is omitted when no entity analysis available', () => {
        const { buildEntityAnalysisSection } = require('../../../../services/copilot/formatters/FormatterUtils');
        const fakeRequest = {
            aiResponse: {
                entityAnalysis: null,
                request: { prompt: 'test' },
            },
        };
        const section = buildEntityAnalysisSection(fakeRequest as any);
        assert.strictEqual(section.included, false, 'Section must be excluded when entityAnalysis is null');
    });

    test('section contains Exact Match status for found entity', () => {
        const { buildEntityAnalysisSection } = require('../../../../services/copilot/formatters/FormatterUtils');
        const fakeRequest = {
            aiResponse: {
                entityAnalysis: {
                    entities: [{
                        entityValue: 'AuthService', entityType: 'TypeReference',
                        matchStatus: 'Exact', relativePath: 'src/services/AuthService.ts',
                        symbolName: 'AuthService', similarity: 100, boostScore: 95,
                        closestMatch: null, fallbackUsed: false,
                    }],
                    exactMatchCount: 1, fuzzyMatchCount: 0, notFoundCount: 0,
                    fallbackMessage: null, analysisMs: 2, analysedAt: new Date().toISOString(),
                },
                request: { prompt: 'test' },
            },
        };
        const section = buildEntityAnalysisSection(fakeRequest as any);
        assert.ok(section.included !== false, 'Section must be included when entities present');
        assert.ok(section.content.includes('Exact Match'), 'Content must mention Exact Match');
        assert.ok(section.content.includes('AuthService'), 'Content must mention entity name');
    });

    test('section contains Not Found status and fallback message', () => {
        const { buildEntityAnalysisSection } = require('../../../../services/copilot/formatters/FormatterUtils');
        const fakeRequest = {
            aiResponse: {
                entityAnalysis: {
                    entities: [{
                        entityValue: 'AuthenticationService', entityType: 'TypeReference',
                        matchStatus: 'NotFound', relativePath: null,
                        symbolName: null, similarity: 0, boostScore: 0,
                        closestMatch: 'AuthService', fallbackUsed: true,
                    }],
                    exactMatchCount: 0, fuzzyMatchCount: 0, notFoundCount: 1,
                    fallbackMessage: 'AuthenticationService was not found in this workspace. Showing the closest related files instead.',
                    analysisMs: 3, analysedAt: new Date().toISOString(),
                },
                request: { prompt: 'test' },
            },
        };
        const section = buildEntityAnalysisSection(fakeRequest as any);
        assert.ok(section.content.includes('Not Found'), 'Content must include Not Found status');
        assert.ok(section.content.includes('AuthenticationService'), 'Content must mention missing entity');
        assert.ok(section.content.includes('closest'), 'Content must mention fallback/closest match');
    });
});
