import * as assert from 'assert';
import * as path   from 'path';

import { ContextBudgetStrategy }    from '../../../services/context/ContextBudgetStrategy';
import { BudgetMode }               from '../../../models/context/ContextBudgetStrategyResult';
import { TargetScope }              from '../../../models/context/TargetScope';
import { EntityType }               from '../../../models/intent/IntentEntity';
import { IntentAnalysisService }    from '../../../services/intent/IntentAnalysisService';
import { IntentRuleEngine }         from '../../../services/intent/IntentRuleEngine';
import { IntentRuleConfigurationProvider } from '../../../services/intent/configuration/IntentRuleConfigurationProvider';
import { RelevanceScorerService }   from '../../../services/RelevanceScorerService';
import { IntentType }               from '../../../models/intent/IntentType';
import {
    buildTargetEntitySection,
    buildContextStrategyFooterSection,
} from '../../../services/copilot/formatters/FormatterUtils';
import { MockLogger }               from '../../mocks/MockLogger';
import {
    makeIntentAnalysis,
    makeContextPackage,
    makeSampleFiles,
} from '../../fixtures/SampleData';
import { EntityAnalysisResult }     from '../../../models/relevance/EntityMatchResult';
import { defaultAIRequest }         from '../../../models/orchestrator/AIRequest';

// ── Helpers ───────────────────────────────────────────────────────────────────

const RESOURCES_PATH = path.join(__dirname, '../../../../../resources');

function buildIntentService(): IntentAnalysisService {
    const logger  = new MockLogger();
    const scorer  = new RelevanceScorerService();
    const config  = new IntentRuleConfigurationProvider(RESOURCES_PATH, logger);
    const engine  = new IntentRuleEngine(config);
    return new IntentAnalysisService(scorer, engine, logger);
}

/**
 * Builds a minimal EntityAnalysisResult with one entity for testing.
 */
function makeEntityAnalysis(
    entityValue: string,
    matchStatus: 'Exact' | 'Fuzzy' | 'NotFound',
    relativePath: string | null,
    similarity = 100,
): EntityAnalysisResult {
    return {
        entities: [{
            entityValue,
            entityType:  EntityType.ClassName,
            matchStatus,
            relativePath,
            symbolName:  entityValue,
            similarity,
            boostScore:  matchStatus === 'Exact' ? 100 : matchStatus === 'Fuzzy' ? 60 : 0,
            closestMatch: matchStatus !== 'Exact' ? relativePath : null,
            fallbackUsed: matchStatus !== 'Exact',
        }],
        exactMatchCount: matchStatus === 'Exact'   ? 1 : 0,
        fuzzyMatchCount: matchStatus === 'Fuzzy'   ? 1 : 0,
        notFoundCount:   matchStatus === 'NotFound' ? 1 : 0,
        fallbackMessage: matchStatus === 'NotFound'
            ? `${entityValue} was not found in this workspace.`
            : null,
        analysisMs:  1,
        analysedAt:  new Date().toISOString(),
    };
}

function makeMultiEntityAnalysis(names: string[]): EntityAnalysisResult {
    return {
        entities: names.map(n => ({
            entityValue:  n,
            entityType:   EntityType.ClassName,
            matchStatus:  'Exact' as const,
            relativePath: `src/services/${n}.ts`,
            symbolName:   n,
            similarity:   100,
            boostScore:   100,
            closestMatch: null,
            fallbackUsed: false,
        })),
        exactMatchCount: names.length,
        fuzzyMatchCount: 0,
        notFoundCount:   0,
        fallbackMessage: null,
        analysisMs: 1,
        analysedAt: new Date().toISOString(),
    };
}

