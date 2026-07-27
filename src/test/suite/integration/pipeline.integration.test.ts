import * as assert from 'assert';
import * as path   from 'path';
import { WorkspaceIndexerService }           from '../../../services/indexing/WorkspaceIndexerService';
import { WorkspaceIndexStorage }             from '../../../services/indexing/WorkspaceIndexStorage';
import { DependencyGraphBuilderService }     from '../../../services/dependency/DependencyGraphBuilderService';
import { DependencyGraphStorage }            from '../../../services/dependency/DependencyGraphStorage';
import { IntentAnalysisService }             from '../../../services/intent/IntentAnalysisService';
import { IntentRuleEngine }                  from '../../../services/intent/IntentRuleEngine';
import { IntentRuleConfigurationProvider }   from '../../../services/intent/configuration/IntentRuleConfigurationProvider';
import { RelevanceScorerService }            from '../../../services/RelevanceScorerService';
import { ContextAssemblyService }            from '../../../services/context/ContextAssemblyService';
import { ContextAssemblyCache }              from '../../../services/context/ContextAssemblyCache';
import { ExplainabilityService }             from '../../../services/explainability/ExplainabilityService';
import { ExplanationCache }                  from '../../../services/explainability/ExplanationCache';
import { IntentExplanationProvider }         from '../../../services/explainability/providers/IntentExplanationProvider';
import { KeywordExplanationProvider }        from '../../../services/explainability/providers/KeywordExplanationProvider';
import { FileNameExplanationProvider }       from '../../../services/explainability/providers/FileNameExplanationProvider';
import { SmartContextGenerationService }     from '../../../services/smartcontext/SmartContextGenerationService';
import { SmartContextCache }                 from '../../../services/smartcontext/SmartContextCache';
import { SummaryGenerator }                  from '../../../services/smartcontext/generators/SummaryGenerator';
import { PipelineValidationService }         from '../../../services/pipeline/PipelineValidationService';
import { PipelineBenchmarkService }           from '../../../services/pipeline/PipelineBenchmarkService';
import { IntentStageValidator }               from '../../../services/pipeline/validators/IntentStageValidator';
import { CandidateStageValidator }            from '../../../services/pipeline/validators/CandidateStageValidator';
import { RelevanceStageValidator }            from '../../../services/pipeline/validators/RelevanceStageValidator';
import { ContextAssemblyStageValidator }      from '../../../services/pipeline/validators/ContextAssemblyStageValidator';
import { ExplainabilityStageValidator }       from '../../../services/pipeline/validators/ExplainabilityStageValidator';
import { SmartContextStageValidator }         from '../../../services/pipeline/validators/SmartContextStageValidator';
import { PipelineStage }                     from '../../../models/pipeline/PipelineStage';
import { defaultContextAssemblyOptions }     from '../../../models/context/ContextAssemblyOptions';
import { WorkspaceFileSummary }              from '../../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary }            from '../../../models/query/WorkspaceSymbolSummary';
import { MockLogger }                        from '../../mocks/MockLogger';
import { MockDependencyQueryService }        from '../../mocks/MockDependencyQueryService';
import { MockWorkspaceQueryService }         from '../../mocks/MockWorkspaceQueryService';
import { CandidateSourceType }               from '../../../models/candidates/CandidateSourceType';
import { makeIntentAnalysis, makeScoringResults } from '../../fixtures/SampleData';

/**
 * Integration tests: exercising complete pipeline slices
 * end-to-end (indexing → context assembly → explanation).
 *
 * These run in the VS Code extension host against the AI Context Optimizer
 * workspace itself.
 */
