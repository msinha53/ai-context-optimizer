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
 * Detailed formatter — maximum depth across all sections.
 * Use for complex refactoring, large feature work, or deep investigations.
 */
export class DetailedPromptFormatter implements ICopilotPromptFormatter {

    readonly style            = CopilotPromptStyle.Detailed;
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
            this._buildPipelineMetadata(request),
            this._buildInstructions(request),
            buildContextStrategyFooterSection(request),
        ];
        return sections.sort((a, b) => a.priority - b.priority);
    }

    private _buildPipelineMetadata(request: CopilotPromptRequest): CopilotPromptSection {
        const stats = request.aiResponse.statistics;
        const lines = [
            '## Pipeline Metadata',
            '',
            `**Pipeline version:** ${request.aiResponse.pipelineVersion}`,
            `**Candidates evaluated:** ${stats.candidateCount}`,
            `**Files ranked:** ${stats.rankedCount}`,
            `**Context files:** ${stats.contextFileCount}`,
            `**Estimated tokens:** ${stats.estimatedTokens.toLocaleString()}`,
            `**Pipeline time:** ${stats.totalMs}ms`,
            `**Run at:** ${request.aiResponse.ranAt}`,
        ];
        return makeSection('pipeline-metadata', 'Pipeline Metadata', lines.join('\n'), 95);
    }

    private _buildInstructions(request: CopilotPromptRequest): CopilotPromptSection {
        const selectedFileCount = request.aiResponse.contextPackage.summary.totalFilesIncluded;
        const hasContext = selectedFileCount > 0;

        const content = [
            '## Instructions for GitHub Copilot',
            '',
            `You are assisting with: **${request.aiResponse.request.prompt}**`,
            '',
            ...(hasContext
                ? [
                    'This prompt includes comprehensive context from an AI relevance pipeline:',
                    '- **Intent analysis** — detected intent, keywords, and technologies',
                    '- **All relevant files** — selected from the full workspace index',
                    '- **Explainability** — detailed reasoning for each file\'s inclusion',
                    '- **Smart context** — compact AI-optimised summaries of file contents',
                    '- **Dependency graph** — key relationships between components',
                ]
                : [
                    'This run produced no sufficiently relevant files from the current workspace.',
                    'Before implementing changes, request explicit target paths/modules or switch to the correct application repository.',
                ]),
            '',
            ...(hasContext
                ? [
                    'Provide detailed, comprehensive assistance referencing specific files by path.',
                    'Consider all provided context when forming your response.',
                ]
                : [
                    'Avoid speculative implementation details until relevant auth/login files are provided.',
                ]),
        ].join('\n');
        return makeSection('final-instructions', 'Instructions', content, 100);
    }
}