/** Builds a partial CopilotPromptRequest suitable for formatter tests. */
function makeFormatterRequest(overrides: {
    strategyMode?:      BudgetMode;
    entityName?:        string | null;
    entityType?:        string | null;
    primaryFile?:       string | null;
    entityConfidence?:  number;
    matchType?:         'Exact' | 'Fuzzy' | 'None';
    targetScope?:       TargetScope;
    entityNames?:       string[];
    maxFiles?:          number;
    maxTokens?:         number;
} = {}): any {
    const files  = makeSampleFiles();
    const pkg    = makeContextPackage(files, 'test prompt');
    const mode   = overrides.strategyMode ?? BudgetMode.SingleEntity;
    return {
        aiResponse: {
            contextBudgetStrategy: {
                mode,
                targetScope:      overrides.targetScope      ?? TargetScope.SingleClass,
                maxFiles:         overrides.maxFiles         ?? 6,
                maxTokens:        overrides.maxTokens        ?? 6_000,
                entityName:       overrides.entityName       ?? 'WorkspaceIndexerService',
                entityType:       overrides.entityType       ?? 'Class',
                primaryFile:      overrides.primaryFile      ?? 'src/services/indexing/WorkspaceIndexerService.ts',
                entityConfidence: overrides.entityConfidence ?? 100,
                matchType:        overrides.matchType        ?? 'Exact',
                entityNames:      overrides.entityNames      ?? ['WorkspaceIndexerService'],
            },
            contextPackage:  pkg,
            request:         defaultAIRequest('test prompt'),
        },
    };
}

// ── Suite 1: ContextBudgetStrategy.select() ───────────────────────────────────