suite('Pipeline Integration', function () {
    this.timeout(30_000);

    const resourcesPath = path.join(__dirname, '../../../../resources');
    let logger: MockLogger;

    setup(() => { logger = new MockLogger(); });

    /** Build an assembly service from an indexed file array. */
    function makeAssembler(
        files:   WorkspaceFileSummary[],
        symbols: WorkspaceSymbolSummary[] = [],
    ): ContextAssemblyService {
        return new ContextAssemblyService(
            new MockDependencyQueryService(),
            new MockWorkspaceQueryService(files, symbols),
            [],
            new ContextAssemblyCache(),
            logger,
        );
    }

    // ── Full indexer → context assembly pipeline ──────────────────────────────

    test('Index → ContextAssembly: assembles a package from the real workspace', async () => {
        const indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
        const index   = await indexer.rebuildIndex();
        assert.ok(index.getFiles().length > 0, 'Workspace must have indexed files');

        const topFiles: WorkspaceFileSummary[] = index.getFiles().slice(0, 10).map(f => ({
            fileName: f.fileName, relativePath: f.relativePath, extension: f.extension,
            language: f.language, fileSizeBytes: f.fileSizeBytes, lineCount: f.lineCount,
            estimatedTokenCount: f.estimatedTokenCount, symbolCount: f.symbols.length,
            modifiedAt: f.modifiedAt,
        }));

        const ranked = makeScoringResults(topFiles);
        const svc    = makeAssembler(topFiles);

        const pkg = await svc.assemble({
            prompt: 'Fix the authentication service',
            rankedCandidates: ranked,
            budget: { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
            options: defaultContextAssemblyOptions(),
            indexVersion: index.builtAt,
            graphVersion: null,
        });

        assert.ok(pkg.summary.totalFilesIncluded > 0, 'Context package must include at least one file');
    });

    test('Index → ContextAssembly → Explainability pipeline works end-to-end', async () => {
        const indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
        const index   = await indexer.rebuildIndex();

        const topFiles: WorkspaceFileSummary[] = index.getFiles().slice(0, 5).map(f => ({
            fileName: f.fileName, relativePath: f.relativePath, extension: f.extension,
            language: f.language, fileSizeBytes: f.fileSizeBytes, lineCount: f.lineCount,
            estimatedTokenCount: f.estimatedTokenCount, symbolCount: f.symbols.length,
            modifiedAt: f.modifiedAt,
        }));

        const ranked  = makeScoringResults(topFiles);
        const svc     = makeAssembler(topFiles);

        const pkg = await svc.assemble({
            prompt: 'Fix authentication', rankedCandidates: ranked,
            budget: { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
            options: defaultContextAssemblyOptions(),
            indexVersion: index.builtAt, graphVersion: null,
        });

        const config  = new IntentRuleConfigurationProvider(resourcesPath, logger);
        const engine  = new IntentRuleEngine(config);
        const intent  = new IntentAnalysisService(new RelevanceScorerService(), engine, logger)
                            .analyze({ prompt: 'Fix authentication' });

        const explanation = new ExplainabilityService(
            [new IntentExplanationProvider(), new KeywordExplanationProvider(), new FileNameExplanationProvider()],
            new ExplanationCache(), logger,
        ).explain({ prompt: 'Fix authentication', intentAnalysis: intent, rankedCandidates: ranked, contextPackage: pkg });

        assert.ok(explanation.items.length > 0, 'Explanation must include items');
    });

    test('Intent → Relevance pipeline produces ranked keywords', () => {
        const prompt  = 'Fix SignalR reconnect issue in Angular client';
        const config  = new IntentRuleConfigurationProvider(resourcesPath, logger);
        const engine  = new IntentRuleEngine(config);
        const intent  = new IntentAnalysisService(new RelevanceScorerService(), engine, logger)
                            .analyze({ prompt });
        const keywords = new RelevanceScorerService().extractKeywords(prompt);

        assert.strictEqual(intent.primaryIntent, 'BugFix');
        assert.ok(keywords.length > 0, 'Keywords must be extracted');
    });

    // ── Dependency graph integration ──────────────────────────────────────────

    test('Index → DependencyGraph pipeline builds a non-empty graph', async () => {
        const indexStorage = new WorkspaceIndexStorage();
        const localIndexer = new WorkspaceIndexerService(indexStorage, logger);
        const index        = await localIndexer.rebuildIndex();

        // Build a query service using the mock populated with data from index
        const files: WorkspaceFileSummary[] = index.getFiles().map(f => ({
            fileName: f.fileName, relativePath: f.relativePath, extension: f.extension,
            language: f.language, fileSizeBytes: f.fileSizeBytes, lineCount: f.lineCount,
            estimatedTokenCount: f.estimatedTokenCount, symbolCount: f.symbols.length,
            modifiedAt: f.modifiedAt,
        }));
        const symbols: WorkspaceSymbolSummary[] = index.getFiles().flatMap(f =>
            f.symbols.map(s => ({
                name: s.name, kind: s.kind, relativePath: f.relativePath,
                fileName: f.fileName, line: s.line,
            }))
        );

        const builder = new DependencyGraphBuilderService(
            new MockWorkspaceQueryService(files, symbols),
            new DependencyGraphStorage(),
            logger,
        );
        const graph = await builder.rebuildGraph();

        assert.ok(graph.getNodes().length > 0, 'Dependency graph must have nodes');
    });

    // ── Empty workspace ───────────────────────────────────────────────────────

    test('ContextAssembly with zero candidates returns empty package', async () => {
        const svc = makeAssembler([]);
        const pkg = await svc.assemble({
            prompt: 'Fix something', rankedCandidates: [],
            budget: { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
            options: defaultContextAssemblyOptions(),
            indexVersion: null, graphVersion: null,
        });

        assert.strictEqual(pkg.summary.totalFilesIncluded, 0);
    });

    // ── Pipeline validation health check ─────────────────────────────────────

    test('PipelineValidationService produces Good or better for a complete pipeline', async () => {
        const indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
        const index   = await indexer.rebuildIndex();

        const topFiles: WorkspaceFileSummary[] = index.getFiles().slice(0, 5).map(f => ({
            fileName: f.fileName, relativePath: f.relativePath, extension: f.extension,
            language: f.language, fileSizeBytes: f.fileSizeBytes, lineCount: f.lineCount,
            estimatedTokenCount: f.estimatedTokenCount, symbolCount: f.symbols.length,
            modifiedAt: f.modifiedAt,
        }));

        const ranked  = makeScoringResults(topFiles);
        const svc     = makeAssembler(topFiles);

        const pkg = await svc.assemble({
            prompt: 'Fix auth', rankedCandidates: ranked,
            budget: { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
            options: defaultContextAssemblyOptions(),
            indexVersion: index.builtAt, graphVersion: null,
        });

        const validationReport = new PipelineValidationService(
            [new IntentStageValidator(), new CandidateStageValidator(), new RelevanceStageValidator(),
             new ContextAssemblyStageValidator(), new ExplainabilityStageValidator(), new SmartContextStageValidator()],
            new PipelineBenchmarkService(),
            logger,
        ).validate({
            prompt:          'Fix auth',
            pipelineVersion: '1.0.0',
            ranAt:           new Date().toISOString(),
            phaseTimings: {
                [PipelineStage.IntentAnalysis]:      5,
                [PipelineStage.KeywordExtraction]:   3,
                [PipelineStage.CandidateGeneration]: 8,
                [PipelineStage.RelevanceRanking]:    6,
                [PipelineStage.Explainability]:      4,
                [PipelineStage.SmartContext]:        3,
                [PipelineStage.ContextAssembly]:    12,
            },
            intentAnalysis:   makeIntentAnalysis(),
            keywords:         new RelevanceScorerService().extractKeywords('Fix auth'),
            candidates:       ranked.map(r => ({
                relativePath:        r.candidate.file.relativePath,
                fileName:            r.candidate.file.fileName,
                language:            r.candidate.file.language,
                estimatedTokenCount: r.candidate.file.estimatedTokenCount,
                symbolCount:         r.candidate.file.symbolCount,
                lineCount:           r.candidate.file.lineCount,
                sources: [{ providerName: 'Keyword', sourceType: CandidateSourceType.Keyword, confidence: 80 }],
                mergedConfidence: 80,
            })),
            rankedCandidates: ranked,
            contextPackage:   pkg,
            explanationResult: null,
            smartContext:      null,
        });

        assert.ok(validationReport.health.score >= 75,
            `Expected at least Good health, got score=${validationReport.health.score} (${validationReport.health.label})`);
    });
});
