export function getDashboardScript(): string {
    // NOTE: this string is embedded inside a <script nonce="..."> tag.
    // Do NOT use template literals (${}) here — they will be interpreted
    // by the outer TypeScript template at build time.
    return /* javascript */ `
(function () {
    'use strict';

    var vscode = acquireVsCodeApi();

    // ── DOM references ────────────────────────────────────────────────────────
    function el(id) { return document.getElementById(id); }

    var dom = {
        // Optimization stats
        statOriginal:   el('stat-original'),
        statOptimized:  el('stat-optimized'),
        statSaved:      el('stat-saved'),
        statPct:        el('stat-pct'),
        statQuality:    el('stat-quality'),
        statSensitive:  el('stat-sensitive'),
        // Onboarding banner
        onboardingBanner:  el('onboarding-banner'),
        btnDismissBanner:  el('btn-dismiss-banner'),
        // History
        historyBody:    el('history-body'),
        emptyState:     el('empty-state'),
        btnClear:       el('btn-clear-history'),
        btnOptimize:    el('btn-optimize'),
        historySearch:  el('history-search'),
        suggestionsBody: el('suggestions-body'),
        // Last Optimization
        lastOptSection:    el('last-opt-section'),
        lastOptOriginal:   el('last-opt-original'),
        lastOptOptimized:  el('last-opt-optimized'),
        lastOptTimestamp:  el('last-opt-timestamp'),
        lastOptBadgeRed:   el('last-opt-badge-reduction'),
        lastOptBadgeQual:  el('last-opt-badge-quality'),
        lastOptRules:      el('last-opt-rules'),
        btnCopyOrigLast:   el('btn-copy-original-last'),
        btnCopyOptLast:    el('btn-copy-optimized-last'),
        // Workspace
        wsEmpty:        el('ws-empty'),
        wsResults:      el('ws-results'),
        wsTimestamp:    el('ws-timestamp'),
        wsFiles:        el('ws-files'),
        wsFolders:      el('ws-folders'),
        wsTokens:       el('ws-tokens'),
        wsLines:        el('ws-lines'),
        wsLanguages:    el('ws-languages'),
        wsLargestFiles: el('ws-largest-files'),
        btnAnalyze:     el('btn-analyze-workspace'),
        // Context Builder
        ctxPrompt:      el('ctx-prompt'),
        ctxBuilding:    el('ctx-building'),
        ctxEmpty:       el('ctx-empty'),
        ctxResults:     el('ctx-results'),
        ctxPromptLabel: el('ctx-prompt-label'),
        ctxFileCount:   el('ctx-file-count'),
        ctxTokenTotal:  el('ctx-token-total'),
        ctxTimestamp:   el('ctx-timestamp'),
        ctxFileList:    el('ctx-file-list'),
        btnBuildCtx:    el('btn-build-context'),
        // Workspace Intelligence (semantic index)
        idxEmpty:       el('idx-empty'),
        idxIndexing:    el('idx-indexing'),
        idxResults:     el('idx-results'),
        idxFiles:       el('idx-files'),
        idxClasses:     el('idx-classes'),
        idxInterfaces:  el('idx-interfaces'),
        idxFunctions:   el('idx-functions'),
        idxMethods:     el('idx-methods'),
        idxTokens:      el('idx-tokens'),
        idxLanguages:   el('idx-languages'),
        idxLargest:     el('idx-largest'),
        idxTimestamp:   el('idx-timestamp'),
        btnBuildIndex:  el('btn-build-index'),
        // Dependency Graph
        depEmpty:        el('dep-empty'),
        depBuilding:     el('dep-building'),
        depResults:      el('dep-results'),
        depNodes:        el('dep-nodes'),
        depEdges:        el('dep-edges'),
        depAvg:          el('dep-avg'),
        depConfig:       el('dep-config'),
        depDepth:        el('dep-depth'),
        depCycles:       el('dep-cycles'),
        depIsolated:     el('dep-isolated'),
        depConnected:    el('dep-connected'),
        depTimestamp:    el('dep-timestamp'),
        btnBuildDepGraph: el('btn-build-dep-graph'),
        // Context Assembly
        ctxPkgPrompt:       el('ctx-pkg-prompt'),
        ctxPkgBudget:       el('ctx-pkg-budget'),
        ctxPkgBuilding:     el('ctx-pkg-building'),
        ctxPkgEmpty:        el('ctx-pkg-empty'),
        ctxPkgResults:      el('ctx-pkg-results'),
        ctxPkgFiles:        el('ctx-pkg-files'),
        ctxPkgExcluded:     el('ctx-pkg-excluded'),
        ctxPkgTokens:       el('ctx-pkg-tokens'),
        ctxPkgBudgetPct:    el('ctx-pkg-budget-pct'),
        ctxPkgQuality:      el('ctx-pkg-quality'),
        ctxPkgTimestamp:    el('ctx-pkg-timestamp'),
        ctxPkgExcludedList: el('ctx-pkg-excluded-list'),
        ctxPkgExcludedItems: el('ctx-pkg-excluded-items'),
        btnAssembleCtx:     el('btn-assemble-ctx'),
        // Candidate Pipeline
        pipePrompt:         el('pipe-prompt'),
        pipeRunning:        el('pipe-running'),
        pipeEmpty:          el('pipe-empty'),
        pipeResults:        el('pipe-results'),
        pipeProviders:      el('pipe-providers'),
        pipeRetrieved:      el('pipe-retrieved'),
        pipeMerged:         el('pipe-merged'),
        pipeDuplicates:     el('pipe-duplicates'),
        pipeConfidence:     el('pipe-confidence'),
        pipeTimestamp:      el('pipe-timestamp'),
        pipeProviderBreakdown: el('pipe-provider-breakdown'),
        btnRunPipeline:     el('btn-run-pipeline'),
        // AI Pipeline
        aiPipePrompt:       el('ai-pipe-prompt'),
        aiPipeBudget:       el('ai-pipe-budget'),
        aiPipeRunning:      el('ai-pipe-running'),
        aiPipeEmpty:        el('ai-pipe-empty'),
        aiPipeResults:      el('ai-pipe-results'),
        aiPipeTime:         el('ai-pipe-time'),
        aiPipeCandidates:   el('ai-pipe-candidates'),
        aiPipeRanked:       el('ai-pipe-ranked'),
        aiPipeFiles:        el('ai-pipe-files'),
        aiPipeTokens:       el('ai-pipe-tokens'),
        aiPipeDomain:       el('ai-pipe-domain'),
        aiPipeDomainConfidence: el('ai-pipe-domain-confidence'),
        aiPipeTechnologies: el('ai-pipe-technologies'),
        aiPipeFactors:      el('ai-pipe-factors'),
        aiPipeReasons:      el('ai-pipe-reasons'),
        aiPipeTimestamp:    el('ai-pipe-timestamp'),
        prepClipboardStatus: el('prep-clipboard-status'),
        prepClipboardTime:   el('prep-clipboard-time'),
        btnRunAIPipeline:   el('btn-run-ai-pipeline'),
        // Semantic Discovery
        sdEmpty:            el('sd-empty'),
        sdResults:          el('sd-results'),
        sdTime:             el('sd-time'),
        sdCandidates:       el('sd-candidates'),
        sdExpanded:         el('sd-expanded'),
        sdVocab:            el('sd-vocab'),
        sdEntity:           el('sd-entity'),
        sdFolder:           el('sd-folder'),
        sdDep:              el('sd-dep'),
        sdCross:            el('sd-cross'),
        sdNamespace:        el('sd-namespace'),
        sdTechnology:       el('sd-technology'),
        sdDomain:           el('sd-domain'),
        sdSignals:          el('sd-signals'),
        sdCrossLinks:       el('sd-cross-links'),
        sdTimestamp:        el('sd-timestamp'),
        // Feature Understanding
        fuEmpty:            el('fu-empty'),
        fuResults:          el('fu-results'),
        fuFeature:          el('fu-feature'),
        fuEntity:           el('fu-entity'),
        fuTime:             el('fu-time'),
        fuCandidates:       el('fu-candidates'),
        fuTechnologies:     el('fu-technologies'),
        fuOperations:       el('fu-operations'),
        fuVocabulary:       el('fu-vocabulary'),
        fuSignals:          el('fu-signals'),
        fuCrossLinks:       el('fu-cross-links'),
        fuTimestamp:        el('fu-timestamp'),
        // Intent Analysis
        intentEmpty:         el('intent-empty'),
        intentResults:       el('intent-results'),
        intentPrimary:       el('intent-primary'),
        intentConfidence:    el('intent-confidence'),
        intentTechnologies:  el('intent-technologies'),
        intentOperations:    el('intent-operations'),
        intentKeywords:      el('intent-keywords'),
        intentEntities:      el('intent-entities'),
        intentMatchedRules:  el('intent-matched-rules'),
        intentWarningsSec:   el('intent-warnings-section'),
        intentWarningsList:  el('intent-warnings-list'),
        intentTimestamp:     el('intent-timestamp'),
        // Entity Analysis (RC3.4.2.3)
        entityEmpty:         el('entity-empty'),
        entityResults:       el('entity-results'),
        entityExactCount:    el('entity-exact-count'),
        entityFuzzyCount:    el('entity-fuzzy-count'),
        entityNotFoundCount: el('entity-notfound-count'),
        entityTime:          el('entity-time'),
        entityFallbackCard:  el('entity-fallback-card'),
        entityFallbackMsg:   el('entity-fallback-msg'),
        entityList:          el('entity-list'),
        entityTimestamp:     el('entity-timestamp'),
        // Explainability
        explEmpty:           el('expl-empty'),
        explResults:         el('expl-results'),
        explTopFile:         el('expl-top-file'),
        explConfidence:      el('expl-confidence'),
        explFiles:           el('expl-files'),
        explReasons:         el('expl-reasons'),
        explTime:            el('expl-time'),
        explTopReasons:      el('expl-top-reasons'),
        explSummary:         el('expl-summary'),
        explTimestamp:       el('expl-timestamp'),
        // Smart Context Generation
        scEmpty:             el('sc-empty'),
        scResults:           el('sc-results'),
        scFiles:             el('sc-files'),
        scMethods:           el('sc-methods'),
        scDeps:              el('sc-deps'),
        scConfig:            el('sc-config'),
        scTokensBefore:      el('sc-tokens-before'),
        scTokensAfter:       el('sc-tokens-after'),
        scReduction:         el('sc-reduction'),
        scGenTime:           el('sc-gen-time'),
        scQualityScore:      el('sc-quality-score'),
        scQualityBar:        el('sc-quality-bar'),
        scRecommendations:   el('sc-recommendations'),
        scTimestamp:         el('sc-timestamp'),
    };

    // ── State ─────────────────────────────────────────────────────────────────
    function emptyStats() {
        return {
            totalOriginalTokens:    0,
            totalOptimizedTokens:   0,
            totalSavedTokens:       0,
            averageReductionPct:    0,
            totalOptimizations:     0,
            averageQualityBefore:   0,
            averageQualityAfter:    0,
            totalSensitiveFindings: 0,
        };
    }

    var state = vscode.getState() || { stats: emptyStats(), history: [], workspaceAnalysis: null, contextBuild: null, semanticIndex: null, dependencyGraph: null, semanticDiscovery: null, featureUnderstanding: null, intentAnalysis: null, entityAnalysis: null, explainability: null, smartContext: null, preparedPromptClipboard: null };

    // Paint instantly from persisted state (before 'init' arrives)
    applyStats(state.stats);
    applyHistory(state.history);
    applyWorkspace(state.workspaceAnalysis);
    applyContext(state.contextBuild);
    applyLastOptimization(state.history);
    applySemanticIndex(state.semanticIndex);
    applyDependencyGraph(state.dependencyGraph);
    if (state.intentAnalysis)  { applyIntentAnalysis(state.intentAnalysis); }
    if (state.semanticDiscovery) { applySemanticDiscovery(state.semanticDiscovery); }
    if (state.featureUnderstanding) { applyFeatureUnderstanding(state.featureUnderstanding); }
    if (state.entityAnalysis)   { applyEntityAnalysis(state.entityAnalysis); }
    if (state.explainability)  { applyExplainability(state.explainability); }
    if (state.smartContext)    { applySmartContext(state.smartContext); }
    applyPreparedPromptClipboard(state.preparedPromptClipboard || null);
    if (state.pipelineValidation) { applyPipelineValidation(state.pipelineValidation); }
    if (state.copilotPrompt)      { applyCopilotPrompt(state.copilotPrompt); }

    // Signal readiness — extension replies with { type: 'init' }
    vscode.postMessage({ type: 'ready' });

    // ── Messages from extension ───────────────────────────────────────────────
    window.addEventListener('message', function (event) {
        var msg = event.data;

        if (msg.type === 'init') {
            state = { stats: msg.state.stats, history: msg.state.history, workspaceAnalysis: msg.state.workspaceAnalysis, contextBuild: msg.state.contextBuild, semanticIndex: msg.state.semanticIndex, dependencyGraph: msg.state.dependencyGraph, contextPackage: msg.state.contextPackage || null, candidatePipeline: msg.state.candidatePipeline || null, aiPipeline: msg.state.aiPipeline || null, semanticDiscovery: msg.state.semanticDiscovery || null, featureUnderstanding: msg.state.featureUnderstanding || null, intentAnalysis: msg.state.intentAnalysis || null, entityAnalysis: msg.state.entityAnalysis || null, explainability: msg.state.explainability || null, smartContext: msg.state.smartContext || null, preparedPromptClipboard: msg.state.preparedPromptClipboard || null, pipelineValidation: msg.state.pipelineValidation || null, copilotPrompt: msg.state.copilotPrompt || null };
            applyStats(state.stats);
            applyHistory(state.history);
            applyWorkspace(state.workspaceAnalysis);
            applyContext(state.contextBuild);
            applySemanticIndex(state.semanticIndex);
            applyDependencyGraph(state.dependencyGraph);
            applyContextPackage(state.contextPackage);
            applyCandidatePipeline(state.candidatePipeline);
            applyAIPipeline(state.aiPipeline);
            applySemanticDiscovery(state.semanticDiscovery);
            applyFeatureUnderstanding(state.featureUnderstanding);
            applyIntentAnalysis(state.intentAnalysis);
            applyEntityAnalysis(state.entityAnalysis);
            applyExplainability(state.explainability);
            applySmartContext(state.smartContext);
            applyPreparedPromptClipboard(state.preparedPromptClipboard);
            applyPipelineValidation(state.pipelineValidation);
            applyCopilotPrompt(state.copilotPrompt);
            // Onboarding banner
            if (dom.onboardingBanner) {
                dom.onboardingBanner.style.display = msg.state.showOnboardingBanner ? 'flex' : 'none';
            }

        } else if (msg.type === 'entryAdded') {
            state.stats   = msg.stats;
            state.history = [msg.entry].concat(state.history);
            applyStats(state.stats);
            prependRow(msg.entry);
            applyLastOptimization(state.history);

        } else if (msg.type === 'historyCleared') {
            state = {
                stats: emptyStats(),
                history: [],
                workspaceAnalysis: state.workspaceAnalysis,
                contextBuild: state.contextBuild,
                semanticIndex: state.semanticIndex,
                dependencyGraph: state.dependencyGraph,
                semanticDiscovery: state.semanticDiscovery,
                featureUnderstanding: state.featureUnderstanding,
            };
            applyStats(state.stats);
            applyHistory(state.history);

        } else if (msg.type === 'workspaceUpdated') {
            state.workspaceAnalysis = msg.result;
            applyWorkspace(state.workspaceAnalysis);

        } else if (msg.type === 'contextBuilding') {
            dom.ctxBuilding.style.display = 'flex';
            dom.ctxEmpty.style.display    = 'none';
            dom.ctxResults.style.display  = 'none';

        } else if (msg.type === 'contextBuildCompleted') {
            state.contextBuild = msg.result;
            applyContext(state.contextBuild);

        } else if (msg.type === 'semanticIndexing') {
            if (dom.idxEmpty)     { dom.idxEmpty.style.display     = 'none'; }
            if (dom.idxIndexing)  { dom.idxIndexing.style.display  = 'flex'; }
            if (dom.idxResults)   { dom.idxResults.style.display   = 'none'; }

        } else if (msg.type === 'semanticIndexUpdated') {
            state.semanticIndex = msg.summary;
            applySemanticIndex(state.semanticIndex);

        } else if (msg.type === 'dependencyGraphBuilding') {
            if (dom.depEmpty)    { dom.depEmpty.style.display    = 'none'; }
            if (dom.depBuilding) { dom.depBuilding.style.display = 'flex'; }
            if (dom.depResults)  { dom.depResults.style.display  = 'none'; }

        } else if (msg.type === 'dependencyGraphUpdated') {
            state.dependencyGraph = msg.summary;
            applyDependencyGraph(state.dependencyGraph);

        } else if (msg.type === 'contextPackageAssembling') {
            if (dom.ctxPkgBuilding) { dom.ctxPkgBuilding.style.display = 'flex'; }
            if (dom.ctxPkgEmpty)   { dom.ctxPkgEmpty.style.display    = 'none'; }
            if (dom.ctxPkgResults) { dom.ctxPkgResults.style.display  = 'none'; }

        } else if (msg.type === 'contextPackageAssembled') {
            state.contextPackage = msg.summary;
            applyContextPackage(state.contextPackage);

        } else if (msg.type === 'candidatePipelineRunning') {
            if (dom.pipeRunning) { dom.pipeRunning.style.display = 'flex'; }
            if (dom.pipeEmpty)   { dom.pipeEmpty.style.display   = 'none'; }
            if (dom.pipeResults) { dom.pipeResults.style.display  = 'none'; }

        } else if (msg.type === 'candidatePipelineCompleted') {
            state.candidatePipeline = msg.summary;
            applyCandidatePipeline(state.candidatePipeline);

        } else if (msg.type === 'aiPipelineRunning') {
            if (dom.aiPipeRunning) { dom.aiPipeRunning.style.display = 'flex'; }
            if (dom.aiPipeEmpty)   { dom.aiPipeEmpty.style.display   = 'none'; }
            if (dom.aiPipeResults) { dom.aiPipeResults.style.display = 'none'; }

        } else if (msg.type === 'aiPipelineCompleted') {
            state.aiPipeline = msg.summary;
            applyAIPipeline(state.aiPipeline);

        } else if (msg.type === 'semanticDiscoveryCompleted') {
            state.semanticDiscovery = msg.summary;
            applySemanticDiscovery(state.semanticDiscovery);

        } else if (msg.type === 'featureUnderstandingCompleted') {
            state.featureUnderstanding = msg.summary;
            applyFeatureUnderstanding(state.featureUnderstanding);

        } else if (msg.type === 'intentAnalysisCompleted') {
            state.intentAnalysis = msg.summary;
            applyIntentAnalysis(state.intentAnalysis);

        } else if (msg.type === 'entityAnalysisCompleted') {
            state.entityAnalysis = msg.summary;
            applyEntityAnalysis(state.entityAnalysis);

        } else if (msg.type === 'explainabilityCompleted') {
            state.explainability = msg.summary;
            applyExplainability(state.explainability);

        } else if (msg.type === 'smartContextCompleted') {
            state.smartContext = msg.summary;
            applySmartContext(state.smartContext);

        } else if (msg.type === 'preparedPromptClipboardUpdated') {
            state.preparedPromptClipboard = msg.summary;
            applyPreparedPromptClipboard(state.preparedPromptClipboard);

        } else if (msg.type === 'pipelineValidationCompleted') {
            state.pipelineValidation = msg.summary;
            applyPipelineValidation(state.pipelineValidation);

        } else if (msg.type === 'copilotPromptGenerated') {
            state.copilotPrompt = msg.summary;
            applyCopilotPrompt(state.copilotPrompt);

        } else if (msg.type === 'copilotWorkflowUpdated') {
            if (state.copilotPrompt) {
                state.copilotPrompt.copied = msg.workflow.copied;
                state.copilotPrompt.exportFormat = msg.workflow.exportFormat;
                applyCopilotPrompt(state.copilotPrompt);
            }
        }

        vscode.setState(state);
    });

    // ── Button handlers ───────────────────────────────────────────────────────
    if (dom.btnDismissBanner) {
        dom.btnDismissBanner.addEventListener('click', function () {
            if (dom.onboardingBanner) { dom.onboardingBanner.style.display = 'none'; }
            vscode.postMessage({ type: 'dismissOnboardingBanner' });
        });
    }

    if (dom.btnBuildIndex) {
        dom.btnBuildIndex.addEventListener('click', function () {
            vscode.postMessage({ type: 'buildSemanticIndex' });
        });
    }

    if (dom.btnBuildDepGraph) {
        dom.btnBuildDepGraph.addEventListener('click', function () {
            vscode.postMessage({ type: 'buildDependencyGraph' });
        });
    }

    if (dom.btnAssembleCtx) {
        dom.btnAssembleCtx.addEventListener('click', function () {
            var prompt = dom.ctxPkgPrompt ? dom.ctxPkgPrompt.value.trim() : '';
            if (!prompt) { if (dom.ctxPkgPrompt) { dom.ctxPkgPrompt.focus(); } return; }
            var budgetTokens = dom.ctxPkgBudget ? parseInt(dom.ctxPkgBudget.value, 10) : 16000;
            if (isNaN(budgetTokens) || budgetTokens <= 0) { budgetTokens = 16000; }
            vscode.postMessage({ type: 'assembleContext', prompt: prompt, budgetTokens: budgetTokens });
        });
    }

    if (dom.ctxPkgPrompt) {
        dom.ctxPkgPrompt.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { if (dom.btnAssembleCtx) { dom.btnAssembleCtx.click(); } }
        });
    }

    if (dom.btnRunPipeline) {
        dom.btnRunPipeline.addEventListener('click', function () {
            var prompt = dom.pipePrompt ? dom.pipePrompt.value.trim() : '';
            if (!prompt) { if (dom.pipePrompt) { dom.pipePrompt.focus(); } return; }
            vscode.postMessage({ type: 'runCandidatePipeline', prompt: prompt });
        });
    }

    if (dom.pipePrompt) {
        dom.pipePrompt.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { if (dom.btnRunPipeline) { dom.btnRunPipeline.click(); } }
        });
    }

    if (dom.btnRunAIPipeline) {
        dom.btnRunAIPipeline.addEventListener('click', function () {
            var prompt = dom.aiPipePrompt ? dom.aiPipePrompt.value.trim() : '';
            if (!prompt) { if (dom.aiPipePrompt) { dom.aiPipePrompt.focus(); } return; }
            var budgetTokens = dom.aiPipeBudget ? parseInt(dom.aiPipeBudget.value, 10) : 16000;
            if (isNaN(budgetTokens) || budgetTokens <= 0) { budgetTokens = 16000; }
            vscode.postMessage({ type: 'runAIPipeline', prompt: prompt, budgetTokens: budgetTokens });
        });
    }

    if (dom.aiPipePrompt) {
        dom.aiPipePrompt.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { if (dom.btnRunAIPipeline) { dom.btnRunAIPipeline.click(); } }
        });
    }

    dom.btnClear.addEventListener('click', function () {
        vscode.postMessage({ type: 'clearHistory' });
    });

    dom.btnOptimize.addEventListener('click', function () {
        vscode.postMessage({ type: 'openOptimize' });
    });

    // History search filter
    if (dom.historySearch) {
        dom.historySearch.addEventListener('input', function () {
            applySearchFilter(dom.historySearch.value);
        });
        // Keyboard: Escape clears search
        dom.historySearch.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { dom.historySearch.value = ''; applySearchFilter(''); }
        });
    }

    // Last Optimization copy buttons
    if (dom.btnCopyOrigLast) {
        dom.btnCopyOrigLast.addEventListener('click', function () {
            if (state.history.length > 0) {
                vscode.postMessage({ type: 'copyOriginalEntry', id: state.history[0].id });
            }
        });
    }
    if (dom.btnCopyOptLast) {
        dom.btnCopyOptLast.addEventListener('click', function () {
            if (state.history.length > 0) {
                vscode.postMessage({ type: 'copyEntry', id: state.history[0].id });
            }
        });
    }

    dom.btnAnalyze.addEventListener('click', function () {
        vscode.postMessage({ type: 'analyzeWorkspace' });
    });

    dom.btnBuildCtx.addEventListener('click', function () {
        var prompt = dom.ctxPrompt.value.trim();
        if (!prompt) { dom.ctxPrompt.focus(); return; }
        vscode.postMessage({ type: 'buildContext', prompt: prompt });
    });

    dom.ctxPrompt.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { dom.btnBuildCtx.click(); }
    });

    // ── Last Optimization render ───────────────────────────────────────────
    function applyLastOptimization(entries) {
        if (!dom.lastOptSection) { return; }
        if (!entries || entries.length === 0) {
            dom.lastOptSection.style.display = 'none';
            return;
        }
        var e = entries[0];
        dom.lastOptSection.style.display = '';
        if (dom.lastOptOriginal)  { dom.lastOptOriginal.textContent  = e.originalPrompt; }
        if (dom.lastOptOptimized) { dom.lastOptOptimized.textContent = e.optimizedPrompt; }
        if (dom.lastOptTimestamp) { dom.lastOptTimestamp.textContent = formatTime(e.timestamp); }
        if (dom.lastOptBadgeRed)  { dom.lastOptBadgeRed.textContent  = '\u2193' + e.reductionPct + '% tokens'; }
        if (dom.lastOptBadgeQual && e.qualityBefore !== undefined && e.qualityAfter !== undefined) {
            var delta = e.qualityAfter - e.qualityBefore;
            dom.lastOptBadgeQual.textContent = 'Q ' + (delta >= 0 ? '+' : '') + delta;
            dom.lastOptBadgeQual.style.display = '';
        } else if (dom.lastOptBadgeQual) {
            dom.lastOptBadgeQual.style.display = 'none';
        }
        if (dom.lastOptRules) {
            dom.lastOptRules.innerHTML = '';
            var rules = e.appliedRules || [];
            for (var i = 0; i < rules.length; i++) {
                var pill = document.createElement('span');
                pill.className   = 'last-opt-rule-pill';
                pill.textContent = rules[i];
                dom.lastOptRules.appendChild(pill);
            }
        }
    }

    // ── History search filter ─────────────────────────────────────────────
    function applySearchFilter(term) {
        var lower = (term || '').toLowerCase().trim();
        var rows  = dom.historyBody.querySelectorAll('tr');
        var visibleCount = 0;
        for (var i = 0; i < rows.length; i++) {
            var original = (rows[i].dataset.original || '').toLowerCase();
            var show = !lower || original.indexOf(lower) !== -1;
            rows[i].style.display = show ? '' : 'none';
            if (show) { visibleCount++; }
        }
        dom.emptyState.style.display = (visibleCount === 0 && state.history.length > 0) ? 'flex' : 'none';
    }

    // ── Optimization history render ───────────────────────────────────────────
    function applyStats(stats) {
        dom.statOriginal.textContent  = fmt(stats.totalOriginalTokens);
        dom.statOptimized.textContent = fmt(stats.totalOptimizedTokens);
        dom.statSaved.textContent     = fmt(stats.totalSavedTokens);
        dom.statPct.textContent       = stats.averageReductionPct + '%';
        if (dom.statQuality)   { dom.statQuality.textContent   = (stats.averageQualityAfter || 0) + '%'; }
        if (dom.statSensitive) { dom.statSensitive.textContent = fmt(stats.totalSensitiveFindings || 0); }
    }

    function applyHistory(entries) {
        dom.historyBody.innerHTML = '';
        dom.emptyState.style.display = entries.length === 0 ? 'flex' : 'none';
        for (var i = 0; i < entries.length; i++) {
            dom.historyBody.appendChild(buildRow(entries[i]));
        }
        applyLastOptimization(entries);
        renderTopSuggestions(entries);
    }

    function prependRow(entry) {
        dom.emptyState.style.display = 'none';
        var tr = buildRow(entry);
        tr.classList.add('row-enter');
        tr.addEventListener('animationend', function () {
            tr.classList.remove('row-enter');
        }, { once: true });
        dom.historyBody.insertBefore(tr, dom.historyBody.firstChild);
        renderTopSuggestions(state.history);
    }

    function buildRow(entry) {
        var tr = document.createElement('tr');
        tr.dataset.id       = entry.id;
        tr.dataset.original = entry.originalPrompt || '';

        var columns = [
            { label: 'Time',         cls: 'col-time',      text: formatTime(entry.timestamp) },
            { label: 'Original',     cls: 'col-prompt',    text: truncate(entry.originalPrompt, 60), title: entry.originalPrompt },
            { label: 'Orig. Tokens', cls: 'col-num',       text: fmt(entry.originalTokens) },
            { label: 'Opt. Tokens',  cls: 'col-num',       text: fmt(entry.optimizedTokens) },
            { label: 'Saved',        cls: 'col-num saved', text: fmt(entry.savedTokens) },
            { label: 'Reduction',    cls: 'col-num pct',   text: entry.reductionPct + '%' },
        ];

        for (var i = 0; i < columns.length; i++) {
            var col = columns[i];
            var td  = document.createElement('td');
            td.className = col.cls;
            td.setAttribute('data-label', col.label);
            td.textContent = col.text;
            if (col.title) { td.title = col.title; }
            tr.appendChild(td);
        }

        // Quality Before column
        var tdQB = document.createElement('td');
        tdQB.className = 'col-num ' + qualityClass(entry.qualityBefore);
        tdQB.setAttribute('data-label', 'Qual.Before');
        tdQB.textContent = entry.qualityBefore !== undefined && entry.qualityBefore !== null ? entry.qualityBefore + '%' : '-';
        tr.appendChild(tdQB);

        // Quality After column
        var tdQA = document.createElement('td');
        tdQA.className = 'col-num ' + qualityClass(entry.qualityAfter);
        tdQA.setAttribute('data-label', 'Qual.After');
        tdQA.textContent = entry.qualityAfter !== undefined && entry.qualityAfter !== null ? entry.qualityAfter + '%' : '-';
        tr.appendChild(tdQA);

        // Sensitive Findings column
        var tdS = document.createElement('td');
        var sensCount = entry.sensitiveFindings !== undefined && entry.sensitiveFindings !== null ? entry.sensitiveFindings : null;
        tdS.className = 'col-num' + (sensCount !== null && sensCount > 0 ? ' sensitive-warn' : '');
        tdS.setAttribute('data-label', 'Sensitive');
        tdS.textContent = sensCount !== null ? String(sensCount) : '-';
        tr.appendChild(tdS);

        // Actions cell built with DOM API — no innerHTML for user-controlled data
        var tdAction = document.createElement('td');
        tdAction.className = 'col-actions';
        tdAction.setAttribute('data-label', '');

        var btn = document.createElement('button');
        btn.className   = 'btn-icon btn-copy';
        btn.textContent = 'Copy';
        btn.title       = 'Copy optimized prompt to clipboard';

        (function (id) {
            btn.addEventListener('click', function () {
                vscode.postMessage({ type: 'copyEntry', id: id });
            });
        }(entry.id));

        tdAction.appendChild(btn);

        // Copy Original button
        var btnOrig = document.createElement('button');
        btnOrig.className   = 'btn-icon';
        btnOrig.textContent = 'Copy Orig';
        btnOrig.title       = 'Copy original prompt to clipboard';
        btnOrig.setAttribute('aria-label', 'Copy original prompt to clipboard');

        (function (id) {
            btnOrig.addEventListener('click', function () {
                vscode.postMessage({ type: 'copyOriginalEntry', id: id });
            });
        }(entry.id));

        tdAction.appendChild(btnOrig);
        tr.appendChild(tdAction);
        return tr;
    }

    // ── Workspace render ──────────────────────────────────────────────────────
    function applyWorkspace(analysis) {
        if (!analysis) {
            dom.wsEmpty.style.display   = 'flex';
            dom.wsResults.style.display = 'none';
            return;
        }

        dom.wsEmpty.style.display   = 'none';
        dom.wsResults.style.display = '';

        dom.wsFiles.textContent   = fmt(analysis.totalFiles);
        dom.wsFolders.textContent = fmt(analysis.totalFolders);
        dom.wsTokens.textContent  = fmt(analysis.totalTokens);
        dom.wsLines.textContent   = fmt(analysis.totalLines);

        if (dom.wsTimestamp) {
            dom.wsTimestamp.textContent = 'Scanned ' + formatTime(analysis.analysisTimestamp);
        }

        renderLanguages(analysis.filesByLanguage);
        renderLargestFiles(analysis.largestFiles);
    }

    function renderLanguages(filesByLanguage) {
        dom.wsLanguages.innerHTML = '';
        if (!filesByLanguage) { return; }

        var entries = [];
        var keys = Object.keys(filesByLanguage);
        for (var i = 0; i < keys.length; i++) {
            entries.push([keys[i], filesByLanguage[keys[i]]]);
        }
        entries.sort(function (a, b) { return b[1] - a[1]; });
        entries = entries.slice(0, 8);

        var maxCount = entries.length > 0 ? entries[0][1] : 1;

        for (var j = 0; j < entries.length; j++) {
            var lang  = entries[j][0];
            var count = entries[j][1];
            var pct   = Math.round((count / maxCount) * 100);

            var row   = document.createElement('div');
            row.className = 'lang-row';

            var nameEl = document.createElement('span');
            nameEl.className   = 'lang-name';
            nameEl.textContent = lang;
            nameEl.title       = lang;

            var track = document.createElement('div');
            track.className = 'lang-bar-track';

            var bar = document.createElement('div');
            bar.className   = 'lang-bar';
            bar.style.width = pct + '%';
            track.appendChild(bar);

            var countEl = document.createElement('span');
            countEl.className   = 'lang-count';
            countEl.textContent = String(count);

            row.appendChild(nameEl);
            row.appendChild(track);
            row.appendChild(countEl);
            dom.wsLanguages.appendChild(row);
        }
    }

    function renderLargestFiles(files) {
        dom.wsLargestFiles.innerHTML = '';
        if (!files || files.length === 0) {
            dom.wsLargestFiles.textContent = 'No files found.';
            return;
        }

        var limit = Math.min(files.length, 8);
        for (var i = 0; i < limit; i++) {
            var file = files[i];
            var row  = document.createElement('div');
            row.className = 'file-row';

            var pathEl       = document.createElement('span');
            pathEl.className   = 'file-path';
            pathEl.textContent = file.relativePath;
            pathEl.title       = file.relativePath;

            var sizeEl       = document.createElement('span');
            sizeEl.className   = 'file-size';
            sizeEl.textContent = formatSize(file.sizeInBytes);

            row.appendChild(pathEl);
            row.appendChild(sizeEl);
            dom.wsLargestFiles.appendChild(row);
        }
    }

    // ── Context Builder render ────────────────────────────────────────────────
    function applyContext(build) {
        dom.ctxBuilding.style.display = 'none';
        if (!build) {
            dom.ctxEmpty.style.display   = 'block';
            dom.ctxResults.style.display = 'none';
            return;
        }

        dom.ctxEmpty.style.display   = 'none';
        dom.ctxResults.style.display = '';

        dom.ctxPromptLabel.textContent = '\u201c' + build.prompt + '\u201d';
        dom.ctxFileCount.textContent   = build.selectedFiles.length + ' file(s)';
        dom.ctxTokenTotal.textContent  = '~' + fmt(build.totalTokens) + ' tokens';
        if (dom.ctxTimestamp) {
            dom.ctxTimestamp.textContent = 'Built ' + formatTime(build.buildTimestamp);
        }

        renderContextFiles(build.selectedFiles);

        // Pre-fill the input with the last prompt for easy re-runs
        if (dom.ctxPrompt && !dom.ctxPrompt.value) {
            dom.ctxPrompt.value = build.prompt;
        }
    }

    function renderContextFiles(files) {
        dom.ctxFileList.innerHTML = '';
        if (!files || files.length === 0) {
            var empty = document.createElement('div');
            empty.className   = 'ctx-empty-state';
            empty.textContent = 'No relevant files found for this prompt.';
            dom.ctxFileList.appendChild(empty);
            return;
        }

        for (var i = 0; i < files.length; i++) {
            dom.ctxFileList.appendChild(buildFileCard(files[i]));
        }
    }

    function buildFileCard(file) {
        var card   = document.createElement('div');
        card.className = 'ctx-file-card';

        // ── Header row ────────────────────────────────────────────────────────
        var header = document.createElement('div');
        header.className = 'ctx-file-header';

        // Score bar + number
        var scoreWrap  = document.createElement('div');
        scoreWrap.className = 'ctx-score-wrap';

        var track = document.createElement('div');
        track.className = 'ctx-score-track';

        var fill  = document.createElement('div');
        var score = file.relevanceScore || 0;
        fill.className   = 'ctx-score-fill ' + scoreClass(score);
        fill.style.width = score + '%';
        track.appendChild(fill);

        var num  = document.createElement('span');
        num.className   = 'ctx-score-num';
        num.textContent = score;

        scoreWrap.appendChild(track);
        scoreWrap.appendChild(num);

        // File path
        var pathEl = document.createElement('span');
        pathEl.className   = 'ctx-file-path';
        pathEl.textContent = file.relativePath;
        pathEl.title       = file.relativePath;

        // Language badge
        var langEl = document.createElement('span');
        langEl.className   = 'ctx-lang-badge';
        langEl.textContent = file.language;

        // Token count
        var tokEl = document.createElement('span');
        tokEl.className   = 'ctx-token-count';
        tokEl.textContent = '~' + fmt(file.tokenCount) + ' tok';

        // Inclusion badge
        var inclEl = document.createElement('span');
        inclEl.className   = 'ctx-inclusion ctx-inclusion--' + (file.includedVia || 'direct');
        inclEl.textContent = file.includedVia || 'direct';

        header.appendChild(scoreWrap);
        header.appendChild(pathEl);
        header.appendChild(langEl);
        header.appendChild(tokEl);
        header.appendChild(inclEl);
        card.appendChild(header);

        // ── Score reasons ─────────────────────────────────────────────────────
        if (file.scoreReasons && file.scoreReasons.length > 0) {
            var reasons = document.createElement('div');
            reasons.className = 'ctx-reasons';
            for (var j = 0; j < file.scoreReasons.length; j++) {
                var pill = document.createElement('span');
                pill.className   = 'ctx-reason-pill';
                pill.textContent = file.scoreReasons[j];
                reasons.appendChild(pill);
            }
            card.appendChild(reasons);
        }

        return card;
    }

    function scoreClass(score) {
        if (score >= 60) { return 'ctx-score-fill--high'; }
        if (score >= 30) { return 'ctx-score-fill--medium'; }
        return 'ctx-score-fill--low';
    }

    // ── Utilities ─────────────────────────────────────────────────────────────
    function fmt(n)         { return Number(n).toLocaleString(); }
    function fmtTokens(n)   { return Number(n).toLocaleString(); }
    function truncate(s, n) { return s.length > n ? s.slice(0, n) + '\u2026' : s; }

    function qualityClass(score) {
        if (score === undefined || score === null) { return ''; }
        if (score >= 80) { return 'qual-high'; }
        if (score >= 60) { return 'qual-mid'; }
        return 'qual-low';
    }

    function renderTopSuggestions(history) {
        if (!dom.suggestionsBody) { return; }
        var counts = {};
        for (var i = 0; i < history.length; i++) {
            var sug = history[i].qualitySuggestions;
            if (sug && sug.length > 0) {
                for (var j = 0; j < sug.length; j++) {
                    counts[sug[j]] = (counts[sug[j]] || 0) + 1;
                }
            }
        }
        var entries = Object.keys(counts).map(function (k) { return { title: k, count: counts[k] }; });
        entries.sort(function (a, b) { return b.count - a.count; });
        entries = entries.slice(0, 5);

        dom.suggestionsBody.innerHTML = '';
        if (entries.length === 0) {
            var p = document.createElement('p');
            p.className   = 'empty-state-inline';
            p.textContent = 'No quality suggestions yet. Run Optimize Prompt to see suggestions here.';
            dom.suggestionsBody.appendChild(p);
            return;
        }
        for (var k = 0; k < entries.length; k++) {
            var row   = document.createElement('div');
            row.className = 'suggestion-row';
            var title = document.createElement('span');
            title.className   = 'suggestion-title';
            title.textContent = entries[k].title;
            var badge = document.createElement('span');
            badge.className   = 'suggestion-count';
            badge.textContent = entries[k].count + 'x';
            row.appendChild(title);
            row.appendChild(badge);
            dom.suggestionsBody.appendChild(row);
        }
    }

    function formatTime(iso) {
        return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function formatTimeWithSeconds(iso) {
        return new Date(iso).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        });
    }

    function formatSize(bytes) {
        if (bytes < 1024)    { return bytes + ' B'; }
        if (bytes < 1048576) { return (bytes / 1024).toFixed(1) + ' KB'; }
        return (bytes / 1048576).toFixed(1) + ' MB';
    }

    // ── Workspace Intelligence (semantic index) ───────────────────────────────
    function applySemanticIndex(summary) {
        if (!dom.idxEmpty) { return; }   // section not in DOM yet

        if (!summary) {
            dom.idxEmpty.style.display    = '';
            dom.idxIndexing.style.display = 'none';
            dom.idxResults.style.display  = 'none';
            return;
        }

        dom.idxEmpty.style.display    = 'none';
        dom.idxIndexing.style.display = 'none';
        dom.idxResults.style.display  = '';

        // Stat cards
        dom.idxFiles.textContent      = fmt(summary.totalFiles);
        dom.idxClasses.textContent    = fmt(summary.totalClasses);
        dom.idxInterfaces.textContent = fmt(summary.totalInterfaces);
        dom.idxFunctions.textContent  = fmt(summary.totalFunctions);
        dom.idxMethods.textContent    = fmt(summary.totalMethods);
        dom.idxTokens.textContent     = fmt(summary.estimatedTotalTokens);

        // Timestamp
        if (dom.idxTimestamp && summary.builtAt) {
            dom.idxTimestamp.textContent = 'Built ' + formatTime(summary.builtAt) + ' (' + summary.elapsedMs + 'ms)';
        }

        // Language bars
        if (dom.idxLanguages) {
            dom.idxLanguages.innerHTML = '';
            var langs = summary.byLanguage || [];
            var maxFiles = langs.length > 0 ? langs[0].fileCount : 1;
            for (var i = 0; i < langs.length; i++) {
                var l = langs[i];
                var row = document.createElement('div');
                row.className = 'lang-row';
                var name = document.createElement('span');
                name.className   = 'lang-name';
                name.textContent = l.language;
                var track = document.createElement('div');
                track.className = 'lang-bar-track';
                var bar = document.createElement('div');
                bar.className   = 'lang-bar';
                bar.style.width = Math.round((l.fileCount / maxFiles) * 100) + '%';
                track.appendChild(bar);
                var count = document.createElement('span');
                count.className   = 'lang-count';
                count.textContent = l.fileCount;
                row.appendChild(name);
                row.appendChild(track);
                row.appendChild(count);
                dom.idxLanguages.appendChild(row);
            }
        }

        // Largest file
        if (dom.idxLargest) {
            dom.idxLargest.innerHTML = '';
            if (summary.largestFile) {
                var lf = summary.largestFile;
                var row2 = document.createElement('div');
                row2.className = 'file-row';
                var pathEl = document.createElement('span');
                pathEl.className   = 'file-path';
                pathEl.textContent = lf.relativePath;
                pathEl.title       = lf.relativePath;
                var meta = document.createElement('span');
                meta.className   = 'file-meta';
                meta.textContent = formatSize(lf.fileSizeBytes) + ' \u00b7 ' + fmt(lf.lineCount) + ' lines \u00b7 ~' + fmt(lf.estimatedTokenCount) + ' tokens';
                row2.appendChild(pathEl);
                row2.appendChild(meta);
                dom.idxLargest.appendChild(row2);
            } else {
                var empty2 = document.createElement('span');
                empty2.className   = 'file-meta';
                empty2.textContent = 'No files indexed.';
                dom.idxLargest.appendChild(empty2);
            }
        }
    }

    // ── Dependency Graph ──────────────────────────────────────────────────────
    function applyDependencyGraph(summary) {
        if (!dom.depEmpty) { return; }  // section not in DOM

        if (!summary) {
            dom.depEmpty.style.display    = '';
            dom.depBuilding.style.display = 'none';
            dom.depResults.style.display  = 'none';
            return;
        }

        dom.depEmpty.style.display    = 'none';
        dom.depBuilding.style.display = 'none';
        dom.depResults.style.display  = '';

        dom.depNodes.textContent  = fmt(summary.totalNodes);
        dom.depEdges.textContent  = fmt(summary.totalEdges);
        dom.depAvg.textContent    = summary.averageDependenciesPerNode;
        dom.depConfig.textContent = fmt(summary.totalConfigFiles);
        if (dom.depDepth)   { dom.depDepth.textContent   = fmt(summary.graphDepth   ?? 0); }
        if (dom.depCycles)  { dom.depCycles.textContent  = fmt(summary.cycleCount   ?? 0); }
        if (dom.depIsolated){ dom.depIsolated.textContent= fmt(summary.isolatedNodeCount ?? 0); }

        if (dom.depTimestamp && summary.builtAt) {
            dom.depTimestamp.textContent = 'Built ' + formatTime(summary.builtAt) + ' (' + summary.elapsedMs + 'ms)';
        }

        if (dom.depConnected) {
            dom.depConnected.innerHTML = '';
            if (summary.mostConnected) {
                var mc = summary.mostConnected;
                var row = document.createElement('div');
                row.className = 'dep-connected-row';
                var lbl = document.createElement('span');
                lbl.className   = 'dep-connected-label';
                lbl.textContent = mc.label;
                var meta = document.createElement('span');
                meta.className   = 'dep-connected-meta';
                meta.textContent = mc.type + (mc.relativePath ? ' \u00b7 ' + mc.relativePath : '');
                meta.title       = mc.relativePath;
                var badge = document.createElement('span');
                badge.className   = 'dep-connected-badge';
                badge.textContent = fmt(mc.totalEdges) + ' edges';
                row.appendChild(lbl);
                row.appendChild(meta);
                row.appendChild(badge);
                dom.depConnected.appendChild(row);
            } else {
                var noData = document.createElement('span');
                noData.className   = 'file-meta';
                noData.textContent = 'No nodes in graph.';
                dom.depConnected.appendChild(noData);
            }
        }
    }
    // ── Context Assembly render ───────────────────────────────────────────────
    function applyContextPackage(summary) {
        if (!dom.ctxPkgEmpty) { return; }  // section not in DOM

        if (!summary) {
            dom.ctxPkgEmpty.style.display    = '';
            if (dom.ctxPkgBuilding) { dom.ctxPkgBuilding.style.display = 'none'; }
            if (dom.ctxPkgResults)  { dom.ctxPkgResults.style.display  = 'none'; }
            return;
        }

        if (dom.ctxPkgBuilding) { dom.ctxPkgBuilding.style.display = 'none'; }
        dom.ctxPkgEmpty.style.display = 'none';
        if (dom.ctxPkgResults) { dom.ctxPkgResults.style.display = ''; }

        if (dom.ctxPkgFiles)      { dom.ctxPkgFiles.textContent      = fmt(summary.filesSelected); }
        if (dom.ctxPkgExcluded)   { dom.ctxPkgExcluded.textContent   = fmt(summary.filesExcluded); }
        if (dom.ctxPkgTokens)     { dom.ctxPkgTokens.textContent     = fmt(summary.estimatedTokens); }
        if (dom.ctxPkgBudgetPct)  { dom.ctxPkgBudgetPct.textContent  = summary.tokenBudgetUsedPct + '%'; }
        if (dom.ctxPkgQuality)    { dom.ctxPkgQuality.textContent    = summary.qualityScore != null ? summary.qualityScore + '%' : '—'; }

        if (dom.ctxPkgTimestamp && summary.assembledAt) {
            dom.ctxPkgTimestamp.textContent = 'Assembled ' + formatTime(summary.assembledAt) + ' (' + summary.elapsedMs + 'ms)';
        }

        if (dom.ctxPkgExcludedList && dom.ctxPkgExcludedItems) {
            var excl = summary.topExcluded || [];
            if (excl.length > 0) {
                dom.ctxPkgExcludedList.style.display = '';
                dom.ctxPkgExcludedItems.innerHTML = '';
                for (var xi = 0; xi < excl.length; xi++) {
                    var li = document.createElement('li');
                    var pathSpan = document.createElement('span');
                    pathSpan.textContent = excl[xi].relativePath;
                    var reasonSpan = document.createElement('span');
                    reasonSpan.className   = 'ctx-excluded-reason';
                    reasonSpan.textContent = excl[xi].reason;
                    li.appendChild(pathSpan);
                    li.appendChild(reasonSpan);
                    dom.ctxPkgExcludedItems.appendChild(li);
                }
            } else {
                dom.ctxPkgExcludedList.style.display = 'none';
            }
        }
    }
    // ── Candidate Pipeline render ─────────────────────────────────────────────
    function applyCandidatePipeline(summary) {
        if (!dom.pipeEmpty) { return; }  // section not in DOM

        if (!summary) {
            dom.pipeEmpty.style.display = '';
            if (dom.pipeRunning) { dom.pipeRunning.style.display = 'none'; }
            if (dom.pipeResults) { dom.pipeResults.style.display  = 'none'; }
            return;
        }

        if (dom.pipeRunning) { dom.pipeRunning.style.display = 'none'; }
        dom.pipeEmpty.style.display = 'none';
        if (dom.pipeResults) { dom.pipeResults.style.display = ''; }

        if (dom.pipeProviders)  { dom.pipeProviders.textContent  = fmt(summary.providersExecuted); }
        if (dom.pipeRetrieved)  { dom.pipeRetrieved.textContent  = fmt(summary.candidatesRetrieved); }
        if (dom.pipeMerged)     { dom.pipeMerged.textContent     = fmt(summary.mergedCandidates); }
        if (dom.pipeDuplicates) { dom.pipeDuplicates.textContent = fmt(summary.duplicatesRemoved); }
        if (dom.pipeConfidence) { dom.pipeConfidence.textContent = summary.averageRetrievalConfidence + '%'; }

        if (dom.pipeTimestamp && summary.ranAt) {
            dom.pipeTimestamp.textContent = 'Ran ' + formatTime(summary.ranAt) + ' (' + summary.totalTimeMs + 'ms)';
        }

        if (dom.pipeProviderBreakdown) {
            dom.pipeProviderBreakdown.innerHTML = '';
            var counts = summary.perProviderCounts || {};
            var names = Object.keys(counts);
            if (names.length === 0) {
                var empty = document.createElement('span');
                empty.className   = 'file-meta';
                empty.textContent = 'No providers executed.';
                dom.pipeProviderBreakdown.appendChild(empty);
            } else {
                for (var pi = 0; pi < names.length; pi++) {
                    var row = document.createElement('div');
                    row.className = 'pipe-provider-row';
                    var nameSpan = document.createElement('span');
                    nameSpan.className   = 'pipe-provider-name';
                    nameSpan.textContent = names[pi].replace('CandidateProvider', '');
                    var countSpan = document.createElement('span');
                    countSpan.className   = 'pipe-provider-count';
                    countSpan.textContent = fmt(counts[names[pi]]);
                    row.appendChild(nameSpan);
                    row.appendChild(countSpan);
                    dom.pipeProviderBreakdown.appendChild(row);
                }
            }
        }
    }
    // ── AI Pipeline render ────────────────────────────────────────────────────
    function applyAIPipeline(summary) {
        if (!dom.aiPipeEmpty) { return; }  // section not in DOM

        if (!summary) {
            dom.aiPipeEmpty.style.display = '';
            if (dom.aiPipeRunning) { dom.aiPipeRunning.style.display = 'none'; }
            if (dom.aiPipeResults) { dom.aiPipeResults.style.display = 'none'; }
            return;
        }

        if (dom.aiPipeRunning) { dom.aiPipeRunning.style.display = 'none'; }
        dom.aiPipeEmpty.style.display = 'none';
        if (dom.aiPipeResults) { dom.aiPipeResults.style.display = ''; }

        if (dom.aiPipeTime)       { dom.aiPipeTime.textContent       = summary.executionTimeMs + 'ms'; }
        if (dom.aiPipeCandidates) { dom.aiPipeCandidates.textContent = fmt(summary.candidateCount); }
        if (dom.aiPipeRanked)     { dom.aiPipeRanked.textContent     = fmt(summary.rankedCount); }
        if (dom.aiPipeFiles)      { dom.aiPipeFiles.textContent      = fmt(summary.contextFileCount); }
        if (dom.aiPipeTokens)     { dom.aiPipeTokens.textContent     = fmtTokens(summary.estimatedTokens); }
        if (dom.aiPipeDomain)     { dom.aiPipeDomain.textContent     = summary.detectedDomain || 'Unknown'; }
        if (dom.aiPipeDomainConfidence) {
            dom.aiPipeDomainConfidence.textContent = (summary.domainConfidence || 0) + '%';
        }
        if (dom.aiPipeTimestamp && summary.ranAt) {
            dom.aiPipeTimestamp.textContent = 'Ran ' + formatTime(summary.ranAt);
        }

        renderAIPipelineChips(dom.aiPipeTechnologies, summary.detectedTechnologies || [], 'No technologies detected');
        renderAIPipelineChips(dom.aiPipeFactors, summary.topRankingFactors || [], 'No ranking factors yet');
        renderAIPipelineReasons(summary.rankingReasons || []);
    }

    function renderAIPipelineChips(container, items, emptyText) {
        if (!container) { return; }
        container.innerHTML = '';
        if (!items || items.length === 0) {
            var none = document.createElement('span');
            none.className = 'file-meta';
            none.textContent = emptyText;
            container.appendChild(none);
            return;
        }

        for (var i = 0; i < items.length; i++) {
            var chip = document.createElement('span');
            chip.className = 'intent-chip';
            chip.textContent = String(items[i]);
            container.appendChild(chip);
        }
    }

    function renderAIPipelineReasons(items) {
        if (!dom.aiPipeReasons) { return; }
        dom.aiPipeReasons.innerHTML = '';

        if (!items || items.length === 0) {
            var empty = document.createElement('span');
            empty.className = 'file-meta';
            empty.textContent = 'No ranking reasons available yet.';
            dom.aiPipeReasons.appendChild(empty);
            return;
        }

        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            var row = document.createElement('div');
            row.className = 'entity-match-row';

            var path = document.createElement('span');
            path.className = 'entity-match-value';
            path.textContent = item.relativePath;

            var score = document.createElement('span');
            score.className = 'entity-strategy-badge';
            score.textContent = 'Score: ' + item.score;

            row.appendChild(path);
            row.appendChild(score);

            if (item.reasons && item.reasons.length > 0) {
                var reasons = document.createElement('div');
                reasons.className = 'entity-score-row';
                reasons.textContent = item.reasons.slice(0, 3).join('  |  ');
                row.appendChild(reasons);
            }

            dom.aiPipeReasons.appendChild(row);
        }
    }

    function applySemanticDiscovery(summary) {
        if (!dom.sdEmpty) { return; }

        if (!summary) {
            dom.sdEmpty.style.display = '';
            if (dom.sdResults) { dom.sdResults.style.display = 'none'; }
            return;
        }

        dom.sdEmpty.style.display = 'none';
        if (dom.sdResults) { dom.sdResults.style.display = ''; }

        if (dom.sdTime) { dom.sdTime.textContent = (summary.durationMs || 0) + 'ms'; }
        if (dom.sdCandidates) { dom.sdCandidates.textContent = fmt(summary.candidateCount || 0); }
        if (dom.sdExpanded) { dom.sdExpanded.textContent = fmt(summary.expandedKeywordCount || 0); }
        if (dom.sdVocab) { dom.sdVocab.textContent = fmt(summary.businessVocabularyMatches || 0); }
        if (dom.sdEntity) { dom.sdEntity.textContent = fmt(summary.businessEntityMatches || 0); }
        if (dom.sdFolder) { dom.sdFolder.textContent = fmt(summary.folderMatches || 0); }
        if (dom.sdDep) { dom.sdDep.textContent = fmt(summary.dependencyMatches || 0); }
        if (dom.sdCross) { dom.sdCross.textContent = fmt(summary.crossLayerMatches || 0); }
        if (dom.sdNamespace) { dom.sdNamespace.textContent = fmt(summary.namespaceMatches || 0); }
        if (dom.sdTechnology) { dom.sdTechnology.textContent = fmt(summary.technologyMatches || 0); }
        if (dom.sdDomain) { dom.sdDomain.textContent = fmt(summary.domainMatches || 0); }
        if (dom.sdTimestamp && summary.ranAt) {
            dom.sdTimestamp.textContent = 'Ran ' + formatTime(summary.ranAt);
        }

        renderAIPipelineChips(dom.sdSignals, summary.discoverySignals || [], 'No active semantic signals');
        renderRelationshipRows(dom.sdCrossLinks, summary.crossLayerRelationships || [], 'No cross-layer links detected');
    }

    function applyFeatureUnderstanding(summary) {
        if (!dom.fuEmpty) { return; }

        if (!summary) {
            dom.fuEmpty.style.display = '';
            if (dom.fuResults) { dom.fuResults.style.display = 'none'; }
            return;
        }

        dom.fuEmpty.style.display = 'none';
        if (dom.fuResults) { dom.fuResults.style.display = ''; }

        if (dom.fuFeature) { dom.fuFeature.textContent = summary.detectedFeature || 'General'; }
        if (dom.fuEntity) { dom.fuEntity.textContent = summary.detectedBusinessEntity || 'None'; }
        if (dom.fuTime) { dom.fuTime.textContent = (summary.discoveryTimeMs || 0) + 'ms'; }
        if (dom.fuCandidates) { dom.fuCandidates.textContent = fmt(summary.candidateCount || 0); }
        if (dom.fuTimestamp && summary.analysedAt) {
            dom.fuTimestamp.textContent = 'Analysed ' + formatTime(summary.analysedAt);
        }

        renderAIPipelineChips(dom.fuTechnologies, summary.detectedTechnologies || [], 'No technologies detected');
        renderAIPipelineChips(dom.fuOperations, summary.detectedOperations || [], 'No operations detected');
        renderAIPipelineChips(dom.fuVocabulary, summary.businessVocabularyMatches || [], 'No business vocabulary matches');
        renderAIPipelineChips(dom.fuSignals, summary.discoverySignals || [], 'No discovery signals yet');
        renderRelationshipRows(dom.fuCrossLinks, summary.crossLayerRelationships || [], 'No cross-layer links detected');
    }

    function renderRelationshipRows(container, rows, emptyText) {
        if (!container) { return; }
        container.innerHTML = '';
        if (!rows || rows.length === 0) {
            var empty = document.createElement('span');
            empty.className = 'file-meta';
            empty.textContent = emptyText;
            container.appendChild(empty);
            return;
        }

        for (var i = 0; i < rows.length && i < 12; i++) {
            var row = document.createElement('div');
            row.className = 'entity-score-row';
            row.textContent = rows[i];
            container.appendChild(row);
        }
    }

    function applyPreparedPromptClipboard(summary) {
        if (!dom.prepClipboardStatus || !dom.prepClipboardTime) { return; }

        if (!summary) {
            dom.prepClipboardStatus.textContent = 'Pending';
            dom.prepClipboardStatus.className   = 'ws-stat-value cp-status-pending';
            dom.prepClipboardTime.textContent   = '—';
            dom.prepClipboardTime.className     = 'ws-stat-value cp-status-pending';
            return;
        }

        var statusText = 'Pending';
        var statusClass = 'cp-status-pending';
        if (summary.status === 'CopiedAutomatically') {
            statusText = 'Copied Automatically';
            statusClass = 'cp-status-done';
        } else if (summary.status === 'Disabled') {
            statusText = 'Disabled';
            statusClass = 'cp-status-pending';
        } else if (summary.status === 'Failed') {
            statusText = 'Failed';
            statusClass = 'cp-status-failed';
        }

        dom.prepClipboardStatus.textContent = statusText;
        dom.prepClipboardStatus.className   = 'ws-stat-value ' + statusClass;
        dom.prepClipboardTime.textContent   = summary.recordedAt ? formatTimeWithSeconds(summary.recordedAt) : '—';
        dom.prepClipboardTime.className     = 'ws-stat-value ' + statusClass;
    }
    // ── Intent Analysis render ─────────────────────────────────────────────
    function applyIntentAnalysis(summary) {
        if (!dom.intentEmpty) { return; }  // section not in DOM

        if (!summary) {
            dom.intentEmpty.style.display = '';
            if (dom.intentResults) { dom.intentResults.style.display = 'none'; }
            return;
        }

        dom.intentEmpty.style.display = 'none';
        if (dom.intentResults) { dom.intentResults.style.display = ''; }

        if (dom.intentPrimary) {
            dom.intentPrimary.textContent = summary.primaryIntent || 'Unknown';
        }
        if (dom.intentConfidence) {
            dom.intentConfidence.textContent = summary.confidence + '%';
        }
        if (dom.intentTimestamp && summary.analysedAt) {
            dom.intentTimestamp.textContent = 'Analysed ' + formatTime(summary.analysedAt) + ' (' + summary.analysisMs + 'ms)';
        }

        function renderChips(container, items, extraClass) {
            if (!container) { return; }
            container.innerHTML = '';
            if (!items || items.length === 0) {
                var none = document.createElement('span');
                none.className = 'file-meta';
                none.textContent = 'None detected';
                container.appendChild(none);
                return;
            }
            for (var ci = 0; ci < items.length; ci++) {
                var chip = document.createElement('span');
                chip.className = 'intent-chip' + (extraClass ? ' ' + extraClass : '');
                chip.textContent = items[ci];
                container.appendChild(chip);
            }
        }

        renderChips(dom.intentTechnologies, summary.technologies || [], '');
        renderChips(dom.intentOperations,   summary.operations   || [], '');
        renderChips(dom.intentKeywords,     summary.keywords     || [], '');
        renderChips(dom.intentMatchedRules, summary.matchedRules || [], '');

        if (dom.intentEntities) {
            dom.intentEntities.innerHTML = '';
            var ents = summary.entities || [];
            if (ents.length === 0) {
                var noEnt = document.createElement('span');
                noEnt.className = 'file-meta';
                noEnt.textContent = 'No entities detected';
                dom.intentEntities.appendChild(noEnt);
            } else {
                for (var ei = 0; ei < ents.length; ei++) {
                    var row = document.createElement('div');
                    row.className = 'intent-entity-row';
                    var typeSpan = document.createElement('span');
                    typeSpan.className = 'intent-entity-type';
                    typeSpan.textContent = ents[ei].type;
                    var valSpan = document.createElement('span');
                    valSpan.textContent = ents[ei].value;
                    row.appendChild(typeSpan);
                    row.appendChild(valSpan);
                    dom.intentEntities.appendChild(row);
                }
            }
        }

        var allWarnings = (summary.warnings || []).concat([]);
        if (dom.intentWarningsSec && dom.intentWarningsList) {
            if (allWarnings.length > 0) {
                dom.intentWarningsSec.style.display = '';
                dom.intentWarningsList.innerHTML = '';
                for (var wi = 0; wi < allWarnings.length; wi++) {
                    var li = document.createElement('li');
                    li.textContent = allWarnings[wi];
                    dom.intentWarningsList.appendChild(li);
                }
            } else {
                dom.intentWarningsSec.style.display = 'none';
            }
        }
    }
    // ── Entity Analysis render (RC3.4.2.3) ───────────────────────────────
    function applyEntityAnalysis(summary) {
        if (!dom.entityEmpty) { return; }

        if (!summary) {
            dom.entityEmpty.style.display   = '';
            if (dom.entityResults) { dom.entityResults.style.display = 'none'; }
            return;
        }

        dom.entityEmpty.style.display = 'none';
        if (dom.entityResults) { dom.entityResults.style.display = ''; }

        if (dom.entityExactCount)    { dom.entityExactCount.textContent    = String(summary.exactMatchCount); }
        if (dom.entityFuzzyCount)    { dom.entityFuzzyCount.textContent    = String(summary.fuzzyMatchCount); }
        if (dom.entityNotFoundCount) { dom.entityNotFoundCount.textContent = String(summary.notFoundCount); }
        if (dom.entityTime)          { dom.entityTime.textContent          = summary.analysisMs + 'ms'; }
        if (dom.entityTimestamp)     { dom.entityTimestamp.textContent     = summary.analysedAt ? new Date(summary.analysedAt).toLocaleTimeString() : ''; }

        if (dom.entityFallbackCard) {
            dom.entityFallbackCard.style.display = summary.fallbackMessage ? '' : 'none';
            if (summary.fallbackMessage && dom.entityFallbackMsg) {
                dom.entityFallbackMsg.textContent = summary.fallbackMessage;
            }
        }

        if (dom.entityList) {
            dom.entityList.innerHTML = '';
            if (!summary.entities || summary.entities.length === 0) {
                dom.entityList.textContent = 'No named entities extracted from this prompt.';
            } else {
                for (var i = 0; i < summary.entities.length; i++) {
                    var e = summary.entities[i];
                    var row = document.createElement('div');
                    row.className = 'entity-match-row';

                    var badge = document.createElement('span');
                    badge.className = 'entity-badge entity-badge-' + e.matchStatus.toLowerCase();
                    badge.textContent = e.matchStatus;

                    var valueSpan = document.createElement('span');
                    valueSpan.className = 'entity-match-value';
                    valueSpan.textContent = e.value;

                    var typeSpan = document.createElement('span');
                    typeSpan.className = 'entity-match-type';
                    typeSpan.textContent = '(' + e.type + ')';

                    row.appendChild(badge);
                    row.appendChild(valueSpan);
                    row.appendChild(typeSpan);

                    if (e.relativePath) {
                        var pathSpan = document.createElement('span');
                        pathSpan.className = 'entity-match-path';
                        pathSpan.textContent = '\u2192 ' + e.relativePath + (e.symbolName ? ' [' + e.symbolName + ']' : '');
                        row.appendChild(pathSpan);
                    } else if (e.closestMatch) {
                        var closeSpan = document.createElement('span');
                        closeSpan.className = 'entity-match-path';
                        closeSpan.textContent = 'closest: ' + e.closestMatch;
                        row.appendChild(closeSpan);
                    }

                    // Ranking strategy badge
                    if (e.rankingStrategy) {
                        var stratSpan = document.createElement('span');
                        stratSpan.className = 'entity-strategy-badge';
                        stratSpan.textContent = e.rankingStrategy;
                        row.appendChild(stratSpan);
                    }

                    // Score breakdown
                    var scoreDiv = document.createElement('div');
                    scoreDiv.className = 'entity-score-row';
                    var scoreParts = [];
                    if (typeof e.finalScore === 'number') {
                        scoreParts.push('Final: ' + e.finalScore);
                    }
                    if (typeof e.boostScore === 'number' && e.boostScore > 0) {
                        scoreParts.push('Boost: ' + e.boostScore);
                    }
                    if (e.similarity > 0 && e.similarity < 100) {
                        scoreParts.push('Sim: ' + e.similarity + '%');
                    }
                    if (scoreParts.length > 0) {
                        scoreDiv.textContent = scoreParts.join('  \u2502  ');
                        row.appendChild(scoreDiv);
                    }

                    dom.entityList.appendChild(row);
                }
            }
        }
    }
    // ── Explainability render ─────────────────────────────────────────────
    function applyExplainability(summary) {
        if (!dom.explEmpty) { return; }  // section not in DOM

        if (!summary) {
            dom.explEmpty.style.display = '';
            if (dom.explResults) { dom.explResults.style.display = 'none'; }
            return;
        }

        dom.explEmpty.style.display = 'none';
        if (dom.explResults) { dom.explResults.style.display = ''; }

        if (dom.explTopFile)    { dom.explTopFile.textContent    = summary.topFile || '—'; }
        if (dom.explConfidence) { dom.explConfidence.textContent = (summary.topConfidence || 0) + '%'; }
        if (dom.explFiles)      { dom.explFiles.textContent      = summary.filesExplained || 0; }
        if (dom.explReasons)    { dom.explReasons.textContent    = summary.reasonCount || 0; }
        if (dom.explTime)       { dom.explTime.textContent       = (summary.generationMs || 0) + 'ms'; }
        if (dom.explSummary)    { dom.explSummary.textContent    = summary.shortSummary || ''; }
        if (dom.explTimestamp && summary.generatedAt) {
            dom.explTimestamp.textContent = 'Generated ' + formatTime(summary.generatedAt);
        }

        if (dom.explTopReasons) {
            dom.explTopReasons.innerHTML = '';
            var reasons = summary.topReasons || [];
            if (reasons.length === 0) {
                var noR = document.createElement('span');
                noR.className = 'file-meta';
                noR.textContent = 'No reasons available';
                dom.explTopReasons.appendChild(noR);
            } else {
                for (var ri = 0; ri < reasons.length; ri++) {
                    var r = reasons[ri];
                    var row = document.createElement('div');
                    row.className = 'expl-reason-row';
                    var hdr = document.createElement('div');
                    hdr.className = 'expl-reason-header';
                    var catSpan = document.createElement('span');
                    catSpan.className = 'expl-reason-category';
                    catSpan.textContent = r.category;
                    var confSpan = document.createElement('span');
                    confSpan.className = 'expl-confidence';
                    confSpan.textContent = r.confidence + '%';
                    var txt = document.createElement('span');
                    txt.className = 'expl-reason-text';
                    txt.textContent = r.reason;
                    hdr.appendChild(catSpan);
                    hdr.appendChild(confSpan);
                    hdr.appendChild(txt);
                    row.appendChild(hdr);
                    if (r.evidence) {
                        var ev = document.createElement('div');
                        ev.className = 'expl-evidence';
                        ev.textContent = r.evidence;
                        row.appendChild(ev);
                    }
                    dom.explTopReasons.appendChild(row);
                }
            }
        }
    }
    // ── Smart Context Generation render ────────────────────────────────────
    function applySmartContext(summary) {
        if (!dom.scEmpty) { return; }  // section not in DOM

        if (!summary) {
            dom.scEmpty.style.display = '';
            if (dom.scResults) { dom.scResults.style.display = 'none'; }
            return;
        }

        dom.scEmpty.style.display = 'none';
        if (dom.scResults) { dom.scResults.style.display = ''; }

        if (dom.scFiles)        { dom.scFiles.textContent        = summary.filesProcessed || 0; }
        if (dom.scMethods)      { dom.scMethods.textContent      = summary.methodsIncluded || 0; }
        if (dom.scDeps)         { dom.scDeps.textContent         = summary.dependenciesIncluded || 0; }
        if (dom.scConfig)       { dom.scConfig.textContent       = summary.configItemsIncluded || 0; }
        if (dom.scTokensBefore) { dom.scTokensBefore.textContent = (summary.estimatedTokensBefore || 0).toLocaleString(); }
        if (dom.scTokensAfter)  { dom.scTokensAfter.textContent  = (summary.estimatedTokensAfter || 0).toLocaleString(); }
        if (dom.scReduction)    { dom.scReduction.textContent    = (summary.tokenReductionPct || 0).toFixed(1) + '%'; }
        if (dom.scGenTime)      { dom.scGenTime.textContent      = (summary.generationMs || 0) + 'ms'; }
        if (dom.scTimestamp && summary.generatedAt) {
            dom.scTimestamp.textContent = 'Generated ' + formatTime(summary.generatedAt);
        }

        var score = summary.qualityScore || 0;
        if (dom.scQualityScore) { dom.scQualityScore.textContent = score + '%'; }
        if (dom.scQualityBar)   { dom.scQualityBar.style.width   = score + '%'; }

        // Colour the quality bar based on score
        if (dom.scQualityBar) {
            dom.scQualityBar.style.background =
                score >= 75 ? 'var(--vscode-charts-green, #4ec9b0)'  :
                score >= 50 ? 'var(--vscode-charts-yellow, #dcdcaa)' :
                              'var(--vscode-charts-red, #f14c4c)';
        }

        if (dom.scRecommendations) {
            dom.scRecommendations.innerHTML = '';
            var recs = (summary.qualityRecommendations || []).slice(0, 3);
            if (recs.length === 0) {
                var none = document.createElement('span');
                none.className = 'file-meta';
                none.textContent = 'No recommendations — context looks good!';
                dom.scRecommendations.appendChild(none);
            } else {
                for (var ri = 0; ri < recs.length; ri++) {
                    var row = document.createElement('div');
                    row.className = 'sc-recommendation-row';
                    row.textContent = recs[ri];
                    dom.scRecommendations.appendChild(row);
                }
            }
        }
    }
    function applyPipelineValidation(summary) {
        var pvEmpty   = document.getElementById('pv-empty');
        var pvResults = document.getElementById('pv-results');
        if (!pvEmpty) { return; }

        if (!summary) {
            pvEmpty.style.display = '';
            if (pvResults) { pvResults.style.display = 'none'; }
            return;
        }

        pvEmpty.style.display = 'none';
        if (pvResults) { pvResults.style.display = ''; }

        // Health
        var healthScore = document.getElementById('pv-health-score');
        var healthLabel = document.getElementById('pv-health-label');
        var healthBar   = document.getElementById('pv-health-bar');
        if (healthScore) { healthScore.textContent = summary.healthScore + '/100'; }
        if (healthLabel) {
            healthLabel.textContent = summary.healthLabel || '—';
            healthLabel.className = 'pv-health-badge pv-' + (summary.healthLabel || '').toLowerCase();
        }
        if (healthBar) {
            healthBar.style.width      = (summary.healthScore || 0) + '%';
            healthBar.style.background =
                summary.healthScore >= 90 ? 'var(--vscode-testing-iconPassed, #4caf50)' :
                summary.healthScore >= 70 ? 'var(--vscode-charts-green, #5fb3a1)'       :
                summary.healthScore >= 50 ? 'var(--vscode-charts-yellow, #dcdcaa)'      :
                summary.healthScore >= 30 ? 'var(--vscode-charts-orange, #d7ba7d)'      :
                                            'var(--vscode-testing-iconFailed, #f44747)';
        }

        // Counts
        var el = document.getElementById('pv-stage-count');   if (el) { el.textContent = summary.stageCount || 0; }
        el     = document.getElementById('pv-success-count'); if (el) { el.textContent = summary.successCount || 0; }
        el     = document.getElementById('pv-warning-count'); if (el) { el.textContent = summary.warningCount || 0; }
        el     = document.getElementById('pv-error-count');   if (el) { el.textContent = summary.errorCount || 0; }
        el     = document.getElementById('pv-skipped-count'); if (el) { el.textContent = summary.skippedCount || 0; }
        el     = document.getElementById('pv-total-ms');      if (el) { el.textContent = (summary.totalMs || 0) + 'ms'; }
        el     = document.getElementById('pv-cache-ratio');   if (el) { el.textContent = (summary.cacheHitRatio || 0) + '%'; }

        var pvTimestamp = document.getElementById('pv-timestamp');
        if (pvTimestamp && summary.validatedAt) {
            pvTimestamp.textContent = 'Validated ' + formatTime(summary.validatedAt);
        }

        // Issues
        var issuesWrap = document.getElementById('pv-issues-wrap');
        var issuesList = document.getElementById('pv-issues-list');
        var issues = summary.issues || [];
        if (issuesWrap && issuesList) {
            if (issues.length > 0) {
                issuesList.innerHTML = '';
                issuesWrap.style.display = '';
                for (var ii = 0; ii < issues.length; ii++) {
                    var iss = issues[ii];
                    var li = document.createElement('li');
                    li.className = 'pv-issue-row';
                    var sev = document.createElement('span');
                    sev.className = 'pv-issue-severity sev-' + (iss.severity || 'info');
                    sev.textContent = iss.severity || 'info';
                    var stg = document.createElement('span');
                    stg.className = 'pv-issue-stage';
                    stg.textContent = iss.stage || '';
                    var msg = document.createElement('span');
                    msg.textContent = iss.message || '';
                    li.appendChild(sev); li.appendChild(stg); li.appendChild(msg);
                    issuesList.appendChild(li);
                }
            } else {
                issuesWrap.style.display = 'none';
            }
        }

        // Recommendations
        var recsWrap = document.getElementById('pv-recs-wrap');
        var recsList = document.getElementById('pv-recs-list');
        var recs = summary.recommendations || [];
        if (recsWrap && recsList) {
            if (recs.length > 0) {
                recsList.innerHTML = '';
                recsWrap.style.display = '';
                for (var ri2 = 0; ri2 < recs.length; ri2++) {
                    var liR = document.createElement('li');
                    liR.className = 'pv-rec-row';
                    liR.textContent = recs[ri2];
                    recsList.appendChild(liR);
                }
            } else {
                recsWrap.style.display = 'none';
            }
        }
    }
    function applyCopilotPrompt(summary) {
        var cpEmpty   = document.getElementById('cp-empty');
        var cpResults = document.getElementById('cp-results');
        if (!cpEmpty) { return; }

        if (!summary) {
            cpEmpty.style.display = '';
            if (cpResults) { cpResults.style.display = 'none'; }
            return;
        }

        cpEmpty.style.display = 'none';
        if (cpResults) { cpResults.style.display = ''; }

        var el;
        el = document.getElementById('cp-style');   if (el) { el.textContent = summary.style || '—'; }
        el = document.getElementById('cp-tokens');  if (el) { el.textContent = (summary.estimatedTokens || 0).toLocaleString(); }
        el = document.getElementById('cp-chars');   if (el) { el.textContent = (summary.estimatedCharacters || 0).toLocaleString(); }
        el = document.getElementById('cp-sections');if (el) { el.textContent = summary.sectionCount || 0; }
        el = document.getElementById('cp-reduction');if (el) { el.textContent = (summary.tokenReductionPct || 0).toFixed(1) + '%'; }
        el = document.getElementById('cp-budget');  if (el) { el.textContent = (summary.budgetUsagePct || 0).toFixed(1) + '%'; }
        el = document.getElementById('cp-gen-time');if (el) { el.textContent = (summary.generationMs || 0) + 'ms'; }
        el = document.getElementById('cp-target');  if (el) { el.textContent = summary.target || '—'; }

        var cpTimestamp = document.getElementById('cp-timestamp');
        if (cpTimestamp && summary.generatedAt) {
            cpTimestamp.textContent = 'Generated ' + formatTime(summary.generatedAt);
        }

        var cpCopy = document.getElementById('cp-copy-status');
        if (cpCopy) {
            cpCopy.textContent = summary.copied ? 'Copied \u2713' : 'Not copied';
            cpCopy.className   = 'ws-stat-value ' + (summary.copied ? 'cp-status-done' : 'cp-status-pending');
        }

        var cpExport = document.getElementById('cp-export-status');
        if (cpExport) {
            cpExport.textContent = summary.exportFormat ? ('Exported (' + summary.exportFormat + ') \u2713') : 'Not exported';
            cpExport.className   = 'ws-stat-value ' + (summary.exportFormat ? 'cp-status-done' : 'cp-status-pending');
        }
    }
}());
`;
}