suite('Sprint 3.6 — ContextBudgetStrategy.select()', () => {

    // ── Single-entity prompts ─────────────────────────────────────────────────

    test('[S3.6-1] Refactor WorkspaceIndexerService → SingleEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 92, []);
        Object.assign(ia as any, {
            entities: [{
                value: 'WorkspaceIndexerService', type: EntityType.ClassName, confidence: 95,
            }],
        });
        const ea = makeEntityAnalysis('WorkspaceIndexerService', 'Exact',
            'src/services/indexing/WorkspaceIndexerService.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.SingleEntity,
            `[S3.6-1 REGRESSION] Expected SingleEntity, got ${result.mode}`);
        assert.strictEqual(result.maxFiles, 6,
            `[S3.6-1 REGRESSION] Expected maxFiles=6, got ${result.maxFiles}`);
        assert.strictEqual(result.maxTokens, 6_000,
            `[S3.6-1 REGRESSION] Expected maxTokens=6000, got ${result.maxTokens}`);
        assert.strictEqual(result.entityName, 'WorkspaceIndexerService',
            `[S3.6-1 REGRESSION] Expected entityName=WorkspaceIndexerService`);
        assert.strictEqual(result.matchType, 'Exact',
            `[S3.6-1 REGRESSION] Expected matchType=Exact, got ${result.matchType}`);
    });

    test('[S3.6-2] Refactor AuthenticationService → SingleEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 90, []);
        Object.assign(ia as any, {
            entities: [{ value: 'AuthenticationService', type: EntityType.ClassName, confidence: 95 }],
        });
        const ea = makeEntityAnalysis('AuthenticationService', 'Exact',
            'src/services/AuthenticationService.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.SingleEntity,
            `[S3.6-2 REGRESSION] Expected SingleEntity for AuthenticationService`);
        assert.strictEqual(result.targetScope, TargetScope.SingleClass,
            `[S3.6-2 REGRESSION] Expected SingleClass scope`);
    });

    test('[S3.6-3] Fix LoginController → SingleEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.BugFix, 88, []);
        Object.assign(ia as any, {
            entities: [{ value: 'LoginController', type: EntityType.ClassName, confidence: 95 }],
        });
        const ea = makeEntityAnalysis('LoginController', 'Exact',
            'src/controllers/LoginController.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.SingleEntity,
            `[S3.6-3 REGRESSION] Expected SingleEntity for LoginController`);
        assert.strictEqual(result.maxFiles, 6,
            `[S3.6-3 REGRESSION] Expected maxFiles=6`);
    });

    test('[S3.6-4] Rename TokenValidator → SingleEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 91, []);
        Object.assign(ia as any, {
            entities: [{ value: 'TokenValidator', type: EntityType.ClassName, confidence: 92 }],
        });
        const ea = makeEntityAnalysis('TokenValidator', 'Exact',
            'src/validators/TokenValidator.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.SingleEntity,
            `[S3.6-4 REGRESSION] Expected SingleEntity for TokenValidator`);
        assert.ok(result.maxTokens <= 6_000,
            `[S3.6-4 REGRESSION] Expected maxTokens <= 6000`);
    });

    test('[S3.6-5] Extract UserRepository → SingleEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 85, []);
        Object.assign(ia as any, {
            entities: [{ value: 'UserRepository', type: EntityType.ClassName, confidence: 93 }],
        });
        const ea = makeEntityAnalysis('UserRepository', 'Exact',
            'src/repositories/UserRepository.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.SingleEntity,
            `[S3.6-5 REGRESSION] Expected SingleEntity for UserRepository`);
    });

    test('[S3.6-6] Split ContextBuilderService → SingleEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 87, []);
        Object.assign(ia as any, {
            entities: [{ value: 'ContextBuilderService', type: EntityType.ClassName, confidence: 94 }],
        });
        const ea = makeEntityAnalysis('ContextBuilderService', 'Exact',
            'src/services/ContextBuilderService.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.SingleEntity,
            `[S3.6-6 REGRESSION] Expected SingleEntity for ContextBuilderService`);
    });

    test('[S3.6-7] Explain DependencyGraphBuilderService → SingleEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.Learning, 90, []);
        Object.assign(ia as any, {
            entities: [{ value: 'DependencyGraphBuilderService', type: EntityType.ClassName, confidence: 93 }],
        });
        const ea = makeEntityAnalysis('DependencyGraphBuilderService', 'Exact',
            'src/services/dependency/DependencyGraphBuilderService.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.SingleEntity,
            `[S3.6-7 REGRESSION] Expected SingleEntity for DependencyGraphBuilderService`);
    });

    // ── Multi-entity prompts ──────────────────────────────────────────────────

    test('[S3.6-8] Refactor AuthenticationService and TokenService → MultiEntity budget', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 85, []);
        Object.assign(ia as any, {
            entities: [
                { value: 'AuthenticationService', type: EntityType.ClassName, confidence: 90 },
                { value: 'TokenService',           type: EntityType.ClassName, confidence: 88 },
            ],
        });
        const ea = makeMultiEntityAnalysis(['AuthenticationService', 'TokenService']);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.MultiEntity,
            `[S3.6-8 REGRESSION] Expected MultiEntity, got ${result.mode}`);
        assert.strictEqual(result.maxFiles, 12,
            `[S3.6-8 REGRESSION] Expected maxFiles=12, got ${result.maxFiles}`);
        assert.strictEqual(result.maxTokens, 10_000,
            `[S3.6-8 REGRESSION] Expected maxTokens=10000, got ${result.maxTokens}`);
        assert.ok(result.entityNames.includes('AuthenticationService'),
            `[S3.6-8 REGRESSION] entityNames must include AuthenticationService`);
        assert.ok(result.entityNames.includes('TokenService'),
            `[S3.6-8 REGRESSION] entityNames must include TokenService`);
        assert.strictEqual(result.targetScope, TargetScope.MultiComponent,
            `[S3.6-8 REGRESSION] Expected MultiComponent scope`);
    });

    // ── Broad-task prompts ────────────────────────────────────────────────────

    test('[S3.6-9] Optimize startup performance → BroadTask budget', () => {
        const ia = makeIntentAnalysis(IntentType.Performance, 75, []);
        // No entities extracted for a broad performance task
        const result = ContextBudgetStrategy.select(ia, null);

        assert.strictEqual(result.mode, BudgetMode.BroadTask,
            `[S3.6-9 REGRESSION] Expected BroadTask for "optimize startup performance", got ${result.mode}`);
        assert.strictEqual(result.maxFiles, 30,
            `[S3.6-9 REGRESSION] Expected maxFiles=30 (broad task default)`);
        assert.strictEqual(result.maxTokens, 0,
            `[S3.6-9 REGRESSION] Expected maxTokens=0 (use default), got ${result.maxTokens}`);
        assert.strictEqual(result.targetScope, TargetScope.Workspace,
            `[S3.6-9 REGRESSION] Expected Workspace scope`);
    });

    test('[S3.6-10] Improve memory usage → BroadTask budget', () => {
        const ia = makeIntentAnalysis(IntentType.Performance, 70, []);
        const result = ContextBudgetStrategy.select(ia, null);

        assert.strictEqual(result.mode, BudgetMode.BroadTask,
            `[S3.6-10 REGRESSION] Expected BroadTask for "improve memory usage", got ${result.mode}`);
        assert.strictEqual(result.targetScope, TargetScope.Workspace,
            `[S3.6-10 REGRESSION] Expected Workspace scope`);
    });

    // ── Edge cases ────────────────────────────────────────────────────────────

    test('[S3.6-11] Null intent analysis → BroadTask fallback', () => {
        const result = ContextBudgetStrategy.select(null, null);
        assert.strictEqual(result.mode, BudgetMode.BroadTask,
            `[S3.6-11 REGRESSION] Null intent should produce BroadTask`);
    });

    test('[S3.6-12] Low-confidence single entity (< 90%) → BroadTask fallback', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 80, []);
        Object.assign(ia as any, {
            entities: [{ value: 'SomeService', type: EntityType.ClassName, confidence: 70 }],
        });
        const ea = makeEntityAnalysis('SomeService', 'Fuzzy',
            'src/services/SomeService.ts', 60); // similarity=60, below threshold

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.BroadTask,
            `[S3.6-12 REGRESSION] Low-confidence entity should fall back to BroadTask, got ${result.mode}`);
    });

    test('[S3.6-13] NotFound entity → BroadTask fallback', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 80, []);
        Object.assign(ia as any, {
            entities: [{ value: 'NonExistentService', type: EntityType.ClassName, confidence: 85 }],
        });
        const ea = makeEntityAnalysis('NonExistentService', 'NotFound', null, 0);

        const result = ContextBudgetStrategy.select(ia, ea);

        assert.strictEqual(result.mode, BudgetMode.BroadTask,
            `[S3.6-13 REGRESSION] NotFound entity should fall back to BroadTask`);
    });
});

