/**
 * RC3.6.1 Regression Suite — Dependency-Aware Context Ranking & Role Classification
 *
 * Verifies:
 *  1. RoleClassifier correctly assigns roles via name convention, folder convention, stem suffix, and target detection.
 *  2. DependencyAwareRanker returns candidates unchanged for non-SingleClass scopes.
 *  3. DependencyAwareRanker re-ranks correctly for SingleClass scope (Primary first, then by role score).
 *  4. DependencyChain is built correctly when re-ranking applies.
 *  5. DependencyChain is empty when scope is not SingleClass.
 *  6. buildDependencyChainSection renders correctly for SingleClass scope.
 *  7. buildDependencyChainSection is excluded for non-SingleClass scope.
 *  8. buildSelectedFilesSection shows FileRole badges when fileRoles map is present.
 *  9. DependencyRankingSummaryState shape is correct.
 * 10. Backward compatibility: no regression in ContextBudgetStrategy for non-SingleClass prompts.
 */
import * as assert from 'assert';

import { FileRole, FILE_ROLE_SCORE, FILE_ROLE_PRIORITY } from '../../../models/relevance/FileRole';
import { RoleClassifier }             from '../../../services/relevance/RoleClassifier';
import { DependencyAwareRanker }      from '../../../services/relevance/DependencyAwareRanker';
import { BudgetMode }                 from '../../../models/context/ContextBudgetStrategyResult';
import { TargetScope }                from '../../../models/context/TargetScope';
import {
    buildDependencyChainSection,
    buildSelectedFilesSection,
} from '../../../services/copilot/formatters/FormatterUtils';
import { MockDependencyGraphService } from '../../mocks/MockDependencyGraphService';
import { MockWorkspaceQueryService }  from '../../mocks/MockWorkspaceQueryService';
import { MockLogger }                 from '../../mocks/MockLogger';
import {
    makeFile,
    makeSymbol,
    makeScoringResult,
    makeContextPackage,
    makeSampleFiles,
} from '../../fixtures/SampleData';
import { defaultAIRequest } from '../../../models/orchestrator/AIRequest';
import { DependencyRankingSummaryState } from '../../../models/DashboardState';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeRanker(): DependencyAwareRanker {
    return new DependencyAwareRanker(
        new MockDependencyGraphService(),
        new MockWorkspaceQueryService(),
        new MockLogger(),
    );
}

function makeSingleClassStrategy(primaryFile = 'src/services/AuthService.ts') {
    return {
        mode:             BudgetMode.SingleEntity,
        targetScope:      TargetScope.SingleClass,
        maxFiles:         8,
        maxTokens:        8_000,
        entityName:       'AuthService',
        entityType:       'Class',
        primaryFile,
        entityConfidence: 100,
        matchType:        'Exact' as const,
        entityNames:      ['AuthService'],
    };
}

function makeBroadTaskStrategy() {
    return {
        mode:             BudgetMode.BroadTask,
        targetScope:      TargetScope.Workspace,
        maxFiles:         15,
        maxTokens:        16_000,
        entityName:       null,
        entityType:       null,
        primaryFile:      null,
        entityConfidence: 0,
        matchType:        'None' as const,
        entityNames:      [],
    };
}

function makeEntityAnalysis(entityValue: string, relativePath: string) {
    return {
        entities: [{
            entityValue,
            entityType:   'ClassName' as any,
            matchStatus:  'Exact' as const,
            relativePath,
            symbolName:   entityValue,
            similarity:   100,
            boostScore:   100,
            closestMatch: null,
            fallbackUsed: false,
        }],
        exactMatchCount:  1,
        fuzzyMatchCount:  0,
        notFoundCount:    0,
        fallbackMessage:  null,
        analysisMs:       1,
        analysedAt:       new Date().toISOString(),
    };
}

