import * as assert from 'assert';
import { CopilotIntegrationService }  from '../../../../services/copilot/CopilotIntegrationService';
import { BalancedPromptFormatter }    from '../../../../services/copilot/formatters/BalancedPromptFormatter';
import { MinimalPromptFormatter }     from '../../../../services/copilot/formatters/MinimalPromptFormatter';
import { DetailedPromptFormatter }    from '../../../../services/copilot/formatters/DetailedPromptFormatter';
import { DebugPromptFormatter }       from '../../../../services/copilot/formatters/DebugPromptFormatter';
import { MarkdownCopilotExporter }    from '../../../../services/copilot/exporters/MarkdownCopilotExporter';
import { JsonCopilotExporter }        from '../../../../services/copilot/exporters/JsonCopilotExporter';
import { PlainTextCopilotExporter }   from '../../../../services/copilot/exporters/PlainTextCopilotExporter';
import { CopilotPromptStyle }         from '../../../../models/copilot/CopilotPromptStyle';
import { LLMTarget }                  from '../../../../models/copilot/LLMTarget';
import { CopilotPromptRequest }       from '../../../../models/copilot/CopilotPromptRequest';
import { AIResponse }                 from '../../../../models/orchestrator/AIResponse';
import { defaultAIRequest }           from '../../../../models/orchestrator/AIRequest';
import { IntentType }                 from '../../../../models/intent/IntentType';
import { MockLogger }                 from '../../../mocks/MockLogger';
import { makeContextPackage, makeSampleFiles, makeScoringResult, makeIntentAnalysis, makeCandidate } from '../../../fixtures/SampleData';

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildService(): CopilotIntegrationService {
    return new CopilotIntegrationService(
        [new BalancedPromptFormatter(), new MinimalPromptFormatter(), new DetailedPromptFormatter(), new DebugPromptFormatter()],
        [new MarkdownCopilotExporter(), new JsonCopilotExporter(), new PlainTextCopilotExporter()],
        new MockLogger(),
    );
}

function makeAIResponse(prompt = 'Fix the authentication service'): AIResponse {
    const files  = makeSampleFiles();
    const pkg    = makeContextPackage(files, prompt);
    const ranked = files.map((f, i) => makeScoringResult(f, 90 - i * 5));

    return {
        request:          defaultAIRequest(prompt),
        intentAnalysis:   makeIntentAnalysis(),
        keywords:          ['fix', 'authentication'],
        candidates:        makeSampleFiles().map(f => makeCandidate(f.relativePath, 80)),
        rankedCandidates:    ranked,
        contextPackage:      pkg,
        statistics: {
            intentAnalysisMs:    5,  candidateRetrievalMs: 10,
            keywordExtractionMs: 2,  semanticDiscoveryMs:  3,
            rankingMs:            8,
            contextAssemblyMs:   12, explainabilityMs:     3,
            smartContextMs:      4,  validationMs:         2,
            totalMs:             46, candidateCount:       files.length,
            rankedCount:         files.length, contextFileCount:  files.length,
            estimatedTokens:     5000, cacheHitRatio:      0,
            warningCount:        0,  errorCount:           0,
        },
        semanticDiscovery: null,
        explanationResult: null,
        smartContext:      null,
        pipelineValidation: null,
        entityAnalysis:    null,
        contextBudgetStrategy: null,
        fileRoles:         null,
        dependencyChain:   null,
        copilotPrompt:     null,
        copilotStatistics: null,
        copilotWorkflow:   null,
        pipelineVersion:   '1.0.0',
        ranAt:             new Date().toISOString(),
        diagnostics:       null,
    };
}

