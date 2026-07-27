import * as assert from 'assert';
import { EntityMatchService }       from '../../../../services/relevance/EntityMatchService';
import { IWorkspaceQueryService }   from '../../../../interfaces/query/IWorkspaceQueryService';
import { IntentEntity }             from '../../../../models/intent/IntentEntity';
import { WorkspaceFileSummary }     from '../../../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary }   from '../../../../models/query/WorkspaceSymbolSummary';
import { makeFile, makeScoringResult, makeSymbol } from '../../../fixtures/SampleData';
import { EntityAnalysisResult }     from '../../../../models/relevance/EntityMatchResult';

// ── Minimal mock IWorkspaceQueryService ───────────────────────────────────────

function makeQueryService(
    files:   WorkspaceFileSummary[]   = [],
    symbols: WorkspaceSymbolSummary[] = [],
): IWorkspaceQueryService {
    return {
        isIndexAvailable: () => true,
        getWorkspaceSummary:    () => ({ isIndexAvailable: true, fileCount: files.length, symbolCount: symbols.length, totalSizeBytes: 0, languages: [], indexedAt: new Date().toISOString() } as any),
        getWorkspaceStatistics: () => ({} as any),
        getLanguages:           () => [],
        getFiles:               () => files,
        getFile:                (p: string) => files.find(f => f.relativePath === p),
        getFilesByExtension:    () => [],
        getLargestFiles:        () => [],
        getRecentlyModifiedFiles: () => [],
        findClasses:            (kw?: string) => symbols.filter(s => s.kind === 'class'     && (!kw || s.name.toLowerCase().includes(kw.toLowerCase()))),
        findInterfaces:         (kw?: string) => symbols.filter(s => s.kind === 'interface' && (!kw || s.name.toLowerCase().includes(kw.toLowerCase()))),
        findMethods:            (kw?: string) => symbols.filter(s => s.kind === 'method'    && (!kw || s.name.toLowerCase().includes(kw.toLowerCase()))),
        getAllSymbols:           () => symbols,
        searchKeyword:          () => [],
    } as unknown as IWorkspaceQueryService;
}