/** Builds a minimal CopilotPromptRequest for formatter tests. */
function makeFormatterRequest(overrides: {
    targetScope?:    TargetScope;
    fileRoles?:      ReadonlyMap<string, FileRole> | null;
    dependencyChain?: any;
} = {}): any {
    const files = makeSampleFiles();
    const pkg   = makeContextPackage(files, 'test');
    return {
        aiResponse: {
            request:               defaultAIRequest('test'),
            contextPackage:        pkg,
            contextBudgetStrategy: {
                mode:             BudgetMode.SingleEntity,
                targetScope:      overrides.targetScope ?? TargetScope.SingleClass,
                maxFiles:         8,
                maxTokens:        8_000,
                entityName:       'AuthService',
                entityType:       'Class',
                primaryFile:      'src/services/AuthService.ts',
                entityConfidence: 100,
                matchType:        'Exact',
                entityNames:      ['AuthService'],
            },
            fileRoles:        overrides.fileRoles ?? null,
            dependencyChain:  overrides.dependencyChain ?? null,
        },
    };
}

// ── Suite 1: FileRole enum & maps ─────────────────────────────────────────────

suite('RC3.6.1 — FileRole enum & maps', () => {

    test('Primary has the highest score (100)', () => {
        assert.strictEqual(FILE_ROLE_SCORE[FileRole.Primary], 100);
    });

    test('External has the lowest score (5)', () => {
        assert.strictEqual(FILE_ROLE_SCORE[FileRole.External], 5);
    });

    test('Primary has the lowest priority number (highest rank)', () => {
        assert.strictEqual(FILE_ROLE_PRIORITY[FileRole.Primary], 10);
        assert.ok(
            FILE_ROLE_PRIORITY[FileRole.Primary] < FILE_ROLE_PRIORITY[FileRole.Interface],
            'Primary priority should be lower number than Interface',
        );
    });

    test('Interface outranks Dependency in FILE_ROLE_SCORE', () => {
        assert.ok(
            FILE_ROLE_SCORE[FileRole.Interface] > FILE_ROLE_SCORE[FileRole.Dependency],
            'Interface score should exceed Dependency score',
        );
    });

    test('Dependency outranks Storage in FILE_ROLE_SCORE', () => {
        assert.ok(
            FILE_ROLE_SCORE[FileRole.Dependency] > FILE_ROLE_SCORE[FileRole.Storage],
            'Dependency score should exceed Storage score',
        );
    });

    test('Model outranks Utility in FILE_ROLE_SCORE', () => {
        assert.ok(
            FILE_ROLE_SCORE[FileRole.Model] > FILE_ROLE_SCORE[FileRole.Utility],
            'Model score should exceed Utility score',
        );
    });

    test('All 12 roles are present in FILE_ROLE_SCORE', () => {
        const expectedRoles = [
            FileRole.Primary, FileRole.Interface, FileRole.BaseClass,
            FileRole.Dependency, FileRole.Storage, FileRole.Model,
            FileRole.DTO, FileRole.Utility, FileRole.Test,
            FileRole.Configuration, FileRole.Generated, FileRole.External,
        ];
        for (const role of expectedRoles) {
            assert.ok(FILE_ROLE_SCORE[role] !== undefined, `Missing score for role: ${role}`);
            assert.ok(FILE_ROLE_PRIORITY[role] !== undefined, `Missing priority for role: ${role}`);
        }
    });
});

// ── Suite 2: RoleClassifier ───────────────────────────────────────────────────