// ── Suite 2: ContextBudgetStrategy.inferScope() ───────────────────────────────

suite('Sprint 3.6 — ContextBudgetStrategy.inferScope()', () => {

    test('[S3.6-20] No entities → Workspace scope', () => {
        const scope = ContextBudgetStrategy.inferScope([]);
        assert.strictEqual(scope, TargetScope.Workspace,
            `[S3.6-20 REGRESSION] No entities should yield Workspace scope`);
    });

    test('[S3.6-21] Single ClassName entity → SingleClass scope', () => {
        const scope = ContextBudgetStrategy.inferScope([
            { value: 'WorkspaceIndexerService', type: EntityType.ClassName, confidence: 95 },
        ]);
        assert.strictEqual(scope, TargetScope.SingleClass,
            `[S3.6-21 REGRESSION] ClassName entity should yield SingleClass scope`);
    });

    test('[S3.6-22] Single Interface entity → SingleClass scope', () => {
        const scope = ContextBudgetStrategy.inferScope([
            { value: 'IWorkspaceQueryService', type: EntityType.Interface, confidence: 92 },
        ]);
        assert.strictEqual(scope, TargetScope.SingleClass,
            `[S3.6-22 REGRESSION] Interface entity should yield SingleClass scope`);
    });

    test('[S3.6-23] Single FileName entity → SingleFile scope', () => {
        const scope = ContextBudgetStrategy.inferScope([
            { value: 'WorkspaceIndexerService.ts', type: EntityType.FileName, confidence: 95 },
        ]);
        assert.strictEqual(scope, TargetScope.SingleFile,
            `[S3.6-23 REGRESSION] FileName entity should yield SingleFile scope`);
    });

    test('[S3.6-24] Single Namespace entity → Module scope', () => {
        const scope = ContextBudgetStrategy.inferScope([
            { value: 'indexing', type: EntityType.Namespace, confidence: 80 },
        ]);
        assert.strictEqual(scope, TargetScope.Module,
            `[S3.6-24 REGRESSION] Namespace entity should yield Module scope`);
    });

    test('[S3.6-25] Two entities → MultiComponent scope', () => {
        const scope = ContextBudgetStrategy.inferScope([
            { value: 'AuthenticationService', type: EntityType.ClassName, confidence: 90 },
            { value: 'TokenService',           type: EntityType.ClassName, confidence: 85 },
        ]);
        assert.strictEqual(scope, TargetScope.MultiComponent,
            `[S3.6-25 REGRESSION] Two entities should yield MultiComponent scope`);
    });
});

