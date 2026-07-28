import * as vscode from 'vscode';
import { Logger } from './utils/Logger';
import { SimpleTokenizer } from './services/Tokenizer';
import { RuleBasedPromptOptimizer } from './services/PromptOptimizer';
import { TokenCounterService } from './services/TokenCounterService';
import { PromptOptimizerService } from './services/PromptOptimizerService';
import { PromptQualityAnalyzerService } from './services/PromptQualityAnalyzerService';
import { SensitiveDataScannerService } from './services/SensitiveDataScannerService';
import { PromptValidationPipeline } from './services/PromptValidationPipeline';
import { SensitiveDataValidationStep } from './services/steps/SensitiveDataValidationStep';
import { PromptQualityValidationStep } from './services/steps/PromptQualityValidationStep';
import { PromptOptimizationStep }       from './services/steps/PromptOptimizationStep';
import { PromptQualityAfterStep }       from './services/steps/PromptQualityAfterStep';
import { WorkspaceAnalyzerService } from './services/WorkspaceAnalyzerService';
import { DependencyAnalyzerService } from './services/DependencyAnalyzerService';
import { RelevanceScorerService } from './services/RelevanceScorerService';
import { ContextBuilderService } from './services/ContextBuilderService';
import { DashboardWebviewProvider } from './providers/DashboardWebviewProvider';
import { CountTokensCommand } from './commands/CountTokensCommand';
import { OptimizePromptCommand } from './commands/OptimizePromptCommand';
import { AnalyzeWorkspaceCommand } from './commands/AnalyzeWorkspaceCommand';
import { BuildContextCommand } from './commands/BuildContextCommand';
import { DashboardCommand } from './commands/DashboardCommand';
import { IndexWorkspaceCommand } from './commands/IndexWorkspaceCommand';
import { WorkspaceIndexStorage } from './services/indexing/WorkspaceIndexStorage';
import { WorkspaceIndexerService } from './services/indexing/WorkspaceIndexerService';
import { WorkspaceStatisticsService } from './services/indexing/WorkspaceStatisticsService';
import { WorkspaceQueryService } from './services/query/WorkspaceQueryService';
import { DependencyGraphStorage } from './services/dependency/DependencyGraphStorage';
import { DependencyGraphBuilderService } from './services/dependency/DependencyGraphBuilderService';
import { DependencyQueryService } from './services/dependency/query/DependencyQueryService';
import { BuildDependencyGraphCommand } from './commands/BuildDependencyGraphCommand';
import { RelevanceWeightsConfig } from './services/relevance/RelevanceWeightsConfig';
import { RelevanceScoreCache }    from './services/relevance/RelevanceScoreCache';
import { RelevanceEngine }        from './services/relevance/RelevanceEngine';
import { KeywordScorer }          from './services/relevance/scorers/KeywordScorer';
import { IntentScorer }           from './services/relevance/scorers/IntentScorer';
import { DomainScorer }           from './services/relevance/scorers/DomainScorer';
import { TechnologyScorer }       from './services/relevance/scorers/TechnologyScorer';
import { FolderScorer }           from './services/relevance/scorers/FolderScorer';
import { DependencyScorer }       from './services/relevance/scorers/DependencyScorer';
import { SymbolScorer }           from './services/relevance/scorers/SymbolScorer';
import { FileNameScorer }         from './services/relevance/scorers/FileNameScorer';
import { ConfigurationScorer }    from './services/relevance/scorers/ConfigurationScorer';
import { RecencyScorer }          from './services/relevance/scorers/RecencyScorer';
import { IRelevanceEngine }       from './interfaces/relevance/IRelevanceEngine';
import { ContextAssemblyService } from './services/context/ContextAssemblyService';
import { ContextAssemblyCache }   from './services/context/ContextAssemblyCache';
import { MarkdownContextExporter } from './services/context/exporters/MarkdownContextExporter';
import { JsonContextExporter }    from './services/context/exporters/JsonContextExporter';
import { AssembleContextCommand } from './commands/AssembleContextCommand';
import { RunCandidatePipelineCommand } from './commands/RunCandidatePipelineCommand';
import { RunAIPipelineCommand }        from './commands/RunAIPipelineCommand';
import { AIRelevanceOrchestrator }    from './services/orchestrator/AIRelevanceOrchestrator';
import { IAIRelevanceOrchestrator }   from './interfaces/orchestrator/IAIRelevanceOrchestrator';
import { EntityMatchService }         from './services/relevance/EntityMatchService';
import { DependencyAwareRanker }      from './services/relevance/DependencyAwareRanker';
import { BusinessVocabularyProvider } from './services/semantic/BusinessVocabularyProvider';
import { WorkspaceSemanticIndex }     from './services/semantic/WorkspaceSemanticIndex';
import { SemanticCandidateDiscoveryService } from './services/semantic/SemanticCandidateDiscoveryService';
import { ISemanticCandidateDiscoveryService } from './interfaces/semantic/ISemanticCandidateDiscoveryService';
import { FeatureUnderstandingService } from './services/semantic/FeatureUnderstandingService';
import { ISmartContextGenerationService } from './interfaces/smartcontext/ISmartContextGenerationService';
import { SmartContextGenerationService }  from './services/smartcontext/SmartContextGenerationService';
import { SmartContextCache }              from './services/smartcontext/SmartContextCache';
import { SummaryGenerator }              from './services/smartcontext/generators/SummaryGenerator';
import { MethodGenerator }               from './services/smartcontext/generators/MethodGenerator';
import { DependencyGenerator }           from './services/smartcontext/generators/DependencyGenerator';
import { ConfigurationGenerator }        from './services/smartcontext/generators/ConfigurationGenerator';
import { InterfaceGenerator }            from './services/smartcontext/generators/InterfaceGenerator';
import { ImplementationGenerator }       from './services/smartcontext/generators/ImplementationGenerator';
import { NamespaceGenerator }            from './services/smartcontext/generators/NamespaceGenerator';
import { SymbolGenerator }               from './services/smartcontext/generators/SymbolGenerator';
// Pipeline Validation (Sprint 3.3.5)
import { IPipelineValidationService }    from './interfaces/pipeline/IPipelineValidationService';
import { PipelineValidationService }     from './services/pipeline/PipelineValidationService';
import { PipelineBenchmarkService }      from './services/pipeline/PipelineBenchmarkService';
import { PipelineReportExporter }        from './services/pipeline/PipelineReportExporter';
import { MarkdownPipelineReportExporter } from './services/pipeline/exporters/MarkdownPipelineReportExporter';
import { JsonPipelineReportExporter }    from './services/pipeline/exporters/JsonPipelineReportExporter';
import { IntentStageValidator }          from './services/pipeline/validators/IntentStageValidator';
import { CandidateStageValidator }       from './services/pipeline/validators/CandidateStageValidator';
import { RelevanceStageValidator }       from './services/pipeline/validators/RelevanceStageValidator';
import { ExplainabilityStageValidator }  from './services/pipeline/validators/ExplainabilityStageValidator';
import { SmartContextStageValidator }    from './services/pipeline/validators/SmartContextStageValidator';
import { ContextAssemblyStageValidator } from './services/pipeline/validators/ContextAssemblyStageValidator';
import { ExportStageValidator }          from './services/pipeline/validators/ExportStageValidator';
// Copilot Integration (Sprint 3.4)
import { ICopilotIntegrationService }    from './interfaces/copilot/ICopilotIntegrationService';
import { CopilotIntegrationService }     from './services/copilot/CopilotIntegrationService';
import { CopilotResultStore }            from './services/copilot/CopilotResultStore';
import { ICopilotAvailabilityService }   from './interfaces/copilot/ICopilotAvailabilityService';
import { CopilotAvailabilityService }    from './services/copilot/CopilotAvailabilityService';
import { BalancedPromptFormatter }       from './services/copilot/formatters/BalancedPromptFormatter';
import { MinimalPromptFormatter }        from './services/copilot/formatters/MinimalPromptFormatter';
import { DetailedPromptFormatter }       from './services/copilot/formatters/DetailedPromptFormatter';
import { DebugPromptFormatter }          from './services/copilot/formatters/DebugPromptFormatter';
import { ArchitectureReviewFormatter }   from './services/copilot/formatters/ArchitectureReviewFormatter';
import { MarkdownCopilotExporter }       from './services/copilot/exporters/MarkdownCopilotExporter';
import { JsonCopilotExporter }           from './services/copilot/exporters/JsonCopilotExporter';
import { PlainTextCopilotExporter }      from './services/copilot/exporters/PlainTextCopilotExporter';
import { GenerateCopilotPromptCommand }         from './commands/GenerateCopilotPromptCommand';
import { GenerateCopilotPromptAdvancedCommand } from './commands/GenerateCopilotPromptAdvancedCommand';
import { PreviewCopilotPromptCommand }   from './commands/PreviewCopilotPromptCommand';
import { CopyCopilotPromptCommand }      from './commands/CopyCopilotPromptCommand';
import { ExportCopilotPromptCommand }    from './commands/ExportCopilotPromptCommand';
import { IWorkspaceStateService }        from './interfaces/workspace/IWorkspaceStateService';
import { WorkspaceStateService }         from './services/workspace/WorkspaceStateService';
// Onboarding (RC3.3)
import { FirstRunExperienceService }     from './services/onboarding/FirstRunExperienceService';
import { IExplainabilityService }      from './interfaces/explainability/IExplainabilityService';
import { ExplainabilityService }       from './services/explainability/ExplainabilityService';
import { ExplanationCache }            from './services/explainability/ExplanationCache';
import { IntentExplanationProvider }   from './services/explainability/providers/IntentExplanationProvider';
import { TechnologyExplanationProvider } from './services/explainability/providers/TechnologyExplanationProvider';
import { OperationExplanationProvider }  from './services/explainability/providers/OperationExplanationProvider';
import { KeywordExplanationProvider }  from './services/explainability/providers/KeywordExplanationProvider';
import { DependencyExplanationProvider } from './services/explainability/providers/DependencyExplanationProvider';
import { SymbolExplanationProvider }   from './services/explainability/providers/SymbolExplanationProvider';
import { FileNameExplanationProvider } from './services/explainability/providers/FileNameExplanationProvider';
import { ConfigurationExplanationProvider } from './services/explainability/providers/ConfigurationExplanationProvider';
import { EntityMatchExplanationProvider } from './services/explainability/providers/EntityMatchExplanationProvider';
import { IntentRuleConfigurationProvider } from './services/intent/configuration/IntentRuleConfigurationProvider';
import { DomainRuleProvider }       from './services/domain/configuration/DomainRuleProvider';
import { DomainAnalyzer }           from './services/domain/DomainAnalyzer';
import { IDomainRuleProvider }      from './interfaces/domain/IDomainRuleProvider';
import { IDomainAnalysisService }   from './interfaces/domain/IDomainAnalysisService';
import { IntentRuleEngine }          from './services/intent/IntentRuleEngine';
import { IntentAnalysisService }     from './services/intent/IntentAnalysisService';
import { IIntentAnalysisService }    from './interfaces/intent/IIntentAnalysisService';
import { RelevanceWeights }          from './models/relevance/RelevanceWeights';
import { ScoringCategory }           from './models/relevance/ScoringCategory';
import * as path                      from 'path';
import { CandidateCache }         from './services/candidates/CandidateCache';
import { CandidateAggregator }    from './services/candidates/CandidateAggregator';
import { KeywordCandidateProvider }       from './services/candidates/providers/KeywordCandidateProvider';
import { DependencyCandidateProvider }    from './services/candidates/providers/DependencyCandidateProvider';
import { FileNameCandidateProvider }      from './services/candidates/providers/FileNameCandidateProvider';
import { ConfigurationCandidateProvider } from './services/candidates/providers/ConfigurationCandidateProvider';
import { RecentChangeCandidateProvider }  from './services/candidates/providers/RecentChangeCandidateProvider';
import { ICommand } from './models/ICommand';
import { Constants } from './utils/Constants';