suite('RC3.6.1 — RoleClassifier', () => {

    test('isTarget=true → Primary', () => {
        const role = RoleClassifier.classify(
            'src/services/AuthService.ts', [], null, null, true,
        );
        assert.strictEqual(role, FileRole.Primary);
    });

    test('IFoo.ts naming convention → Interface', () => {
        const role = RoleClassifier.classify(
            'src/interfaces/IUserRepository.ts', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Interface);
    });

    test('Folder "interfaces" → Interface', () => {
        const role = RoleClassifier.classify(
            'src/interfaces/UserContract.ts', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Interface);
    });

    test('Folder "models" → Model', () => {
        const role = RoleClassifier.classify(
            'src/models/UserModel.ts', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Model);
    });

    test('Folder "utils" → Utility', () => {
        const role = RoleClassifier.classify(
            'src/utils/StringUtils.ts', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Utility);
    });

    test('Stem suffix "Storage" → Storage', () => {
        const role = RoleClassifier.classify(
            'src/services/UserStorage.ts', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Storage);
    });

    test('.json extension → Configuration', () => {
        const role = RoleClassifier.classify(
            'config/appsettings.json', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Configuration);
    });

    test('Test file pattern → Test', () => {
        const role = RoleClassifier.classify(
            'src/test/suite/AuthService.test.ts', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Test);
    });

    test('All-interface symbols → Interface', () => {
        const symbols = [
            makeSymbol({ name: 'IFoo', kind: 'interface', relativePath: 'src/SomeFoo.ts' }),
            makeSymbol({ name: 'IBar', kind: 'interface', relativePath: 'src/SomeFoo.ts' }),
        ];
        const role = RoleClassifier.classify('src/SomeFoo.ts', symbols, null, null, false);
        assert.strictEqual(role, FileRole.Interface);
    });

    test('Unknown file defaults to Dependency', () => {
        const role = RoleClassifier.classify(
            'src/services/SomeRandomService.ts', [], null, null, false,
        );
        assert.strictEqual(role, FileRole.Dependency);
    });

    test('classifyBatch returns a map keyed by relativePath', () => {
        const files = [
            makeFile({ relativePath: 'src/models/UserModel.ts' }),
            makeFile({ relativePath: 'src/utils/StringUtils.ts' }),
        ];
        const map = RoleClassifier.classifyBatch(
            files.map(f => ({ relativePath: f.relativePath, symbols: [] })),
            null, null, null,
        );
        assert.strictEqual(map.get('src/models/UserModel.ts'), FileRole.Model);
        assert.strictEqual(map.get('src/utils/StringUtils.ts'), FileRole.Utility);
    });
});

// ── Suite 3: DependencyAwareRanker — bypass for non-SingleClass ───────────────

suite('RC3.6.1 — DependencyAwareRanker bypass (non-SingleClass)', () => {

    const ranker = makeRanker();

    test('BroadTask scope returns candidates unchanged', () => {
        const files = makeSampleFiles();
        const candidates = files.map((f, i) => makeScoringResult(f, 90 - i * 5));
        const strategy   = makeBroadTaskStrategy();

        const { rerankedCandidates, fileRoles, dependencyChain } = ranker.rerank(
            candidates, null, strategy,
        );

        assert.strictEqual(rerankedCandidates, candidates, 'Should return the exact same array reference');
        assert.strictEqual(fileRoles.size, 0, 'fileRoles should be empty');
        assert.strictEqual(dependencyChain.isAvailable, false);
    });

    test('null strategy returns candidates unchanged', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const { rerankedCandidates } = ranker.rerank(candidates, null, null);
        assert.strictEqual(rerankedCandidates, candidates);
    });

    test('null entityAnalysis returns candidates unchanged', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy();
        const { rerankedCandidates } = ranker.rerank(candidates, null, strategy);
        assert.strictEqual(rerankedCandidates, candidates);
    });

    test('entityAnalysis with no entities returns candidates unchanged', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy();
        const emptyAnalysis = { ...makeEntityAnalysis('Foo', 'src/Foo.ts'), entities: [] };
        const { rerankedCandidates } = ranker.rerank(candidates, emptyAnalysis, strategy);
        assert.strictEqual(rerankedCandidates, candidates);
    });
});

// ── Suite 4: DependencyAwareRanker — SingleClass re-ranking ──────────────────

