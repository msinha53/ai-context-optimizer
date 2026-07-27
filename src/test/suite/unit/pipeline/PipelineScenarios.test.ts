/**
 * Sprint 3.5 — Phase 7: Pipeline Scenario Regression Tests.
 *
 * 18 representative prompts that verify:
 *  1. Entity extraction correctly maps a named type to the right file.
 *  2. Entity-matched files rank #1 even when generic files dominate Phase 3.
 *  3. Generic infrastructure files are suppressed when entity matches exist.
 *  4. NotFound entities still inject the best available fallback files.
 *
 * All tests run without any VS Code APIs — pure unit testing.
 */
import * as assert from 'assert';
import { EntityMatchService }     from '../../../../services/relevance/EntityMatchService';
import { IWorkspaceQueryService } from '../../../../interfaces/query/IWorkspaceQueryService';
import { WorkspaceFileSummary }   from '../../../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary } from '../../../../models/query/WorkspaceSymbolSummary';
import { ScoringResult }          from '../../../../models/relevance/ScoringResult';
import { makeFile, makeScoringResult, makeSymbol } from '../../../fixtures/SampleData';

// ── Test infrastructure ───────────────────────────────────────────────────────

function makeQS(
    files:   WorkspaceFileSummary[]   = [],
    symbols: WorkspaceSymbolSummary[] = [],
): IWorkspaceQueryService {
    return {
        isIndexAvailable:         () => true,
        getWorkspaceSummary:      () => ({} as any),
        getWorkspaceStatistics:   () => ({} as any),
        getLanguages:             () => [],
        getFiles:                 () => files,
        getFile:                  (p: string) => files.find(f => f.relativePath === p),
        getFilesByExtension:      () => [],
        getLargestFiles:          () => [],
        getRecentlyModifiedFiles: () => [],
        findClasses:              () => symbols.filter(s => s.kind === 'class'),
        findInterfaces:           () => symbols.filter(s => s.kind === 'interface'),
        findMethods:              () => symbols.filter(s => s.kind === 'method'),
        getAllSymbols:             () => symbols,
        searchKeyword:            () => [],
    } as unknown as IWorkspaceQueryService;
}

function makeEntity(value: string): any {
    return { value, type: 'TypeReference', source: 'prompt', confidence: 90 };
}

/**
 * Mirrors the Phase 3.5 orchestrator logic so tests can exercise the same
 * behaviour without wiring up the full orchestrator.
 */