let logger: Logger | undefined;

export function activate(context: vscode.ExtensionContext): void {
    logger = new Logger('AI Context Optimizer');
    logger.info('Extension activated.');

    // Services
    const tokenizer               = new SimpleTokenizer();
    const promptOptimizer         = new RuleBasedPromptOptimizer();
    const tokenCounterService     = new TokenCounterService(tokenizer);
    const promptOptimizerService  = new PromptOptimizerService(promptOptimizer, tokenCounterService);
    const qualityAnalyzer         = new PromptQualityAnalyzerService();
    const sensitiveScanner        = new SensitiveDataScannerService();
    const validationPipeline      = new PromptValidationPipeline([
        new SensitiveDataValidationStep(sensitiveScanner),
        new PromptQualityValidationStep(qualityAnalyzer),
        new PromptOptimizationStep(promptOptimizerService),
        new PromptQualityAfterStep(qualityAnalyzer),
    ]);
    const workspaceAnalyzerService = new WorkspaceAnalyzerService(tokenCounterService, logger);
    const dependencyAnalyzer      = new DependencyAnalyzerService();
    const relevanceScorer         = new RelevanceScorerService();
    const contextBuilderService   = new ContextBuilderService(
        dependencyAnalyzer, relevanceScorer, tokenCounterService, logger,
    );

    // Semantic indexer + query layer (Sprint 3.1 / 3.1.5)
    const indexStorage     = new WorkspaceIndexStorage();
    const workspaceIndexer = new WorkspaceIndexerService(indexStorage, logger);
    const indexStatsSvc    = new WorkspaceStatisticsService();
    const queryService     = new WorkspaceQueryService(workspaceIndexer, indexStatsSvc, logger);

    // Dependency graph (Sprint 3.2A)
    const depGraphStorage  = new DependencyGraphStorage();
    const depGraphService  = new DependencyGraphBuilderService(queryService, depGraphStorage, logger);
    // Dependency query engine (Sprint 3.2B)
    const depQueryService  = new DependencyQueryService(depGraphStorage, logger);

    const resourcesPath             = path.join(context.extensionPath, 'resources');
    const domainRuleProvider: IDomainRuleProvider = new DomainRuleProvider(resourcesPath, logger);
    const domainAnalyzer: IDomainAnalysisService = new DomainAnalyzer(domainRuleProvider);

    // Relevance Scoring Framework (Sprint 3.2.5)
    const domainWeightOverrides = domainRuleProvider.getConfiguration().rankingWeights;
    const relevanceWeights = RelevanceWeightsConfig.merge(
        Object.entries(domainWeightOverrides).reduce((acc, [k, v]) => {
            if (Object.values(ScoringCategory).includes(k as ScoringCategory)) {
                (acc as Record<string, number>)[k] = v;
            }
            return acc;
        }, {} as Partial<RelevanceWeights>),
    );
    const relevanceCache    = new RelevanceScoreCache();
    const relevanceScorers  = [
        new IntentScorer(),
        new DomainScorer(),
        new TechnologyScorer(),
        new FolderScorer(),
        new KeywordScorer(),
        new DependencyScorer(),
        new SymbolScorer(),
        new FileNameScorer(),
        new ConfigurationScorer(),
        new RecencyScorer(),
    ];
    // relevanceEngine is used by AssembleContextCommand (Sprint 3.2.6).
    const relevanceEngine: IRelevanceEngine = new RelevanceEngine(
        relevanceScorers,
        relevanceWeights,
        relevanceCache,
        queryService,
        depGraphService,
        relevanceScorer,
        domainAnalyzer,
        domainRuleProvider,
        logger,
    );

    // Context Assembly Engine (Sprint 3.2.6)
    const contextCache = new ContextAssemblyCache();
    const contextAssemblyService = new ContextAssemblyService(
        depQueryService,
        queryService,
        [new MarkdownContextExporter(), new JsonContextExporter()],
        contextCache,
        logger,
    );

    // Candidate Generation Pipeline (Sprint 3.2.7)
    const candidateCache = new CandidateCache();
    const candidateProviders = [
        new KeywordCandidateProvider(queryService, logger),
        new DependencyCandidateProvider(depQueryService, queryService, logger),
        new FileNameCandidateProvider(queryService, logger),
        new ConfigurationCandidateProvider(depQueryService, queryService, logger),
        new RecentChangeCandidateProvider(),
    ];
    const candidateAggregator = new CandidateAggregator(candidateProviders, candidateCache, logger);

    // Semantic Candidate Discovery (Sprint 3.3.4)
    const businessVocabularyProvider = new BusinessVocabularyProvider(resourcesPath, logger);
    const featureUnderstandingService = new FeatureUnderstandingService(businessVocabularyProvider, logger);
    const workspaceSemanticIndex     = new WorkspaceSemanticIndex(queryService);
    const semanticDiscoveryService: ISemanticCandidateDiscoveryService =
        new SemanticCandidateDiscoveryService(
            queryService,
            depQueryService,
            businessVocabularyProvider,
            featureUnderstandingService,
            workspaceSemanticIndex,
            logger,
        );

    // Intent Analysis Engine (Sprint 3.3.2)
    const intentConfigProvider      = new IntentRuleConfigurationProvider(resourcesPath, logger);
    const intentRuleEngine          = new IntentRuleEngine(intentConfigProvider);
    const intentAnalysisService: IIntentAnalysisService =
        new IntentAnalysisService(relevanceScorer, intentRuleEngine, logger);

    // AI Explainability Engine (Sprint 3.3.3)
    const explanationCache = new ExplanationCache();
    const explanationProviders = [
        new IntentExplanationProvider(),
        new TechnologyExplanationProvider(),
        new OperationExplanationProvider(),
        new KeywordExplanationProvider(),
        new DependencyExplanationProvider(depQueryService),
        new SymbolExplanationProvider(),
        new FileNameExplanationProvider(),
        new ConfigurationExplanationProvider(),
        new EntityMatchExplanationProvider(),
    ];
    const explainabilityService: IExplainabilityService =
        new ExplainabilityService(explanationProviders, explanationCache, logger);

    // Smart Context Generation Engine (Sprint 3.3.4)
    const smartContextCache = new SmartContextCache();
    const smartContextGenerators = [
        new SummaryGenerator(),
        new InterfaceGenerator(),
        new ImplementationGenerator(),
        new MethodGenerator(),
        new DependencyGenerator(depQueryService),
        new NamespaceGenerator(),
        new SymbolGenerator(),
        new ConfigurationGenerator(),
    ];
    const smartContextService: ISmartContextGenerationService =
        new SmartContextGenerationService(smartContextGenerators, smartContextCache, logger);

    // Pipeline Validation (Sprint 3.3.5)
    const pipelineValidators = [
        new IntentStageValidator(),
        new CandidateStageValidator(),
        new RelevanceStageValidator(),
        new ExplainabilityStageValidator(),
        new SmartContextStageValidator(),
        new ContextAssemblyStageValidator(),
        new ExportStageValidator(),
    ];
    const pipelineBenchmarkService = new PipelineBenchmarkService();
    const pipelineValidationService: IPipelineValidationService =
        new PipelineValidationService(pipelineValidators, pipelineBenchmarkService, logger);
    // Report exporter (available for future commands)
    const _pipelineReportExporter = new PipelineReportExporter([
        new MarkdownPipelineReportExporter(),
        new JsonPipelineReportExporter(),
    ]);

    // AI Relevance Orchestrator (Sprint 3.3.1 – 3.3.5)
    const entityMatchService          = new EntityMatchService();
    const dependencyAwareRanker       = new DependencyAwareRanker(depGraphService, queryService, logger);
    const aiOrchestrator: IAIRelevanceOrchestrator = new AIRelevanceOrchestrator(
        intentAnalysisService,
        relevanceScorer,
        candidateAggregator,
        semanticDiscoveryService,
        relevanceEngine,
        contextAssemblyService,
        queryService,
        explainabilityService,
        smartContextService,
        pipelineValidationService,
        entityMatchService,
        dependencyAwareRanker,
        logger,
    );

    // GitHub Copilot Integration (Sprint 3.4)
    const copilotFormatters = [
        new BalancedPromptFormatter(),
        new MinimalPromptFormatter(),
        new DetailedPromptFormatter(),
        new DebugPromptFormatter(),
        new ArchitectureReviewFormatter(),
    ];
    const copilotExporters = [
        new MarkdownCopilotExporter(),
        new JsonCopilotExporter(),
        new PlainTextCopilotExporter(),
    ];
    const copilotResultStore = new CopilotResultStore();
    const copilotIntegrationService: ICopilotIntegrationService =
        new CopilotIntegrationService(copilotFormatters, copilotExporters, logger);
    const copilotAvailabilityService: ICopilotAvailabilityService =
        new CopilotAvailabilityService(logger);

    // Workspace State Service (Sprint 3.4.2.2)
    const workspaceStateService: IWorkspaceStateService = new WorkspaceStateService(logger);

    // Providers
    const dashboardProvider = new DashboardWebviewProvider(context.extensionUri, context.globalState);
    context.subscriptions.push(dashboardProvider);

    // Output channel for optimization reports (disposed with the extension)
    const reportChannel = vscode.window.createOutputChannel('AI Context Optimizer — Report');
    context.subscriptions.push(reportChannel);

    // Status bar item shown after each optimization (right-aligned, click opens dashboard)
    const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBar.command = Constants.Commands.DASHBOARD;
    statusBar.tooltip = 'Open AI Context Optimizer Dashboard';
    context.subscriptions.push(statusBar);

    // Commands
    const commands: ICommand[] = [
        new CountTokensCommand(tokenCounterService),
        new OptimizePromptCommand(validationPipeline, sensitiveScanner, dashboardProvider, logger, reportChannel, statusBar),
        new AnalyzeWorkspaceCommand(workspaceAnalyzerService, dashboardProvider, logger),
        new BuildContextCommand(contextBuilderService, dashboardProvider, logger),
        new DashboardCommand(dashboardProvider),
        new IndexWorkspaceCommand(workspaceIndexer, queryService, dashboardProvider, logger),
        new BuildDependencyGraphCommand(depGraphService, depQueryService, dashboardProvider, logger),
        new AssembleContextCommand(contextAssemblyService, relevanceEngine, queryService, dashboardProvider, logger),
        new RunCandidatePipelineCommand(candidateAggregator, relevanceScorer, queryService, dashboardProvider, logger),
        new RunAIPipelineCommand(aiOrchestrator, queryService, dashboardProvider, logger),
        new GenerateCopilotPromptCommand(aiOrchestrator, queryService, workspaceIndexer, depGraphService, depQueryService, workspaceStateService, copilotAvailabilityService, copilotIntegrationService, copilotResultStore, dashboardProvider, logger),
        new GenerateCopilotPromptAdvancedCommand(aiOrchestrator, queryService, workspaceIndexer, depGraphService, depQueryService, workspaceStateService, copilotAvailabilityService, copilotIntegrationService, copilotResultStore, dashboardProvider, logger),
        new PreviewCopilotPromptCommand(copilotResultStore, logger),
        new CopyCopilotPromptCommand(copilotResultStore, dashboardProvider, logger),
        new ExportCopilotPromptCommand(copilotResultStore, copilotIntegrationService, dashboardProvider, logger),
    ];

    for (const command of commands) {
        command.register(context);
    }

    // ── First-run onboarding experience (RC3.3) ────────────────────────────
    const firstRunService = new FirstRunExperienceService(context.globalState, copilotAvailabilityService);
    void firstRunService.runIfFirstTime();

    context.subscriptions.push({ dispose: () => logger?.dispose() });
}

export function deactivate(): void {
    logger?.info('Extension deactivated.');
}