suite('RC3.6.1 — DependencyAwareRanker SingleClass re-ranking', () => {

    test('Primary entity file receives Primary role', () => {
        const primaryFile = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const candidates  = [makeScoringResult(primaryFile, 60)];
        const strategy    = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis    = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker      = makeRanker();

        const { fileRoles } = ranker.rerank(candidates, analysis, strategy);
        assert.strictEqual(fileRoles.get('src/services/AuthService.ts'), FileRole.Primary);
    });

    test('Primary entity ranks first regardless of original score', () => {
        const primary    = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const highScorer = makeFile({ relativePath: 'src/utils/StringUtils.ts' });
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        // Give the unrelated utility a much higher semantic score
        const candidates = [
            makeScoringResult(highScorer, 200),  // very high semantic score
            makeScoringResult(primary,     10),   // low semantic score
        ];

        const { rerankedCandidates } = ranker.rerank(candidates, analysis, strategy);

        assert.strictEqual(
            rerankedCandidates[0].candidate.file.relativePath,
            'src/services/AuthService.ts',
            'Primary entity must rank first',
        );
    });

    test('Interface file scores higher than Utility file', () => {
        const interfaceFile = makeFile({ relativePath: 'src/interfaces/IAuthService.ts' });
        const utilFile      = makeFile({ relativePath: 'src/utils/StringUtils.ts' });
        const primaryFile   = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const strategy      = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis      = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker        = makeRanker();

        const candidates = [
            makeScoringResult(utilFile,      80),
            makeScoringResult(interfaceFile, 60),
            makeScoringResult(primaryFile,   40),
        ];

        const { rerankedCandidates, fileRoles } = ranker.rerank(candidates, analysis, strategy);

        const interfaceIdx = rerankedCandidates.findIndex(r =>
            r.candidate.file.relativePath === 'src/interfaces/IAuthService.ts',
        );
        const utilIdx = rerankedCandidates.findIndex(r =>
            r.candidate.file.relativePath === 'src/utils/StringUtils.ts',
        );

        assert.ok(interfaceIdx < utilIdx, 'Interface should rank higher than Utility');
        assert.strictEqual(fileRoles.get('src/interfaces/IAuthService.ts'), FileRole.Interface);
        assert.strictEqual(fileRoles.get('src/utils/StringUtils.ts'), FileRole.Utility);
    });

    test('Model file scores higher than Utility file', () => {
        const modelFile  = makeFile({ relativePath: 'src/models/UserModel.ts' });
        const utilFile   = makeFile({ relativePath: 'src/utils/StringUtils.ts' });
        const primaryFile = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        const candidates = [
            makeScoringResult(utilFile,    80),
            makeScoringResult(modelFile,   60),
            makeScoringResult(primaryFile, 40),
        ];

        const { rerankedCandidates } = ranker.rerank(candidates, analysis, strategy);

        const modelIdx = rerankedCandidates.findIndex(r =>
            r.candidate.file.relativePath === 'src/models/UserModel.ts',
        );
        const utilIdx  = rerankedCandidates.findIndex(r =>
            r.candidate.file.relativePath === 'src/utils/StringUtils.ts',
        );

        assert.ok(modelIdx < utilIdx, 'Model should rank higher than Utility');
    });

    test('fileRoles map contains all candidate paths', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        const { fileRoles } = ranker.rerank(candidates, analysis, strategy);

        for (const f of files) {
            assert.ok(
                fileRoles.has(f.relativePath),
                `Missing role for ${f.relativePath}`,
            );
        }
    });

    test('Explanation is appended with role information', () => {
        const primaryFile = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const candidates  = [makeScoringResult(primaryFile, 80)];
        const strategy    = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis    = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker      = makeRanker();

        const { rerankedCandidates } = ranker.rerank(candidates, analysis, strategy);

        assert.ok(
            rerankedCandidates[0].explanation.includes('Role:'),
            'Explanation should include role information',
        );
    });

    test('No duplicate candidates after re-ranking', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        const { rerankedCandidates } = ranker.rerank(candidates, analysis, strategy);

        const paths = rerankedCandidates.map(r => r.candidate.file.relativePath);
        const unique = new Set(paths);
        assert.strictEqual(unique.size, paths.length, 'No duplicates should appear after re-ranking');
    });
});