function runPhase35(
    svc:      EntityMatchService,
    qs:       IWorkspaceQueryService,
    entities: ReturnType<typeof makeEntity>[],
    ranked:   ScoringResult[],
    keywords: string[] = [],
): ScoringResult[] {
    if (entities.length === 0) {
        return EntityMatchService.applyGenericFilePenalty(ranked, null, keywords);
    }

    const ea             = svc.analyzeEntities(entities, qs);
    const existingPaths  = new Set(ranked.map(r => r.candidate.file.relativePath));
    const pool: ScoringResult[] = [...ranked];

    // Step A: inject exact/fuzzy matched files not already in pool
    for (const m of ea.entities) {
        if (m.matchStatus !== 'NotFound' && m.relativePath && !existingPaths.has(m.relativePath)) {
            const file = qs.getFile(m.relativePath);
            if (file) {
                pool.push({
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

    // Step B: inject closest-match fallbacks for NotFound entities
    for (const m of ea.entities.filter(e => e.matchStatus === 'NotFound')) {
        const closest = svc.getTopSimilarFiles(m.entityValue, qs, 3);
        for (const c of closest) {
            if (existingPaths.has(c.relativePath)) { continue; }
            const file = qs.getFile(c.relativePath);
            if (!file) { continue; }
            pool.push({
                candidate:   { file },
                finalScore:  Math.round(c.similarity * 0.60),
                scores:      [],
                confidence:  c.similarity,
                explanation: `Closest match for ${m.entityValue}`,
            });
            existingPaths.add(c.relativePath);
        }
    }

    // Step C: boost + generic penalty
    const boosted = EntityMatchService.applyEntityBoosts(pool, ea);
    return          EntityMatchService.applyGenericFilePenalty(boosted, ea, keywords);
}

function topFile(results: ScoringResult[]): string {
    return [...results].sort((a, b) => b.finalScore - a.finalScore)[0]
        .candidate.file.relativePath;
}

// ── Scenario helper ───────────────────────────────────────────────────────────

/**
 * Runs a single scenario:
 *  - Builds a minimal workspace with `targetFile` + generic infrastructure.
 *  - Puts generic files at the top of the Phase 3 ranked list.
 *  - Runs Phase 3.5 with the given entity name.
 *  - Asserts that `targetFile.relativePath` is ranked #1 after Phase 3.5.
 */
function assertEntityWins(
    entityName:        string,
    targetRelPath:     string,
    targetSymbolKind?: 'class' | 'interface' | 'method',
): void {
    const svc = new EntityMatchService();

    const targetFile = makeFile({
        fileName:     targetRelPath.split('/').at(-1)!,
        relativePath: targetRelPath,
    });

    // Generic infrastructure files that Phase 3 might score high
    const extFile  = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });
    const mainFile = makeFile({ fileName: 'main.ts',      relativePath: 'src/main.ts' });
    const idxFile  = makeFile({ fileName: 'index.ts',     relativePath: 'src/index.ts' });

    const symbols: WorkspaceSymbolSummary[] = targetSymbolKind
        ? [makeSymbol({ name: entityName, kind: targetSymbolKind, relativePath: targetRelPath })]
        : [];

    const qs = makeQS([targetFile, extFile, mainFile, idxFile], symbols);

    // Phase 3: generic files ranked ahead of target (simulates bad keyword scoring)
    const ranked: ScoringResult[] = [
        makeScoringResult(extFile,  80),
        makeScoringResult(mainFile, 75),
        makeScoringResult(idxFile,  70),
        // target is intentionally absent from Phase 3 to test Step A injection
    ];

    const result = runPhase35(svc, qs, [makeEntity(entityName)], ranked);
    assert.strictEqual(topFile(result), targetRelPath,
        `Expected "${entityName}" entity to rank "${targetRelPath}" #1`);
}

// ── 18 Prompt Scenarios ───────────────────────────────────────────────────────

suite('PipelineScenarios – 18 Prompt Regression', () => {

    // 1. Refactor indexer service
    test('Scenario 01: Refactor WorkspaceIndexerService → top: WorkspaceIndexerService.ts', () => {
        assertEntityWins('WorkspaceIndexerService',
            'src/services/indexing/WorkspaceIndexerService.ts', 'class');
    });

    // 2. Fix authentication controller
    test('Scenario 02: Fix LoginController → top: LoginController.ts', () => {
        assertEntityWins('LoginController',
            'src/controllers/auth/LoginController.ts', 'class');
    });

    // 3. Rename interface
    test('Scenario 03: Rename ITokenCounterService → top: ITokenCounterService.ts', () => {
        assertEntityWins('ITokenCounterService',
            'src/models/ITokenCounterService.ts', 'interface');
    });

    // 4. Service by file-stem only (no symbol — should still use Step A injection)
    test('Scenario 04: Review PromptOptimizer → top: PromptOptimizer.ts', () => {
        assertEntityWins('PromptOptimizer',
            'src/services/PromptOptimizer.ts');
    });

    // 5. Orchestrator class
    test('Scenario 05: Debug AIRelevanceOrchestrator → top: AIRelevanceOrchestrator.ts', () => {
        assertEntityWins('AIRelevanceOrchestrator',
            'src/services/orchestrator/AIRelevanceOrchestrator.ts', 'class');
    });

    // 6. Data model
    test('Scenario 06: Inspect ValidationReport → top: ValidationReport.ts', () => {
        assertEntityWins('ValidationReport',
            'src/models/ValidationReport.ts');
    });

    // 7. Command class
    test('Scenario 07: Extend BuildContextCommand → top: BuildContextCommand.ts', () => {
        assertEntityWins('BuildContextCommand',
            'src/commands/BuildContextCommand.ts', 'class');
    });

    // 8. Provider
    test('Scenario 08: Review DashboardWebviewProvider → top: DashboardWebviewProvider.ts', () => {
        assertEntityWins('DashboardWebviewProvider',
            'src/providers/DashboardWebviewProvider.ts', 'class');
    });

    // 9. Result model
    test('Scenario 09: Expand ContextBuildResult → top: ContextBuildResult.ts', () => {
        assertEntityWins('ContextBuildResult',
            'src/models/ContextBuildResult.ts');
    });

    // 10. Utility
    test('Scenario 10: Improve RelevanceScorerService → top: RelevanceScorerService.ts', () => {
        assertEntityWins('RelevanceScorerService',
            'src/services/RelevanceScorerService.ts', 'class');
    });

    // 11. Exact interface by file stem
    test('Scenario 11: Add method to IDependencyAnalyzerService → top: IDependencyAnalyzerService.ts', () => {
        assertEntityWins('IDependencyAnalyzerService',
            'src/models/IDependencyAnalyzerService.ts', 'interface');
    });

    // 12. Analysis service
    test('Scenario 12: Profile WorkspaceAnalyzerService → top: WorkspaceAnalyzerService.ts', () => {
        assertEntityWins('WorkspaceAnalyzerService',
            'src/services/WorkspaceAnalyzerService.ts', 'class');
    });

    // 13. Dependency graph
    test('Scenario 13: Visualise DependencyAnalyzerService → top: DependencyAnalyzerService.ts', () => {
        assertEntityWins('DependencyAnalyzerService',
            'src/services/DependencyAnalyzerService.ts', 'class');
    });

    // 14. Context assembler
    test('Scenario 14: Optimise ContextBuilderService → top: ContextBuilderService.ts', () => {
        assertEntityWins('ContextBuilderService',
            'src/services/ContextBuilderService.ts', 'class');
    });

    // 15. Tokenizer
    test('Scenario 15: Benchmark Tokenizer → top: Tokenizer.ts', () => {
        assertEntityWins('Tokenizer',
            'src/services/Tokenizer.ts', 'class');
    });

    // 16. Token counter
    test('Scenario 16: Increase budget in TokenCounterService → top: TokenCounterService.ts', () => {
        assertEntityWins('TokenCounterService',
            'src/services/TokenCounterService.ts', 'class');
    });

    // 17. Score model
    test('Scenario 17: Decode ScoredFile model → top: ScoredFile.ts', () => {
        assertEntityWins('ScoredFile',
            'src/models/ScoredFile.ts');
    });

    // 18. Entity match service itself
    test('Scenario 18: Add tier to EntityMatchService → top: EntityMatchService.ts', () => {
        assertEntityWins('EntityMatchService',
            'src/services/relevance/EntityMatchService.ts', 'class');
    });
});

// ── NotFound fallback scenarios ───────────────────────────────────────────────

suite('PipelineScenarios – NotFound Fallback', () => {

    test('NotFound entity: KafkaConsumer → injects closest matching file', () => {
        const svc = new EntityMatchService();

        // No KafkaConsumer exists — but a "MessageConsumerService.ts" is close
        const closeFile = makeFile({
            fileName:     'MessageConsumerService.ts',
            relativePath: 'src/services/MessageConsumerService.ts',
        });
        const extFile = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });
        const qs = makeQS([closeFile, extFile], []);

        const ranked: ScoringResult[] = [makeScoringResult(extFile, 40)];
        const result = runPhase35(svc, qs, [makeEntity('KafkaConsumer')], ranked);

        // extension.ts should NOT be ranked #1 (penalty + NotFound fallback)
        // The closest matching file should have been injected (even at lower score)
        assert.ok(result.length >= 2, 'NotFound entity should inject at least one fallback file');
    });

    test('NotFound entity with no similar files → no crash, returns existing ranked list', () => {
        const svc = new EntityMatchService();
        const extFile = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });
        const qs = makeQS([extFile], []);

        const ranked: ScoringResult[] = [makeScoringResult(extFile, 60)];
        const result = runPhase35(svc, qs, [makeEntity('CompletelyMadeUpClass')], ranked);

        // Should not throw and should return at least the original file
        assert.ok(result.length >= 1);
    });
});