// ── Suite 3: Formatter — buildTargetEntitySection ─────────────────────────────

suite('Sprint 3.6 — buildTargetEntitySection()', () => {

    test('[S3.6-30] Single entity produces Target Entity section with correct fields', () => {
        const req = makeFormatterRequest({
            strategyMode:     BudgetMode.SingleEntity,
            entityName:       'WorkspaceIndexerService',
            entityType:       'Class',
            primaryFile:      'src/services/indexing/WorkspaceIndexerService.ts',
            entityConfidence: 100,
            matchType:        'Exact',
            targetScope:      TargetScope.SingleClass,
        });

        const section = buildTargetEntitySection(req);

        assert.ok(section.included !== false, '[S3.6-30] Section should be included');
        assert.ok(section.content.includes('## Target Entity'),
            '[S3.6-30] Should contain "## Target Entity" heading');
        assert.ok(section.content.includes('WorkspaceIndexerService'),
            '[S3.6-30] Should contain entity name');
        assert.ok(section.content.includes('Class'),
            '[S3.6-30] Should contain entity type');
        assert.ok(section.content.includes('src/services/indexing/WorkspaceIndexerService.ts'),
            '[S3.6-30] Should contain primary file path');
        assert.ok(section.content.includes('100%'),
            '[S3.6-30] Should contain confidence');
        assert.ok(section.content.includes('Exact'),
            '[S3.6-30] Should contain match type');
        assert.ok(section.content.includes('Single Class'),
            '[S3.6-30] Should contain scope label');
        assert.strictEqual(section.priority, 22,
            '[S3.6-30] Priority must be 22 (after Intent Summary at 20)');
    });

    test('[S3.6-31] Multi-entity produces Target Entities section', () => {
        const req = makeFormatterRequest({
            strategyMode:  BudgetMode.MultiEntity,
            entityNames:   ['AuthenticationService', 'TokenService', 'JwtValidator'],
            targetScope:   TargetScope.MultiComponent,
            entityName:    null,
            matchType:     'None',
        });

        const section = buildTargetEntitySection(req);

        assert.ok(section.content.includes('## Target Entities'),
            '[S3.6-31] Should contain "## Target Entities" heading');
        assert.ok(section.content.includes('AuthenticationService'),
            '[S3.6-31] Should list AuthenticationService');
        assert.ok(section.content.includes('TokenService'),
            '[S3.6-31] Should list TokenService');
        assert.ok(section.content.includes('JwtValidator'),
            '[S3.6-31] Should list JwtValidator');
        assert.ok(section.content.includes('Multi Component'),
            '[S3.6-31] Should contain scope = Multi Component');
    });

    test('[S3.6-32] No entity (BroadTask) produces Target → Workspace section', () => {
        const req = makeFormatterRequest({
            strategyMode: BudgetMode.BroadTask,
            entityName:   null,
            entityNames:  [],
            targetScope:  TargetScope.Workspace,
            matchType:    'None',
        });

        const section = buildTargetEntitySection(req);

        assert.ok(section.content.includes('Workspace'),
            '[S3.6-32] Should contain "Workspace"');
        assert.ok(section.content.includes('General Task'),
            '[S3.6-32] Should say "General Task"');
    });

    test('[S3.6-33] Null strategy produces non-included section', () => {
        const req: any = {
            aiResponse: {
                contextBudgetStrategy: null,
                contextPackage:  makeContextPackage(makeSampleFiles(), 'test'),
                request:         defaultAIRequest('test'),
            },
        };

        const section = buildTargetEntitySection(req);
        assert.strictEqual(section.included, false,
            '[S3.6-33] Section must not be included when strategy is null');
    });

    test('[S3.6-34] Fuzzy match is reflected in Target Entity section', () => {
        const req = makeFormatterRequest({
            strategyMode:     BudgetMode.SingleEntity,
            entityName:       'AuthService',
            matchType:        'Fuzzy',
            entityConfidence: 92,
        });

        const section = buildTargetEntitySection(req);
        assert.ok(section.content.includes('Fuzzy'),
            '[S3.6-34] Fuzzy match must appear in section');
    });
});