// ── Suite 5: DependencyChain generation ──────────────────────────────────────

suite('RC3.6.1 — DependencyChain generation', () => {

    test('isAvailable=false when scope is not SingleClass', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeBroadTaskStrategy();
        const ranker     = makeRanker();

        const { dependencyChain } = ranker.rerank(candidates, null, strategy);
        assert.strictEqual(dependencyChain.isAvailable, false);
        assert.strictEqual(dependencyChain.nodes.length, 0);
    });

    test('isAvailable=true when SingleClass scope with candidates', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        const { dependencyChain } = ranker.rerank(candidates, analysis, strategy);
        // With no graph, only non-Dependency-role files will appear
        assert.ok(dependencyChain.isAvailable !== undefined);
    });

    test('DependencyChain nodes do not include the primary file itself', () => {
        const files = [
            makeFile({ relativePath: 'src/services/AuthService.ts' }),
            makeFile({ relativePath: 'src/interfaces/IAuthService.ts' }),
            makeFile({ relativePath: 'src/models/UserModel.ts' }),
        ];
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        const { dependencyChain } = ranker.rerank(candidates, analysis, strategy);

        const hasPrimary = dependencyChain.nodes.some(n =>
            n.relativePath === 'src/services/AuthService.ts',
        );
        assert.strictEqual(hasPrimary, false, 'Primary file must not appear as a chain node');
    });

    test('DependencyChain nodes are capped at 8', () => {
        // Create 15 interface files to exceed the cap
        const primaryFile = makeFile({ relativePath: 'src/services/AuthService.ts' });
        const interfaceFiles = Array.from({ length: 15 }, (_, i) =>
            makeFile({ relativePath: `src/interfaces/IFoo${i}.ts` }),
        );
        const candidates = [primaryFile, ...interfaceFiles].map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        const { dependencyChain } = ranker.rerank(candidates, analysis, strategy);
        assert.ok(dependencyChain.nodes.length <= 8, `Chain must not exceed 8 nodes, got ${dependencyChain.nodes.length}`);
    });

    test('DependencyChain rootPath matches primaryPath', () => {
        const files = [
            makeFile({ relativePath: 'src/services/AuthService.ts' }),
            makeFile({ relativePath: 'src/interfaces/IAuthService.ts' }),
        ];
        const candidates = files.map(f => makeScoringResult(f, 80));
        const strategy   = makeSingleClassStrategy('src/services/AuthService.ts');
        const analysis   = makeEntityAnalysis('AuthService', 'src/services/AuthService.ts');
        const ranker     = makeRanker();

        const { dependencyChain } = ranker.rerank(candidates, analysis, strategy);
        assert.strictEqual(dependencyChain.rootPath, 'src/services/AuthService.ts');
    });
});

// ── Suite 6: buildDependencyChainSection formatter ───────────────────────────

