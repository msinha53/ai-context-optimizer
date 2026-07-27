export const Constants = {
    ExtensionId: 'ai-context-optimizer',

    Commands: {
        COUNT_TOKENS:      'ai-context-optimizer.countTokens',
        OPTIMIZE_PROMPT:   'ai-context-optimizer.optimizePrompt',
        ANALYZE_WORKSPACE: 'ai-context-optimizer.analyzeWorkspace',
        BUILD_CONTEXT:     'ai-context-optimizer.buildContext',
        DASHBOARD:         'ai-context-optimizer.dashboard',
        INDEX_WORKSPACE:          'ai-context-optimizer.indexWorkspace',
        BUILD_DEPENDENCY_GRAPH:   'ai-context-optimizer.buildDependencyGraph',
        ASSEMBLE_CONTEXT:         'ai-context-optimizer.assembleContext',
        RUN_CANDIDATE_PIPELINE:   'ai-context-optimizer.runCandidatePipeline',
        RUN_AI_PIPELINE:          'ai-context-optimizer.runAIPipeline',
        GENERATE_COPILOT_PROMPT:          'ai-context-optimizer.generateCopilotPrompt',
        GENERATE_COPILOT_PROMPT_ADVANCED: 'ai-context-optimizer.generateCopilotPromptAdvanced',
        PREVIEW_COPILOT_PROMPT:   'ai-context-optimizer.previewCopilotPrompt',
        COPY_COPILOT_PROMPT:      'ai-context-optimizer.copyCopilotPrompt',
        EXPORT_COPILOT_PROMPT:    'ai-context-optimizer.exportCopilotPrompt',
    },

    Webview: {
        DASHBOARD_VIEW_TYPE: 'aiContextOptimizerDashboard',
        DASHBOARD_TITLE:     'AI Context Optimizer',
    },

    Settings: {
        ENABLE_SENSITIVE_SCANNER:          'aiContextOptimizer.enableSensitiveScanner',
        ENABLE_QUALITY_ANALYZER:           'aiContextOptimizer.enableQualityAnalyzer',
        ENABLE_PROMPT_HISTORY:             'aiContextOptimizer.enablePromptHistory',
        AUTO_MASK_SENSITIVE_DATA:          'aiContextOptimizer.autoMaskSensitiveData',
        AUTO_COPY_PREPARED_PROMPT:         'aiContextOptimizer.autoCopyPreparedPrompt',
        SHOW_DASHBOARD_AFTER_OPTIMIZATION: 'aiContextOptimizer.showDashboardAfterOptimization',
        STATUS_BAR_DURATION_SECONDS:       'aiContextOptimizer.statusBarDurationSeconds',
        // Copilot Integration (Sprint 3.4)
        COPILOT_DEFAULT_PROMPT_STYLE:  'aiContextOptimizer.copilot.defaultPromptStyle',
        COPILOT_DEFAULT_EXPORT_FORMAT: 'aiContextOptimizer.copilot.defaultExportFormat',
        COPILOT_DEFAULT_TOKEN_BUDGET:  'aiContextOptimizer.copilot.defaultTokenBudget',
        COPILOT_AUTO_COPY_PROMPT:      'aiContextOptimizer.copilot.autoCopyPrompt',
        COPILOT_SHOW_PROMPT_PREVIEW:   'aiContextOptimizer.copilot.showPromptPreview',
        // Sprint 3.4.2.3 – One-Click Copilot Experience
        COPILOT_AUTO_OPEN_CHAT:                'aiContextOptimizer.copilot.autoOpenChat',
        COPILOT_SHOW_COMPLETION_NOTIFICATION:  'aiContextOptimizer.copilot.showCompletionNotification',
        // RC3.3 – onboarding
        SHOW_WELCOME_ON_FIRST_RUN:             'aiContextOptimizer.showWelcomeOnFirstRun',
    },

    GlobalState: {
        OPTIMIZATION_HISTORY:        'aiContextOptimizer.history',
        // Sprint 3.4.2.4 – first-run welcome experience
        FIRST_RUN_COMPLETE:          'aiContextOptimizer.firstRunComplete',
        // RC3.3 – onboarding banner
        ONBOARDING_BANNER_DISMISSED: 'aiContextOptimizer.onboardingBannerDismissed',
    },
} as const;