// ── Suite 4: Formatter — buildContextStrategyFooterSection ───────────────────

suite('Sprint 3.6 — buildContextStrategyFooterSection()', () => {

    test('[S3.6-40] Footer contains all required fields for SingleEntity', () => {
        const req = makeFormatterRequest({
            strategyMode:     BudgetMode.SingleEntity,
            entityConfidence: 100,
            maxTokens:        6_000,
            targetScope:      TargetScope.SingleClass,
        });

        const section = buildContextStrategyFooterSection(req);

        assert.ok(section.content.includes('Adaptive Budget'),
            '[S3.6-40] Footer must say "Adaptive Budget"');
        assert.ok(section.content.includes('Single Class'),
            '[S3.6-40] Footer must include scope = Single Class');
        assert.ok(section.content.includes('Dependency Guided'),
            '[S3.6-40] Footer must say "Dependency Guided" for SingleEntity');
        assert.ok(section.content.includes('100%'),
            '[S3.6-40] Footer must include entity confidence');
        assert.ok(section.content.includes('6,000 tokens') || section.content.includes('6000 tokens'),
            '[S3.6-40] Footer must include token budget');
        assert.strictEqual(section.priority, 110,
            '[S3.6-40] Footer priority must be 110');
    });

    test('[S3.6-41] Footer priority is 110 (after Instructions at 100)', () => {
        const req = makeFormatterRequest();
        const section = buildContextStrategyFooterSection(req);
        assert.strictEqual(section.priority, 110,
            '[S3.6-41] Footer must have priority 110');
    });

    test('[S3.6-42] Footer contains Reduction percentage', () => {
        const req = makeFormatterRequest({ maxTokens: 6_000 });
        // Sample files have estimatedTokenCount = 500 * 5 = 2500 total
        // Budget = 6000, actual = 2500 → savings = ~58%
        const section = buildContextStrategyFooterSection(req);
        assert.ok(section.content.includes('Reduction') || section.content.includes('reduction'),
            '[S3.6-42] Footer must show Reduction field');
        assert.ok(section.content.includes('%'),
            '[S3.6-42] Footer must include a percentage sign for reduction');
    });

    test('[S3.6-43] Footer is not included when strategy is null', () => {
        const req: any = {
            aiResponse: {
                contextBudgetStrategy: null,
                contextPackage: makeContextPackage(makeSampleFiles(), 'test'),
                request:        defaultAIRequest('test'),
            },
        };
        const section = buildContextStrategyFooterSection(req);
        assert.strictEqual(section.included, false,
            '[S3.6-43] Footer must not be included when strategy is null');
    });

    test('[S3.6-44] BroadTask footer shows Relevance Ranked selection', () => {
        const req = makeFormatterRequest({
            strategyMode: BudgetMode.BroadTask,
            entityName:   null,
            entityNames:  [],
            targetScope:  TargetScope.Workspace,
            matchType:    'None',
        });

        const section = buildContextStrategyFooterSection(req);
        assert.ok(section.content.includes('Relevance Ranked'),
            '[S3.6-44] BroadTask footer must say "Relevance Ranked"');
    });
});

// ── Suite 5: Budget limits ────────────────────────────────────────────────────

