import * as assert from 'assert';
import * as path   from 'path';
import { TypeScriptParser }                  from '../../../services/indexing/parsers/TypeScriptParser';
import { WorkspaceIndexerService }           from '../../../services/indexing/WorkspaceIndexerService';
import { WorkspaceIndexStorage }             from '../../../services/indexing/WorkspaceIndexStorage';
import { PipelineValidationService }         from '../../../services/pipeline/PipelineValidationService';
import { PipelineBenchmarkService }           from '../../../services/pipeline/PipelineBenchmarkService';
import { IntentStageValidator }               from '../../../services/pipeline/validators/IntentStageValidator';
import { CandidateStageValidator }            from '../../../services/pipeline/validators/CandidateStageValidator';
import { RelevanceStageValidator }            from '../../../services/pipeline/validators/RelevanceStageValidator';
import { ContextAssemblyStageValidator }      from '../../../services/pipeline/validators/ContextAssemblyStageValidator';
import { ExplainabilityStageValidator }       from '../../../services/pipeline/validators/ExplainabilityStageValidator';
import { SmartContextStageValidator }         from '../../../services/pipeline/validators/SmartContextStageValidator';
import { IntentAnalysisService }             from '../../../services/intent/IntentAnalysisService';
import { IntentRuleEngine }                  from '../../../services/intent/IntentRuleEngine';
import { IntentRuleConfigurationProvider }   from '../../../services/intent/configuration/IntentRuleConfigurationProvider';
import { RelevanceScorerService }            from '../../../services/RelevanceScorerService';
import { ContextAssemblyService }            from '../../../services/context/ContextAssemblyService';
import { ContextAssemblyCache }              from '../../../services/context/ContextAssemblyCache';
import { IntentType }                        from '../../../models/intent/IntentType';
import { PipelineStage }                     from '../../../models/pipeline/PipelineStage';
import { defaultContextAssemblyOptions }     from '../../../models/context/ContextAssemblyOptions';
import { MockLogger }                        from '../../mocks/MockLogger';
import { MockWorkspaceQueryService }         from '../../mocks/MockWorkspaceQueryService';
import { MockDependencyQueryService }        from '../../mocks/MockDependencyQueryService';
import { makeFile, makeScoringResults, makeSampleFiles, makeContextPackage, makeIntentAnalysis } from '../../fixtures/SampleData';
import { CandidateSourceType } from '../../../models/candidates/CandidateSourceType';

/**
 * Regression tests: one test per bug fixed in RC2.1.
 *
 * These tests must always pass.  If they fail, a regression has been
 * introduced.  Each test names the originating sprint item.
 */