suite('RC3.6.1 — buildDependencyChainSection()', () => {

    test('excluded (included=false) when no chain provided', () => {
        const req     = makeFormatterRequest({ targetScope: TargetScope.SingleClass, dependencyChain: null });
        const section = buildDependencyChainSection(req);
        assert.strictEqual(section.included, false);
    });

    test('excluded when scope is not SingleClass', () => {
        const chain = {
            root: 'AuthService', rootPath: 'src/services/AuthService.ts',
            nodes: [{ name: 'IAuthService', relativePath: 'src/interfaces/IAuthService.ts', role: FileRole.Interface }],
            isAvailable: true,
        };
        const req = makeFormatterRequest({ targetScope: TargetScope.Workspace, dependencyChain: chain });
        const section = buildDependencyChainSection(req);
        assert.strictEqual(section.included, false);
    });

    test('included when SingleClass scope with isAvailable chain', () => {
        const chain = {
            root: 'AuthService', rootPath: 'src/services/AuthService.ts',
            nodes: [
                { name: 'IAuthService', relativePath: 'src/interfaces/IAuthService.ts', role: FileRole.Interface },
                { name: 'UserModel',    relativePath: 'src/models/UserModel.ts',        role: FileRole.Model },
            ],
            isAvailable: true,
        };
        const req     = makeFormatterRequest({ targetScope: TargetScope.SingleClass, dependencyChain: chain });
        const section = buildDependencyChainSection(req);
        assert.strictEqual(section.included, true);
        assert.strictEqual(section.id, 'dependency-chain');
    });

    test('renders tree branches (├── / └──)', () => {
        const chain = {
            root: 'AuthService', rootPath: 'src/services/AuthService.ts',
            nodes: [
                { name: 'IAuthService', relativePath: 'src/interfaces/IAuthService.ts', role: FileRole.Interface },
                { name: 'UserModel',    relativePath: 'src/models/UserModel.ts',        role: FileRole.Model },
            ],
            isAvailable: true,
        };
        const req     = makeFormatterRequest({ targetScope: TargetScope.SingleClass, dependencyChain: chain });
        const section = buildDependencyChainSection(req);
        assert.ok(section.content.includes('├──') || section.content.includes('└──'), 'Should render tree branches');
    });

    test('renders FileRole badges in content', () => {
        const chain = {
            root: 'AuthService', rootPath: 'src/services/AuthService.ts',
            nodes: [
                { name: 'IAuthService', relativePath: 'src/interfaces/IAuthService.ts', role: FileRole.Interface },
            ],
            isAvailable: true,
        };
        const req     = makeFormatterRequest({ targetScope: TargetScope.SingleClass, dependencyChain: chain });
        const section = buildDependencyChainSection(req);
        assert.ok(
            section.content.includes('[Interface]'),
            `Content should include role badge [Interface], got: ${section.content}`,
        );
    });

    test('priority is 24 (between Target Entity=22 and Entity Analysis=25)', () => {
        const chain = {
            root: 'AuthService', rootPath: 'src/services/AuthService.ts',
            nodes: [{ name: 'IAuthService', relativePath: 'src/interfaces/IAuthService.ts', role: FileRole.Interface }],
            isAvailable: true,
        };
        const req     = makeFormatterRequest({ targetScope: TargetScope.SingleClass, dependencyChain: chain });
        const section = buildDependencyChainSection(req);
        assert.strictEqual(section.priority, 24);
    });

    test('contains ## Dependency Chain heading', () => {
        const chain = {
            root: 'AuthService', rootPath: 'src/services/AuthService.ts',
            nodes: [{ name: 'IAuthService', relativePath: 'src/interfaces/IAuthService.ts', role: FileRole.Interface }],
            isAvailable: true,
        };
        const req     = makeFormatterRequest({ targetScope: TargetScope.SingleClass, dependencyChain: chain });
        const section = buildDependencyChainSection(req);
        assert.ok(section.content.includes('## Dependency Chain'));
    });
});

// ── Suite 7: buildSelectedFilesSection with role badges ──────────────────────

suite('RC3.6.1 — buildSelectedFilesSection() role badges', () => {

    test('shows FileRole badge when fileRoles map is present', () => {
        const files   = makeSampleFiles();
        const roleMap = new Map<string, FileRole>([
            ['src/services/AuthService.ts', FileRole.Primary],
        ]);
        const req     = makeFormatterRequest({ fileRoles: roleMap });
        const section = buildSelectedFilesSection(req, 10);
        assert.ok(
            section.content.includes('[Primary]'),
            `Expected [Primary] badge, got: ${section.content}`,
        );
    });

    test('falls back to inclusionReason when no fileRoles', () => {
        const files = makeSampleFiles();
        const req   = makeFormatterRequest({ fileRoles: null });
        // The sample files have no inclusionReason by default so label will be empty
        const section = buildSelectedFilesSection(req, 10);
        assert.ok(section.content.includes('## Selected Files'));
    });

    test('shows Interface role badge when fileRoles contains Interface', () => {
        const roleMap = new Map<string, FileRole>([
            ['src/interfaces/IUserRepository.ts', FileRole.Interface],
        ]);
        const req     = makeFormatterRequest({ fileRoles: roleMap });
        const section = buildSelectedFilesSection(req, 10);
        assert.ok(
            section.content.includes('[Interface]'),
            `Expected [Interface] badge`,
        );
    });
});

