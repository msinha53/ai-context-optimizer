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
 * Balanced formatter — all sections at moderate depth.
 * Default style for general development tasks.
 * Supports GitHub Copilot fully; other targets are placeholder-ready.
 */
export class BalancedPromptFormatter implements ICopilotPromptFormatter {

    readonly style            = CopilotPromptStyle.Balanced;
    readonly supportedTargets = Object.values(LLMTarget);

    format(request: CopilotPromptRequest): CopilotPromptSection[] {
        const sections: CopilotPromptSection[] = [
            buildUserPromptSection(request),
            buildIntentSection(request, 6),
            buildTargetEntitySection(request),
            buildDependencyChainSection(request),
            buildEntityAnalysisSection(request),
            buildTechnologiesSection(request, 5),
            buildOperationsSection(request, 5),
            buildSelectedFilesSection(request, 10),
            buildExplainabilitySection(request, 5),
            buildSmartContextSection(request, 5),
            buildDependenciesSection(request, 8),
            buildConfigurationSection(request),
            this._buildInstructions(request),
            buildContextStrategyFooterSection(request),
        ];
        return sections.sort((a, b) => a.priority - b.priority);
    }

    private _buildInstructions(request: CopilotPromptRequest): CopilotPromptSection {
        const selectedFileCount = request.aiResponse.contextPackage.summary.totalFilesIncluded;
        const hasContext = selectedFileCount > 0;

        const content = [
            '## Instructions for GitHub Copilot',
            '',
            `You are assisting with the following task: **${request.aiResponse.request.prompt}**`,
            '',
            ...(hasContext
                ? [
                    'The context above includes the most relevant files from the workspace, selected by an',
                    'AI relevance pipeline. Use this context to provide accurate, targeted assistance.',
                ]
                : [
                    'No sufficiently relevant files were selected from this workspace for this task.',
                    'Treat this as a context gap and ask for specific target files/modules before proposing code changes.',
                ]),
            '',
            '- Reference specific files by their workspace-relative path when making suggestions.',
            '- Maintain consistency with the existing patterns and architecture shown in the context.',
            ...(hasContext
                ? ['- Focus on the selected files — do not assume files outside this context are relevant.']
                : ['- Do not assume this repository contains the target app login/auth implementation.']),
            '- If you need additional context, ask for specific files by path.',
        ].join('\n');
        return makeSection('final-instructions', 'Instructions', content, 100);
    }
}