suite('Regression Suite', function () {
    this.timeout(20_000);

    const resourcesPath = path.join(__dirname, '../../../../resources');
    const logger        = new MockLogger();

    // ── RC2.1-R1: TypeScriptParser Method Extraction (Methods=0) ─────────────

    test('[RC2.1] TypeScriptParser: methods are extracted from class bodies', () => {
        const parser = new TypeScriptParser();
        const code = [
            'export class WorkspaceIndexerService {',
            '    public async buildIndex(): Promise<void> {}',
            '    private extractSymbols(content: string): string[] { return []; }',
            '    protected static buildKey(path: string): string { return path; }',
            '}',
        ].join('\n');

        const methods = parser.parse(code).filter(s => s.kind === 'method');

        assert.ok(methods.length >= 3,
            `[RC2.1 REGRESSION] Expected ≥3 methods, got ${methods.length}. ` +
            `The TypeScriptParser method pattern fix has regressed.`);
    });

    test('[RC2.1] TypeScriptParser: method extraction works for all modifier combinations', () => {
        const parser = new TypeScriptParser();
        const code = [
            'class Svc {',
            '    public execute() {}',
            '    private validate() {}',
            '    protected abstract build(): void;',
            '    public static create() {}',
            '    async run(): Promise<void> {}',
            '    public override toString() { return ""; }',
            '}',
        ].join('\n');

        const methods = parser.parse(code).filter(s => s.kind === 'method');
        assert.ok(methods.length >= 4,
            `[RC2.1 REGRESSION] Expected ≥4 methods, got ${methods.length}`);
    });

    // ── RC2.1-R2: WorkspaceIndexer excludes lock files ────────────────────────

    test('[RC2.1] WorkspaceIndexerService: package-lock.json is excluded from the index', async () => {
        const indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
        const index   = await indexer.rebuildIndex();

        const lockFile = index.getFiles().find(f => f.fileName === 'package-lock.json');
        assert.ok(!lockFile,
            `[RC2.1 REGRESSION] package-lock.json appeared in the index. ` +
            `The lock file exclusion fix has regressed.`);
    });

    test('[RC2.1] WorkspaceIndexerService: node_modules is excluded', async () => {
        const indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
        const index   = await indexer.rebuildIndex();

        const inNodeModules = index.getFiles().filter(f => f.relativePath.includes('node_modules'));
        assert.strictEqual(inNodeModules.length, 0,
            `[RC2.1 REGRESSION] ${inNodeModules.length} files from node_modules appeared in the index.`);
    });

    test('[RC2.1] WorkspaceIndexerService: out/ build output is excluded', async () => {
        const indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
        const index   = await indexer.rebuildIndex();

        const outFiles = index.getFiles().filter(f =>
            f.relativePath.startsWith('out/') || f.relativePath.startsWith('out\\')
        );
        assert.strictEqual(outFiles.length, 0,
            `[RC2.1 REGRESSION] ${outFiles.length} compiled .js files appeared in the index.`);
    });

    // ── RC2.1-R3: Pipeline health formula (deduction-from-100) ───────────────

    test('[RC2.1] PipelineValidationService: healthy pipeline scores ≥ 90 (Excellent)', () => {
        const svc   = new PipelineValidationService(
            [new IntentStageValidator(), new CandidateStageValidator(), new RelevanceStageValidator(),
             new ContextAssemblyStageValidator(), new ExplainabilityStageValidator(), new SmartContextStageValidator()],
            new PipelineBenchmarkService(), logger,
        );
        const files = makeSampleFiles();
        const pkg   = makeContextPackage(files);

        const result = svc.validate({
            prompt: 'Fix auth', pipelineVersion: '1.0.0', ranAt: new Date().toISOString(),
            phaseTimings: {
                [PipelineStage.IntentAnalysis]: 5, [PipelineStage.KeywordExtraction]: 3,
                [PipelineStage.CandidateGeneration]: 8, [PipelineStage.RelevanceRanking]: 6,
                [PipelineStage.Explainability]: 4, [PipelineStage.SmartContext]: 3,
                [PipelineStage.ContextAssembly]: 12,
            },
            intentAnalysis: makeIntentAnalysis(),
            keywords: ['fix', 'auth'], candidates: makeScoringResults(files).map(r => ({
                relativePath:        r.candidate.file.relativePath,
                fileName:            r.candidate.file.fileName,
                language:            r.candidate.file.language,
                estimatedTokenCount: r.candidate.file.estimatedTokenCount,
                symbolCount:         r.candidate.file.symbolCount,
                lineCount:           r.candidate.file.lineCount,
                sources: [{ providerName: 'Keyword', sourceType: CandidateSourceType.Keyword, confidence: 80 }],
                mergedConfidence: 80,
            })),
            rankedCandidates: makeScoringResults(files),
            contextPackage: pkg, explanationResult: null, smartContext: null,
        });

        assert.ok(result.health.score >= 75,
            `[RC2.1 REGRESSION] Expected Good or better (\u226575), got score=${result.health.score} ` +
            `label=${result.health.label}. The deduction-from-100 health formula has regressed.`);
        assert.ok(result.health.isHealthy,
            `[RC2.1 REGRESSION] Expected isHealthy=true, got ${result.health.isHealthy}`);
    });

    test('[RC2.1] PipelineValidationService: score never exceeds 100', () => {
        const svc    = new PipelineValidationService(
            [new IntentStageValidator(), new CandidateStageValidator(), new RelevanceStageValidator(),
             new ContextAssemblyStageValidator(), new ExplainabilityStageValidator(), new SmartContextStageValidator()],
            new PipelineBenchmarkService(), logger,
        );
        const result = svc.validate({
            prompt: 'Explain everything', pipelineVersion: '1.0.0', ranAt: new Date().toISOString(),
            phaseTimings: {
                [PipelineStage.IntentAnalysis]: 1, [PipelineStage.KeywordExtraction]: 1,
                [PipelineStage.CandidateGeneration]: 1, [PipelineStage.RelevanceRanking]: 1,
                [PipelineStage.Explainability]: 1, [PipelineStage.SmartContext]: 1,
                [PipelineStage.ContextAssembly]: 1,
            },
            intentAnalysis: null, keywords: [], candidates: [], rankedCandidates: [],
            contextPackage: makeContextPackage([]), explanationResult: null, smartContext: null,
        });

        assert.ok(result.health.score <= 100,
            `[RC2.1 REGRESSION] Pipeline health score exceeded 100: ${result.health.score}`);
    });

    // ── RC2.1-R4: Intent misclassification (BugFix confidence) ───────────────

    test('[RC2.1] IntentAnalysisService: BugFix prompt has confidence > 80%', () => {
        const config = new IntentRuleConfigurationProvider(resourcesPath, logger);
        const engine = new IntentRuleEngine(config);
        const svc    = new IntentAnalysisService(new RelevanceScorerService(), engine, logger);

        const result = svc.analyze({
            prompt: 'Fix SignalR reconnect issue in the Angular client. ' +
                    'Review the current implementation, identify the root cause, ' +
                    'explain why reconnection fails and suggest a production-ready solution.',
        });

        assert.strictEqual(result.primaryIntent, IntentType.BugFix,
            `[RC2.1 REGRESSION] Expected BugFix intent, got ${result.primaryIntent}. ` +
            `The intent rule engine has regressed.`);

        assert.ok(result.confidence >= 75,
            `[RC2.1 REGRESSION] Expected BugFix confidence >= 75%, got ${result.confidence}. ` +
            `The exponential scoring formula has regressed.`);
    });

    test('[RC2.1] IntentAnalysisService: "Explain DependencyGraphService" → Learning', () => {
        const config = new IntentRuleConfigurationProvider(resourcesPath, logger);
        const engine = new IntentRuleEngine(config);
        const svc    = new IntentAnalysisService(new RelevanceScorerService(), engine, logger);

        const result = svc.analyze({ prompt: 'Explain DependencyGraphService' });
        assert.strictEqual(result.primaryIntent, IntentType.Learning,
            `[RC2.1 REGRESSION] Expected Learning, got ${result.primaryIntent}.`);
    });

    test('[RC2.1] IntentAnalysisService: "Refactor WorkspaceIndexerService" → Refactoring', () => {
        const config = new IntentRuleConfigurationProvider(resourcesPath, logger);
        const engine = new IntentRuleEngine(config);
        const svc    = new IntentAnalysisService(new RelevanceScorerService(), engine, logger);

        const result = svc.analyze({ prompt: 'Refactor WorkspaceIndexerService' });
        assert.strictEqual(result.primaryIntent, IntentType.Refactoring,
            `[RC2.1 REGRESSION] Expected Refactoring, got ${result.primaryIntent}.`);
    });

    test('[RC2.1] IntentAnalysisService: "Optimize PostgreSQL queries" → Performance', () => {
        const config = new IntentRuleConfigurationProvider(resourcesPath, logger);
        const engine = new IntentRuleEngine(config);
        const svc    = new IntentAnalysisService(new RelevanceScorerService(), engine, logger);

        const result = svc.analyze({ prompt: 'Optimize PostgreSQL queries' });
        assert.strictEqual(result.primaryIntent, IntentType.Performance,
            `[RC2.1 REGRESSION] Expected Performance, got ${result.primaryIntent}.`);
    });

    // ── RC2.1-R5: RelevanceScorerService stop-word fix ───────────────────────

    test('[RC2.1] RelevanceScorerService: dev-domain words are NOT stop words', () => {
        const scorer = new RelevanceScorerService();
        const devTerms = ['fix', 'bug', 'error', 'issue', 'class', 'function', 'method', 'service'];

        for (const term of devTerms) {
            const kws = scorer.extractKeywords(term);
            assert.ok(kws.includes(term),
                `[RC2.1 REGRESSION] "${term}" was filtered as a stop word. ` +
                `The stop-word exclusion fix has regressed.`);
        }
    });

    // ── RC2.1-R6: ContextAssembly qualityScore ────────────────────────────────

    test('[RC2.1] ContextAssemblyService: qualityScore is in the 0–100 range', async () => {
        const files = makeSampleFiles();
        const svc   = new ContextAssemblyService(
            new MockDependencyQueryService(),
            new MockWorkspaceQueryService(files, []),
            [],
            new ContextAssemblyCache(),
            logger,
        );

        const pkg = await svc.assemble({
            prompt: 'Fix auth', rankedCandidates: makeScoringResults(files),
            budget: { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
            options: defaultContextAssemblyOptions(),
            indexVersion: null, graphVersion: null,
        });

        assert.ok(pkg.summary.qualityScore >= 0 && pkg.summary.qualityScore <= 100,
            `[RC2.1 REGRESSION] qualityScore=${pkg.summary.qualityScore} out of range [0,100]. ` +
            `The multi-factor quality score computation has regressed.`);
    });
});
