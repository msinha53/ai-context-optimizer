import { IPipelineReportExporter }   from '../../../interfaces/pipeline/IPipelineReportExporter';
import { PipelineValidationResult } from '../../../models/pipeline/PipelineValidationResult';
import { PipelineIssueSeverity }    from '../../../models/pipeline/PipelineIssue';

const SEVERITY_ICON: Record<PipelineIssueSeverity, string> = {
    error:   '❌',
    warning: '⚠️',
    info:    'ℹ️',
};

/**
 * Exports a PipelineValidationResult as a Markdown report.
 * Follows the same pattern as MarkdownContextExporter.
 */
export class MarkdownPipelineReportExporter implements IPipelineReportExporter {

    readonly format = 'markdown';

    export(result: PipelineValidationResult): string {
        const lines: string[] = [];
        const { health, benchmark, stageResults, issues, recommendations } = result;

        lines.push(`# Pipeline Validation Report`);
        lines.push(`**Version:** ${result.request.pipelineVersion}  `);
        lines.push(`**Validated at:** ${result.validatedAt}  `);
        lines.push(`**Validation time:** ${result.validationMs}ms  `);
        lines.push('');

        // ── Health summary ────────────────────────────────────────────────
        lines.push(`## Health: ${health.label} (${health.score}/100)`);
        lines.push('');
        lines.push(`| Metric            | Value |`);
        lines.push(`|-------------------|-------|`);
        lines.push(`| Successful stages | ${health.successfulStages} |`);
        lines.push(`| Warning stages    | ${health.warningStages} |`);
        lines.push(`| Failed stages     | ${health.failedStages} |`);
        lines.push(`| Skipped stages    | ${health.skippedStages} |`);
        lines.push(`| Total errors      | ${health.totalErrors} |`);
        lines.push(`| Total warnings    | ${health.totalWarnings} |`);
        lines.push(`| Cache hit ratio   | ${health.cacheHitRatio}% |`);
        lines.push('');

        // ── Stage results ────────────────────────────────────────────────
        lines.push(`## Stage Results`);
        lines.push('');
        lines.push(`| Stage | Status | Input | Output | Time (ms) | Cache |`);
        lines.push(`|-------|--------|-------|--------|-----------|-------|`);
        for (const r of stageResults) {
            const statusIcon = r.status === 'completed' ? '✅' :
                               r.status === 'warning'   ? '⚠️' :
                               r.status === 'failed'    ? '❌' : '⏭️';
            lines.push(
                `| ${r.stage} | ${statusIcon} ${r.status} | ${r.inputCount} | ${r.outputCount} | ${r.executionMs} | ${r.cacheUsed ? 'Yes' : 'No'} |`
            );
        }
        lines.push('');

        // ── Benchmark ────────────────────────────────────────────────────
        lines.push(`## Benchmark`);
        lines.push('');
        lines.push(`| Phase | Time (ms) |`);
        lines.push(`|-------|-----------|`);
        lines.push(`| Intent Analysis      | ${benchmark.intentAnalysisMs} |`);
        lines.push(`| Keyword Extraction   | ${benchmark.keywordExtractionMs} |`);
        lines.push(`| Candidate Generation | ${benchmark.candidateGenerationMs} |`);
        lines.push(`| Relevance Ranking    | ${benchmark.relevanceRankingMs} |`);
        lines.push(`| Context Assembly     | ${benchmark.contextAssemblyMs} |`);
        lines.push(`| Explainability       | ${benchmark.explainabilityMs} |`);
        lines.push(`| Smart Context        | ${benchmark.smartContextMs} |`);
        lines.push(`| Validation           | ${benchmark.validationMs} |`);
        lines.push(`| **Total**            | **${benchmark.totalPipelineMs}** |`);
        if (benchmark.bottleneckStage) {
            lines.push('');
            lines.push(`> **Bottleneck:** ${benchmark.bottleneckStage} — ${benchmark.bottleneckMs}ms`);
        }
        lines.push('');

        // ── Issues ───────────────────────────────────────────────────────
        if (issues.length > 0) {
            lines.push(`## Issues (${issues.length})`);
            lines.push('');
            for (const issue of issues) {
                const icon = SEVERITY_ICON[issue.severity];
                lines.push(`- ${icon} **[${issue.stage}]** \`${issue.code}\` — ${issue.message}`);
                if (issue.detail) {
                    lines.push(`  > ${issue.detail}`);
                }
            }
            lines.push('');
        }

        // ── Recommendations ──────────────────────────────────────────────
        if (recommendations.length > 0) {
            lines.push(`## Recommendations (${recommendations.length})`);
            lines.push('');
            for (const rec of recommendations) {
                const stageLabel = rec.stage ? `[${rec.stage}] ` : '';
                const priority   = `**${rec.priority.toUpperCase()}**`;
                lines.push(`- ${priority} ${stageLabel}${rec.message}`);
                if (rec.action) {
                    lines.push(`  > ${rec.action}`);
                }
            }
            lines.push('');
        }

        return lines.join('\n');
    }
}