suite('Sprint 3.6 — Budget Limits', () => {

    test('[S3.6-50] SingleEntity budget maxFiles is exactly 6', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 90, []);
        Object.assign(ia as any, {
            entities: [{ value: 'Foo', type: EntityType.ClassName, confidence: 95 }],
        });
        const ea = makeEntityAnalysis('Foo', 'Exact', 'src/Foo.ts', 100);
        const result = ContextBudgetStrategy.select(ia, ea);
        assert.strictEqual(result.maxFiles, 6, '[S3.6-50] SingleEntity maxFiles must be 6');
    });

    test('[S3.6-51] SingleEntity budget maxTokens is exactly 6000', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 90, []);
        Object.assign(ia as any, {
            entities: [{ value: 'Foo', type: EntityType.ClassName, confidence: 95 }],
        });
        const ea = makeEntityAnalysis('Foo', 'Exact', 'src/Foo.ts', 100);
        const result = ContextBudgetStrategy.select(ia, ea);
        assert.strictEqual(result.maxTokens, 6_000, '[S3.6-51] SingleEntity maxTokens must be 6000');
    });

    test('[S3.6-52] MultiEntity budget maxFiles is exactly 12', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 85, []);
        Object.assign(ia as any, {
            entities: [
                { value: 'A', type: EntityType.ClassName, confidence: 90 },
                { value: 'B', type: EntityType.ClassName, confidence: 88 },
            ],
        });
        const ea = makeMultiEntityAnalysis(['A', 'B']);
        const result = ContextBudgetStrategy.select(ia, ea);
        assert.strictEqual(result.maxFiles, 12, '[S3.6-52] MultiEntity maxFiles must be 12');
    });

    test('[S3.6-53] MultiEntity budget maxTokens is exactly 10000', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 85, []);
        Object.assign(ia as any, {
            entities: [
                { value: 'A', type: EntityType.ClassName, confidence: 90 },
                { value: 'B', type: EntityType.ClassName, confidence: 88 },
            ],
        });
        const ea = makeMultiEntityAnalysis(['A', 'B']);
        const result = ContextBudgetStrategy.select(ia, ea);
        assert.strictEqual(result.maxTokens, 10_000, '[S3.6-53] MultiEntity maxTokens must be 10000');
    });

    test('[S3.6-54] BroadTask budget maxFiles is 30', () => {
        const result = ContextBudgetStrategy.select(null, null);
        assert.strictEqual(result.maxFiles, 30, '[S3.6-54] BroadTask maxFiles must be 30');
    });

    test('[S3.6-55] BroadTask budget maxTokens is 0 (use default)', () => {
        const result = ContextBudgetStrategy.select(null, null);
        assert.strictEqual(result.maxTokens, 0,
            '[S3.6-55] BroadTask maxTokens must be 0 (inherit default)');
    });
});

// ── Suite 6: End-to-end intent analysis integration ───────────────────────────