// ── Generic suppression sanity checks ────────────────────────────────────────

suite('PipelineScenarios – Generic File Suppression', () => {

    test('extension.ts is penalised when an entity match exists', () => {
        const svc = new EntityMatchService();

        const targetFile = makeFile({
            fileName:     'AuthService.ts',
            relativePath: 'src/services/AuthService.ts',
        });
        const extFile = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });

        const symbols = [makeSymbol({ name: 'AuthService', kind: 'class', relativePath: 'src/services/AuthService.ts' })];
        const qs = makeQS([targetFile, extFile], symbols);

        // Both start at similar Phase 3 scores
        const ranked: ScoringResult[] = [
            makeScoringResult(extFile,   80),
            makeScoringResult(targetFile, 78),
        ];

        const result  = runPhase35(svc, qs, [makeEntity('AuthService')], ranked);
        const sorted  = [...result].sort((a, b) => b.finalScore - a.finalScore);
        const topPath = sorted[0].candidate.file.relativePath;

        assert.strictEqual(topPath, 'src/services/AuthService.ts',
            'AuthService should outrank extension.ts after entity boost + generic penalty');
    });

    test('extension.ts is NOT penalised when its stem appears in keywords', () => {
        const svc = new EntityMatchService();
        const extFile = makeFile({ fileName: 'extension.ts', relativePath: 'src/extension.ts' });
        const qs = makeQS([extFile], []);

        const ranked: ScoringResult[] = [makeScoringResult(extFile, 80)];
        // 'extension' in keywords → generic penalty is bypassed for extension.ts
        const result = runPhase35(svc, qs, [], ranked, ['extension', 'activate']);
        const extScore = result.find(r => r.candidate.file.relativePath === 'src/extension.ts')?.finalScore ?? 0;

        assert.ok(extScore >= 60, `extension.ts score (${extScore}) should not be heavily penalised when 'extension' is in keywords`);
    });
});