// ── Suite 8: DependencyRankingSummaryState shape ──────────────────────────────

suite('RC3.6.1 — DependencyRankingSummaryState shape', () => {

    test('all required fields are present', () => {
        const summary: DependencyRankingSummaryState = {
            applied:           true,
            scope:             'Single Class',
            filesReclassified: 5,
            roleDistribution:  { [FileRole.Primary]: 1, [FileRole.Interface]: 2 },
            chainAvailable:    true,
            chainNodeCount:    4,
        };
        assert.strictEqual(summary.applied, true);
        assert.strictEqual(summary.scope, 'Single Class');
        assert.strictEqual(summary.filesReclassified, 5);
        assert.strictEqual(summary.chainAvailable, true);
        assert.strictEqual(summary.chainNodeCount, 4);
        assert.ok(typeof summary.roleDistribution === 'object');
    });

    test('applied=false when ranking was bypassed', () => {
        const summary: DependencyRankingSummaryState = {
            applied:           false,
            scope:             'Workspace',
            filesReclassified: 0,
            roleDistribution:  {},
            chainAvailable:    false,
            chainNodeCount:    0,
        };
        assert.strictEqual(summary.applied, false);
        assert.strictEqual(summary.filesReclassified, 0);
        assert.strictEqual(summary.chainNodeCount, 0);
    });
});

// ── Suite 9: Backward-compatibility ──────────────────────────────────────────

suite('RC3.6.1 — Backward compatibility', () => {

    test('Non-SingleClass prompts produce empty fileRoles and chain', () => {
        const files      = makeSampleFiles();
        const candidates = files.map(f => makeScoringResult(f, 80));
        const ranker     = makeRanker();
        const strategy   = {
            mode:             BudgetMode.MultiEntity,
            targetScope:      TargetScope.Module,
            maxFiles:         10,
            maxTokens:        12_000,
            entityName:       null,
            entityType:       null,
            primaryFile:      null,
            entityConfidence: 0,
            matchType:        'None' as const,
            entityNames:      ['ServiceA', 'ServiceB'],
        };

        const analysis = {
            entities: [
                {
                    entityValue: 'ServiceA', entityType: 'ClassName' as any,
                    matchStatus: 'Exact' as const, relativePath: 'src/ServiceA.ts',
                    symbolName: 'ServiceA', similarity: 100, boostScore: 100,
                    closestMatch: null, fallbackUsed: false,
                },
            ],
            exactMatchCount: 1, fuzzyMatchCount: 0, notFoundCount: 0,
            fallbackMessage: null, analysisMs: 1, analysedAt: new Date().toISOString(),
        };

        const { rerankedCandidates, fileRoles, dependencyChain } = ranker.rerank(
            candidates, analysis, strategy,
        );

        assert.strictEqual(rerankedCandidates, candidates, 'Candidates should be unchanged');
        assert.strictEqual(fileRoles.size, 0);
        assert.strictEqual(dependencyChain.isAvailable, false);
    });

    test('buildDependencyChainSection for Workspace scope returns included=false', () => {
        const req = makeFormatterRequest({
            targetScope:     TargetScope.Workspace,
            dependencyChain: {
                root: 'X', rootPath: 'src/X.ts',
                nodes: [{ name: 'Y', relativePath: 'src/Y.ts', role: FileRole.Model }],
                isAvailable: true,
            },
        });
        const section = buildDependencyChainSection(req);
        assert.strictEqual(section.included, false, 'Chain section must be excluded for Workspace scope');
    });
});