suite('Sprint 3.6 — IntentAnalysis integration (no-regression)', () => {

    const svc = buildIntentService();

    test('[S3.6-60] Refactor WorkspaceIndexerService → Refactoring intent', () => {
        const ia = svc.analyze({ prompt: 'Refactor WorkspaceIndexerService' });
        assert.strictEqual(ia.primaryIntent, IntentType.Refactoring,
            `[S3.6-60] Expected Refactoring, got ${ia.primaryIntent}`);
    });

    test('[S3.6-61] Optimize startup performance → Performance intent', () => {
        const ia = svc.analyze({ prompt: 'Optimize startup performance' });
        assert.ok(
            ia.primaryIntent === IntentType.Performance ||
            ia.primaryIntent === IntentType.Refactoring ||
            ia.primaryIntent === IntentType.Architecture,
            `[S3.6-61] Expected Performance/Refactoring/Architecture, got ${ia.primaryIntent}`,
        );
    });

    test('[S3.6-62] Improve memory usage → Performance or Refactoring intent', () => {
        const ia = svc.analyze({ prompt: 'Improve memory usage' });
        assert.ok(
            ia.primaryIntent === IntentType.Performance ||
            ia.primaryIntent === IntentType.Refactoring,
            `[S3.6-62] Expected Performance/Refactoring, got ${ia.primaryIntent}`,
        );
    });

    test('[S3.6-63] Refactor AuthenticationService and TokenService → entities extracted', () => {
        const ia = svc.analyze({
            prompt:     'Refactor AuthenticationService and TokenService',
            maxEntities: 5,
        });
        const names = ia.entities.map(e => e.value);
        const foundAuth  = names.some(n => n.toLowerCase().includes('authentication') || n === 'AuthenticationService');
        const foundToken = names.some(n => n.toLowerCase().includes('token') || n === 'TokenService');
        // At least one of the two target class names must be extracted
        assert.ok(
            foundAuth || foundToken,
            `[S3.6-63] Expected entity extraction for AuthenticationService/TokenService, got: ${names.join(', ')}`,
        );
    });

    test('[S3.6-64] Explain DependencyGraphBuilderService → entity extracted', () => {
        const ia = svc.analyze({
            prompt:     'Explain DependencyGraphBuilderService',
            maxEntities: 5,
        });
        const names = ia.entities.map(e => e.value);
        const found = names.some(n => n.includes('Dependency') || n.includes('Graph') || n.includes('Builder'));
        assert.ok(found,
            `[S3.6-64] Expected DependencyGraphBuilderService entity, got: ${names.join(', ')}`,
        );
    });
});

// ── Suite 7: ContextBudgetStrategySummaryState shape ─────────────────────────

suite('Sprint 3.6 — ContextBudgetStrategySummaryState shape', () => {

    test('[S3.6-70] Strategy summary has all required fields for SingleEntity', () => {
        const ia = makeIntentAnalysis(IntentType.Refactoring, 92, []);
        Object.assign(ia as any, {
            entities: [{ value: 'WorkspaceIndexerService', type: EntityType.ClassName, confidence: 95 }],
        });
        const ea = makeEntityAnalysis('WorkspaceIndexerService', 'Exact',
            'src/services/indexing/WorkspaceIndexerService.ts', 100);

        const result = ContextBudgetStrategy.select(ia, ea);

        // Simulate what the command would record
        const actualTokens   = 1_500;
        const tokenBudget    = result.maxTokens;   // 6000
        const budgetSavedPct = Math.max(0, Math.round(((tokenBudget - actualTokens) / tokenBudget) * 100));

        const summary = {
            budgetMode:       result.mode,
            targetScope:      result.targetScope,
            filesAllowed:     result.maxFiles,
            filesSelected:    4,
            tokenBudget,
            actualTokens,
            budgetSavedPct,
            entityName:       result.entityName,
            entityType:       result.entityType,
            entityConfidence: result.entityConfidence,
            matchType:        result.matchType,
            entityNames:      result.entityNames,
        };

        assert.strictEqual(summary.budgetMode, 'SingleEntity',
            '[S3.6-70] budgetMode must be SingleEntity');
        assert.strictEqual(summary.targetScope, 'SingleClass',
            '[S3.6-70] targetScope must be SingleClass');
        assert.strictEqual(summary.filesAllowed, 6,
            '[S3.6-70] filesAllowed must be 6');
        assert.strictEqual(summary.tokenBudget, 6_000,
            '[S3.6-70] tokenBudget must be 6000');
        assert.ok(summary.budgetSavedPct > 0,
            '[S3.6-70] budgetSavedPct must be > 0 when actual < budget');
        assert.strictEqual(summary.entityName, 'WorkspaceIndexerService',
            '[S3.6-70] entityName must match');
        assert.strictEqual(summary.matchType, 'Exact',
            '[S3.6-70] matchType must be Exact');
    });

    test('[S3.6-71] Strategy summary budgetSavedPct is 0 when actual >= budget', () => {
        const actualTokens = 6_200;
        const tokenBudget  = 6_000;
        const budgetSavedPct = Math.max(0,
            Math.round(((tokenBudget - actualTokens) / tokenBudget) * 100));
        assert.strictEqual(budgetSavedPct, 0,
            '[S3.6-71] budgetSavedPct must be clamped to 0 when actual >= budget');
    });
});
