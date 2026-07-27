import { ICopilotIntegrationService } from '../../interfaces/copilot/ICopilotIntegrationService';
import { ICopilotPromptFormatter }    from '../../interfaces/copilot/ICopilotPromptFormatter';
import { ICopilotExporter }           from '../../interfaces/copilot/ICopilotExporter';
import { ILogger }                    from '../../models/ILogger';
import { CopilotPromptRequest }       from '../../models/copilot/CopilotPromptRequest';
import { CopilotPromptResult }        from '../../models/copilot/CopilotPromptResult';
import { CopilotPromptSection }       from '../../models/copilot/CopilotPromptSection';
import { CopilotPromptStatistics }    from '../../models/copilot/CopilotPromptStatistics';
import { CopilotPromptStyle }         from '../../models/copilot/CopilotPromptStyle';

/**
 * Orchestrates all registered ICopilotPromptFormatter and ICopilotExporter
 * implementations to produce ready-to-use Copilot prompts.
 *
 * Open/Closed Principle: adding new formatters or exporters requires
 * ZERO changes here — inject them via the constructor.
 *
 * Never reruns the AI pipeline.  Consumes existing AIResponse outputs only.
 */
export class CopilotIntegrationService implements ICopilotIntegrationService {

    constructor(
        private readonly _formatters: ICopilotPromptFormatter[],
        private readonly _exporters:  ICopilotExporter[],
        private readonly _logger:     ILogger,
    ) {}

    // ── ICopilotIntegrationService ────────────────────────────────────────────

    generate(request: CopilotPromptRequest): CopilotPromptResult {
        const startMs = Date.now();
        this._logger.info(`[CopilotIntegrationService] Prompt generation started — style: ${request.style}, target: ${request.target}`);

        // 1. Resolve formatter (fall back to Balanced if not registered)
        const formatter = this.getFormatterForStyle(request.style)
                       ?? this.getFormatterForStyle(CopilotPromptStyle.Balanced);

        if (!formatter) {
            throw new Error('[CopilotIntegrationService] No formatter available — check that formatters are injected.');
        }

        // 2. Format sections
        const sections: CopilotPromptSection[] = formatter.format(request);

        // 3. Apply token budget — exclude lowest-priority sections if over limit
        const includedSections = this._applyBudget(sections, request.maxPromptTokens);

        // 4. Assemble full prompt
        const fullPrompt = includedSections
            .filter(s => s.included)
            .sort((a, b) => a.priority - b.priority)
            .map(s => s.content)
            .join('\n\n');

        // 5. Build statistics
        const generationMs = Date.now() - startMs;
        const statistics   = this._buildStatistics(includedSections, fullPrompt, request, generationMs);

        const result: CopilotPromptResult = {
            request,
            sections: includedSections,
            fullPrompt,
            statistics,
            workflow: {
                promptGenerated: true,
                promptCopied:    false,
                promptExported:  false,
                exportFormat:    null,
                completedAt:     new Date().toISOString(),
            },
            generatedAt: new Date().toISOString(),
        };

        this._logger.info(
            `[CopilotIntegrationService] Prompt generated — ` +
            `${includedSections.filter(s => s.included).length} sections, ` +
            `~${statistics.estimatedTokens.toLocaleString()} tokens, ` +
            `${statistics.tokenReductionPct.toFixed(1)}% reduction, ` +
            `${generationMs}ms`
        );

        return result;
    }

    exportResult(result: CopilotPromptResult, format: string): string {
        const exporter = this._exporters.find(e => e.format === format);
        if (!exporter) {
            throw new Error(
                `[CopilotIntegrationService] No exporter for format "${format}". ` +
                `Available: ${this.supportedExportFormats.join(', ')}`
            );
        }
        this._logger.info(`[CopilotIntegrationService] Prompt exported — format: ${format}`);
        return exporter.export(result);
    }

    get supportedExportFormats(): string[] {
        return this._exporters.map(e => e.format);
    }

    getFormatterForStyle(style: CopilotPromptStyle): ICopilotPromptFormatter | null {
        return this._formatters.find(f => f.style === style) ?? null;
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    /**
     * Applies the maxPromptTokens budget by excluding lowest-priority sections
     * until the total fits.  Returns all sections with `included` flags updated.
     */
    private _applyBudget(
        sections: CopilotPromptSection[],
        maxTokens: number,
    ): CopilotPromptSection[] {
        if (maxTokens <= 0) {
            // No budget constraint — include all sections
            return sections;
        }

        // Sort by priority ascending (highest priority = lowest number = include first)
        const sorted = [...sections].sort((a, b) => a.priority - b.priority);
        let usedTokens = 0;
        return sorted.map(s => {
            if (!s.included) { return s; }
            if (usedTokens + s.tokens <= maxTokens) {
                usedTokens += s.tokens;
                return s;
            }
            // Exclude this section (create a new object with included = false)
            return { ...s, included: false };
        });
    }

    private _buildStatistics(
        sections:    CopilotPromptSection[],
        fullPrompt:  string,
        request:     CopilotPromptRequest,
        generationMs: number,
    ): CopilotPromptStatistics {
        const includedSections   = sections.filter(s => s.included);
        const estimatedTokens    = Math.ceil(fullPrompt.length / 4);
        const estimatedCharacters = fullPrompt.length;
        const sectionCount       = includedSections.length;

        const sectionSizes: Record<string, number> = {};
        for (const s of includedSections) {
            sectionSizes[s.id] = s.tokens;
        }

        // Token reduction relative to original context package
        const originalTokens = request.aiResponse.contextPackage.summary.estimatedTotalTokens;
        const tokenReductionPct = originalTokens > 0
            ? Math.max(0, ((originalTokens - estimatedTokens) / originalTokens) * 100)
            : 0;

        // Budget usage
        const maxTokens    = request.maxPromptTokens > 0
            ? request.maxPromptTokens
            : request.aiResponse.contextPackage.budget.maxTokens;
        const budgetUsagePct = maxTokens > 0
            ? Math.min(100, (estimatedTokens / maxTokens) * 100)
            : 0;

        return {
            estimatedTokens,
            estimatedCharacters,
            sectionCount,
            tokenReductionPct,
            budgetUsagePct,
            sectionSizes,
            generationMs,
        };
    }
}
