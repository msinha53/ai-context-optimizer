import { ICopilotPromptFormatter }  from '../../../interfaces/copilot/ICopilotPromptFormatter';
import { CopilotPromptStyle }       from '../../../models/copilot/CopilotPromptStyle';
import { CopilotPromptSection }     from '../../../models/copilot/CopilotPromptSection';
import { CopilotPromptRequest }     from '../../../models/copilot/CopilotPromptRequest';
import { LLMTarget }                from '../../../models/copilot/LLMTarget';
import {
    buildUserPromptSection,
    buildIntentSection,
    buildTechnologiesSection,
    buildOperationsSection,
    buildSelectedFilesSection,
    buildExplainabilitySection,
    buildSmartContextSection,
    buildDependenciesSection,
    buildConfigurationSection,
    buildEntityAnalysisSection,
    buildTargetEntitySection,
    buildDependencyChainSection,
    buildContextStrategyFooterSection,
    makeSection,
} from './FormatterUtils';

/**
 * Debug formatter — all sections plus pipeline diagnostics and timing data.
 * Use for troubleshooting pipeline quality or investigating unexpected results.
 */
export class DebugPromptFormatter implements ICopilotPromptFormatter {

    readonly style            = CopilotPromptStyle.Debug;
    readonly supportedTargets = Object.values(LLMTarget);

    format(request: CopilotPromptRequest): CopilotPromptSection[] {
        const sections: CopilotPromptSection[] = [
            buildUserPromptSection(request),
            buildIntentSection(request, 12),
            buildTargetEntitySection(request),
            buildDependencyChainSection(request),
            buildEntityAnalysisSection(request),
            buildTechnologiesSection(request, 10),
            buildOperationsSection(request, 10),
            buildSelectedFilesSection(request, 25),
            buildExplainabilitySection(request, 10),
            buildSmartContextSection(request, 10),
            buildDependenciesSection(request, 20),
            buildConfigurationSection(request),
            this._buildPipelineTiming(request),
            this._buildValidationDiagnostics(request),
            this._buildInstructions(request),
            buildContextStrategyFooterSection(request),
        ];
        return sections.sort((a, b) => a.priority - b.priority);
    }

    private _buildPipelineTiming(request: CopilotPromptRequest): CopilotPromptSection {
        const s = request.aiResponse.statistics;
        const lines = [
            '## Pipeline Timing (Debug)',
            '',
            '| Phase                | Time (ms) |',
            '|----------------------|-----------|',
            `| Intent Analysis      | ${s.intentAnalysisMs} |`,
            `| Keyword Extraction   | ${s.keywordExtractionMs} |`,
            `| Candidate Generation | ${s.candidateRetrievalMs} |`,
            `| Relevance Ranking    | ${s.rankingMs} |`,
            `| Context Assembly     | ${s.contextAssemblyMs} |`,
            `| Explainability       | ${s.explainabilityMs} |`,
            `| Smart Context        | ${s.smartContextMs} |`,
            `| Validation           | ${s.validationMs} |`,
            `| **Total**            | **${s.totalMs}** |`,
            '',
            `**Candidates:** ${s.candidateCount} → **Ranked:** ${s.rankedCount} → **In context:** ${s.contextFileCount}`,
            `**Cache hit ratio:** ${s.cacheHitRatio}%`,
            `**Warnings:** ${s.warningCount} | **Errors:** ${s.errorCount}`,
        ];
        return makeSection('pipeline-timing', 'Pipeline Timing', lines.join('\n'), 92);
    }

    private _buildValidationDiagnostics(request: CopilotPromptRequest): CopilotPromptSection {
        const pv = request.aiResponse.pipelineValidation;
        if (!pv) {
            return makeSection('pipeline-validation', 'Validation', '## Validation\n\n*Not available.*', 94, false);
        }

        const lines = [
            `## Pipeline Validation (${pv.health.label} — ${pv.health.score}/100)`,
            '',
            `**Health:** ${pv.health.label} (${pv.health.score}/100)`,
            `**Errors:** ${pv.health.totalErrors} | **Warnings:** ${pv.health.totalWarnings}`,
            `**Cache hit ratio:** ${pv.health.cacheHitRatio}%`,
            '',
        ];

        if (pv.issues.length > 0) {
            lines.push('**Issues:**');
            pv.issues.slice(0, 10).forEach(i =>
                lines.push(`- [${i.severity.toUpperCase()}] ${i.stage}: ${i.message}`)
            );
        }

        if (pv.recommendations.length > 0) {
            lines.push('', '**Recommendations:**');
            pv.recommendations.slice(0, 5).forEach(r =>
                lines.push(`- [${r.priority.toUpperCase()}] ${r.message}`)
            );
        }

        return makeSection('pipeline-validation', 'Validation', lines.join('\n'), 94);
    }

    private _buildInstructions(request: CopilotPromptRequest): CopilotPromptSection {
        const content = [
            '## Debug Instructions',
            '',
            `Task: **${request.aiResponse.request.prompt}**`,
            '',
            'This debug prompt includes full pipeline diagnostics. When reviewing:',
            '- Check the Pipeline Timing section for performance bottlenecks.',
            '- Review Validation Diagnostics for pipeline health issues.',
            '- Use the Explainability section to verify file selection quality.',
            '- Provide assistance while noting any diagnostic concerns.',
        ].join('\n');
        return makeSection('final-instructions', 'Instructions', content, 100);
    }
}