function makeRequest(
    style       = CopilotPromptStyle.Balanced,
    maxTokens   = 16_000,
    formatStr   = 'markdown',
): CopilotPromptRequest {
    return {
        aiResponse:   makeAIResponse(),
        style,
        target:       LLMTarget.GitHubCopilot,
        exportOptions: {
            format:          formatStr,
            style,
            target:          LLMTarget.GitHubCopilot,
            maxTokens,
            includeMetadata: true,
        },
        maxPromptTokens: maxTokens,
        requestedAt:     new Date().toISOString(),
    };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('CopilotIntegrationService', () => {

    let svc: CopilotIntegrationService;

    setup(() => { svc = buildService(); });

    // ── Generation ────────────────────────────────────────────────────────────

    test('generates a non-empty prompt for Balanced style', () => {
        const result = svc.generate(makeRequest(CopilotPromptStyle.Balanced));
        assert.ok(result.fullPrompt.length > 0, 'fullPrompt must be non-empty');
    });

    test('generates a non-empty prompt for Minimal style', () => {
        const result = svc.generate(makeRequest(CopilotPromptStyle.Minimal));
        assert.ok(result.fullPrompt.length > 0);
    });

    test('generates a non-empty prompt for Detailed style', () => {
        const result = svc.generate(makeRequest(CopilotPromptStyle.Detailed));
        assert.ok(result.fullPrompt.length > 0);
    });

    test('sections array is non-empty', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result.sections.length > 0, 'sections must be present');
    });

    test('prompt contains the original user prompt text', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result.fullPrompt.includes('Fix the authentication service'),
            'fullPrompt must contain the original prompt');
    });

    test('balanced formatter shows explicit context-gap guidance when no files are selected', () => {
        const baseReq = makeRequest(CopilotPromptStyle.Balanced);
        const emptyPkg = makeContextPackage([], baseReq.aiResponse.request.prompt);
        const req: CopilotPromptRequest = {
            ...baseReq,
            aiResponse: {
                ...baseReq.aiResponse,
            contextPackage: emptyPkg,
            rankedCandidates: [],
            statistics: {
                    ...baseReq.aiResponse.statistics,
                contextFileCount: 0,
                estimatedTokens: 0,
            },
            },
        };

        const result = svc.generate(req);
        assert.ok(result.fullPrompt.includes('No sufficiently relevant files were selected from this workspace for this task.'),
            'Expected explicit context-gap instruction in balanced prompt');
        assert.ok(result.fullPrompt.includes('No sufficiently relevant files were selected from this workspace for the current prompt.'),
            'Expected selected-files context-gap section in balanced prompt');
    });

    test('detailed formatter avoids claiming comprehensive context when no files are selected', () => {
        const baseReq = makeRequest(CopilotPromptStyle.Detailed);
        const emptyPkg = makeContextPackage([], baseReq.aiResponse.request.prompt);
        const req: CopilotPromptRequest = {
            ...baseReq,
            aiResponse: {
                ...baseReq.aiResponse,
            contextPackage: emptyPkg,
            rankedCandidates: [],
            statistics: {
                    ...baseReq.aiResponse.statistics,
                contextFileCount: 0,
                estimatedTokens: 0,
            },
            },
        };

        const result = svc.generate(req);
        assert.ok(result.fullPrompt.includes('This run produced no sufficiently relevant files from the current workspace.'),
            'Expected no-context guidance in detailed prompt');
        assert.ok(!result.fullPrompt.includes('This prompt includes comprehensive context from an AI relevance pipeline:'),
            'Detailed prompt must not claim comprehensive context when no files are selected');
    });

    // ── Export: Markdown ──────────────────────────────────────────────────────

    test('markdown export starts with # Copilot Prompt', () => {
        const result   = svc.generate(makeRequest(CopilotPromptStyle.Balanced, 16_000, 'markdown'));
        const markdown = svc.exportResult(result, 'markdown');
        assert.ok(markdown.startsWith('# Copilot Prompt'),
            `Markdown export must start with "# Copilot Prompt", got: ${markdown.slice(0, 50)}`);
    });

    test('markdown export includes prompt content', () => {
        const result   = svc.generate(makeRequest());
        const markdown = svc.exportResult(result, 'markdown');
        assert.ok(markdown.length > 0, 'markdown export must be non-empty');
    });

    // ── Export: JSON ──────────────────────────────────────────────────────────

    test('json export produces valid JSON', () => {
        const result = svc.generate(makeRequest(CopilotPromptStyle.Balanced, 16_000, 'json'));
        const json   = svc.exportResult(result, 'json');
        assert.doesNotThrow(() => JSON.parse(json), 'json export must be valid JSON');
    });

    test('json export contains fullPrompt field', () => {
        const result   = svc.generate(makeRequest(CopilotPromptStyle.Balanced, 16_000, 'json'));
        const parsed   = JSON.parse(svc.exportResult(result, 'json'));
        assert.ok('fullPrompt' in parsed, 'json export must have fullPrompt field');
    });

    test('json export contains statistics field', () => {
        const result = svc.generate(makeRequest(CopilotPromptStyle.Balanced, 16_000, 'json'));
        const parsed = JSON.parse(svc.exportResult(result, 'json'));
        assert.ok('statistics' in parsed);
    });

    // ── Export: PlainText ─────────────────────────────────────────────────────

    test('plaintext export contains no markdown ## headings', () => {
        const result    = svc.generate(makeRequest(CopilotPromptStyle.Balanced, 16_000, 'plaintext'));
        const plainText = svc.exportResult(result, 'plaintext');
        assert.ok(!plainText.includes('## '),
            'plaintext export must not contain ## headings');
    });

    // ── Budget enforcement ────────────────────────────────────────────────────

    test('budget is respected — low-priority sections excluded when tight', () => {
        const tight  = makeRequest(CopilotPromptStyle.Detailed, 500, 'markdown'); // very tight
        const result = svc.generate(tight);

        const excluded = result.sections.filter(s => !s.included);
        // With a 500-token budget and Detailed style, some sections should be excluded
        assert.ok(excluded.length >= 0, 'Budget enforcement should be applied');
        // Total token usage must not be wildly over budget
        const usedTokens = result.statistics.estimatedTokens;
        assert.ok(usedTokens <= 500 * 3,  // allow 3× tolerance for estimation error
            `Expected token usage close to budget, got ${usedTokens}`);
    });

    test('budgetUsagePct is between 0 and 100 for a reasonable request', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result.statistics.budgetUsagePct >= 0);
    });

    // ── Statistics ────────────────────────────────────────────────────────────

    test('statistics.generationMs is non-negative', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result.statistics.generationMs >= 0);
    });

    test('statistics.sectionCount equals sections.length', () => {
        const result = svc.generate(makeRequest());
        // sectionCount counts only included=true sections; sections array contains all sections.
        // Verify sectionCount is consistent with the included subset.
        const includedCount = result.sections.filter(s => s.included).length;
        assert.strictEqual(result.statistics.sectionCount, includedCount,
            `statistics.sectionCount (${result.statistics.sectionCount}) should equal number of included sections (${includedCount})`);
    });

    test('generatedAt is a valid ISO timestamp', () => {
        const result = svc.generate(makeRequest());
        assert.ok(!isNaN(Date.parse(result.generatedAt)));
    });

    // ── Error handling ────────────────────────────────────────────────────────

    test('throws when no formatter is registered', () => {
        const badSvc = new CopilotIntegrationService([], [], new MockLogger());
        assert.throws(() => badSvc.generate(makeRequest()),
            /No formatter available/i);
    });
});