function makeEntity(value: string, type: string = 'TypeReference'): IntentEntity {
    return { value, type: type as any, source: 'prompt', confidence: 90 } as unknown as IntentEntity;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('EntityMatchService – RC3.4.2.3', () => {

    let svc: EntityMatchService;
    setup(() => { svc = new EntityMatchService(); });

    // ── analyzeEntities ───────────────────────────────────────────────────────

    test('analyzeEntities – returns empty result when no entities supplied', () => {
        const qs  = makeQueryService();
        const res = svc.analyzeEntities([], qs);
        assert.strictEqual(res.entities.length,    0);
        assert.strictEqual(res.exactMatchCount,    0);
        assert.strictEqual(res.fuzzyMatchCount,    0);
        assert.strictEqual(res.notFoundCount,      0);
        assert.strictEqual(res.fallbackMessage,    null);
    });

    test('analyzeEntities – exact file-name match (stem comparison)', () => {
        const files = [
            makeFile({ fileName: 'AuthService.ts', relativePath: 'src/services/AuthService.ts' }),
        ];
        const qs  = makeQueryService(files, []);
        const res = svc.analyzeEntities([makeEntity('AuthService')], qs);

        assert.strictEqual(res.exactMatchCount,          1);
        assert.strictEqual(res.entities[0].matchStatus,  'Exact');
        assert.strictEqual(res.entities[0].similarity,   100);
        assert.strictEqual(res.entities[0].relativePath, 'src/services/AuthService.ts');
        assert.strictEqual(res.entities[0].boostScore,   100);
        assert.strictEqual(res.fallbackMessage,          null);
    });

    test('analyzeEntities – exact class symbol match', () => {
        const files   = [makeFile({ fileName: 'TokenService.ts', relativePath: 'src/services/TokenService.ts' })];
        const symbols = [makeSymbol({ name: 'TokenService', kind: 'class', relativePath: 'src/services/TokenService.ts' })];
        // Search by symbol (no exact file stem match on "tokenservice" → "tokenservice")
        const qs = makeQueryService(files, symbols);

        const entity = makeEntity('TokenService');
        const res = svc.analyzeEntities([entity], qs);

        // File-level match fires first (stem === 'tokenservice')
        assert.strictEqual(res.entities[0].matchStatus, 'Exact');
        assert.strictEqual(res.entities[0].boostScore >= 95, true,
            'boost should be at least file-level or class-level');
    });

    test('analyzeEntities – fuzzy match for close-but-not-exact name', () => {
        const files   = [makeFile({ fileName: 'WorkspaceIndexerService.ts', relativePath: 'src/services/WorkspaceIndexerService.ts' })];
        const symbols = [makeSymbol({ name: 'WorkspaceIndexerService', kind: 'class', relativePath: 'src/services/WorkspaceIndexerService.ts' })];
        const qs  = makeQueryService(files, symbols);

        // 'WorkspaceIndexer' vs 'WorkspaceIndexerService'
        // Levenshtein distance = 7 (adding 'Service'), max length = 23
        // similarity = round((1 - 7/23) * 100) = 70% >= 65% threshold
        const res = svc.analyzeEntities([makeEntity('WorkspaceIndexer')], qs);

        const m = res.entities[0];
        assert.ok(m.matchStatus === 'Exact' || m.matchStatus === 'Fuzzy',
            'Expected Exact or Fuzzy, got ' + m.matchStatus);
        assert.ok(m.similarity >= 65, 'Expected similarity ≥ 65%, got ' + m.similarity);
    });

    test('analyzeEntities – NotFound entity sets boostScore to 0', () => {
        const qs  = makeQueryService([], []);
        const res = svc.analyzeEntities([makeEntity('CompletelyUnknownClass')], qs);

        assert.strictEqual(res.entities[0].matchStatus, 'NotFound');
        assert.strictEqual(res.entities[0].boostScore,  0);
        assert.strictEqual(res.notFoundCount,            1);
        assert.ok(res.fallbackMessage !== null, 'Expected a fallback message when entity not found');
    });

    test('analyzeEntities – fallback message omitted when all entities match', () => {
        const files = [makeFile({ fileName: 'AuthService.ts', relativePath: 'src/services/AuthService.ts' })];
        const qs    = makeQueryService(files, []);
        const res   = svc.analyzeEntities([makeEntity('AuthService')], qs);
        assert.strictEqual(res.fallbackMessage, null);
    });

    test('analyzeEntities – analysisMs and analysedAt are populated', () => {
        const qs  = makeQueryService();
        const res = svc.analyzeEntities([], qs);
        assert.ok(typeof res.analysisMs === 'number', 'analysisMs should be a number');
        assert.ok(res.analysedAt.length > 0,          'analysedAt should be an ISO timestamp');
    });

    // ── applyEntityBoosts ─────────────────────────────────────────────────────

    test('applyEntityBoosts – no boostMap entries → results unchanged', () => {
        const files = [
            makeFile({ relativePath: 'src/services/AuthService.ts' }),
            makeFile({ relativePath: 'src/utils/logger.ts' }),
        ];
        const results = files.map((f, i) => makeScoringResult(f, 80 - i * 10));
        const ea: EntityAnalysisResult = {
            entities: [], exactMatchCount: 0, fuzzyMatchCount: 0, notFoundCount: 0,
            fallbackMessage: null, analysisMs: 0, analysedAt: '',
        };

        const boosted = EntityMatchService.applyEntityBoosts(results, ea);
        assert.strictEqual(boosted[0].finalScore, 80);
        assert.strictEqual(boosted[1].finalScore, 70);
    });

    test('applyEntityBoosts – matched file score raised to boostScore', () => {
        const files   = [makeFile({ relativePath: 'src/services/AuthService.ts' })];
        const results = [makeScoringResult(files[0], 40)];  // low initial score
        const ea: EntityAnalysisResult = {
            entities: [{
                entityValue: 'AuthService', entityType: 'TypeReference' as any,
                matchStatus: 'Exact', relativePath: 'src/services/AuthService.ts',
                symbolName: null, similarity: 100, boostScore: 100,
                closestMatch: null, fallbackUsed: false,
            }],
            exactMatchCount: 1, fuzzyMatchCount: 0, notFoundCount: 0,
            fallbackMessage: null, analysisMs: 0, analysedAt: '',
        };

        const boosted = EntityMatchService.applyEntityBoosts(results, ea);
        assert.strictEqual(boosted[0].finalScore, 100, 'Expected score to be raised to boostScore');
    });

    test('applyEntityBoosts – score already above boost is not lowered', () => {
        const files   = [makeFile({ relativePath: 'src/services/AuthService.ts' })];
        const results = [makeScoringResult(files[0], 99)];  // already high
        const ea: EntityAnalysisResult = {
            entities: [{
                entityValue: 'AuthService', entityType: 'TypeReference' as any,
                matchStatus: 'Exact', relativePath: 'src/services/AuthService.ts',
                symbolName: null, similarity: 100, boostScore: 95,
                closestMatch: null, fallbackUsed: false,
            }],
            exactMatchCount: 1, fuzzyMatchCount: 0, notFoundCount: 0,
            fallbackMessage: null, analysisMs: 0, analysedAt: '',
        };

        const boosted = EntityMatchService.applyEntityBoosts(results, ea);
        assert.strictEqual(boosted[0].finalScore, 99, 'Score above boost should not be lowered');
    });

    test('applyEntityBoosts – result list is re-sorted descending by score', () => {
        const low  = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const high = makeFile({ relativePath: 'src/controllers/UserController.ts' });
        const results = [
            makeScoringResult(high, 85),
            makeScoringResult(low,  30),  // will be boosted to 100
        ];
        const ea: EntityAnalysisResult = {
            entities: [{
                entityValue: 'AuthService', entityType: 'TypeReference' as any,
                matchStatus: 'Exact', relativePath: 'src/services/AuthService.ts',
                symbolName: null, similarity: 100, boostScore: 100,
                closestMatch: null, fallbackUsed: false,
            }],
            exactMatchCount: 1, fuzzyMatchCount: 0, notFoundCount: 0,
            fallbackMessage: null, analysisMs: 0, analysedAt: '',
        };

        const boosted = EntityMatchService.applyEntityBoosts(results, ea);
        assert.strictEqual(boosted[0].candidate.file.relativePath, 'src/services/AuthService.ts',
            'Boosted file should be first');
        assert.ok(boosted[0].finalScore >= boosted[1].finalScore, 'List should be sorted descending');
    });

    // ── applyGenericFilePenalty ───────────────────────────────────────────────

    test('applyGenericFilePenalty – non-generic file is not penalized', () => {
        const f       = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const results = [makeScoringResult(f, 80)];

        const penalized = EntityMatchService.applyGenericFilePenalty(results, null, []);
        assert.strictEqual(penalized[0].finalScore, 80);
    });

    test('applyGenericFilePenalty – "extension.ts" stem is penalized by 0.50 factor', () => {
        const f       = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });
        const results = [makeScoringResult(f, 100)];

        const penalized = EntityMatchService.applyGenericFilePenalty(results, null, []);
        assert.strictEqual(penalized[0].finalScore, 50,
            'extension.ts should be penalized to 50 (100 * 0.50)');
    });

    test('applyGenericFilePenalty – generic file exempt when entity-matched', () => {
        const f       = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });
        const results = [makeScoringResult(f, 100)];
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

        const penalized = EntityMatchService.applyGenericFilePenalty(results, ea, []);
        assert.strictEqual(penalized[0].finalScore, 100,
            'Entity-matched file should be exempt from penalty');
    });

    test('applyGenericFilePenalty – generic file exempt when stem is in keywords', () => {
        const f       = makeFile({ fileName: 'utils.ts', relativePath: 'src/utils/utils.ts' });
        const results = [makeScoringResult(f, 80)];

        const penalized = EntityMatchService.applyGenericFilePenalty(results, null, ['utils', 'helper']);
        assert.strictEqual(penalized[0].finalScore, 80,
            'File exempt when stem is an explicit keyword');
    });
});
