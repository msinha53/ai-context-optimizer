import { ICopilotPromptFormatter }  from '../../../interfaces/copilot/ICopilotPromptFormatter';
import { CopilotPromptStyle }       from '../../../models/copilot/CopilotPromptStyle';
import { CopilotPromptSection }     from '../../../models/copilot/CopilotPromptSection';
import { CopilotPromptRequest }     from '../../../models/copilot/CopilotPromptRequest';
import { LLMTarget }                from '../../../models/copilot/LLMTarget';
import {
    buildUserPromptSection,
    buildSelectedFilesSection,
    buildEntityAnalysisSection,
    buildTargetEntitySection,
    buildDependencyChainSection,
    buildContextStrategyFooterSection,
    makeSection,
} from './FormatterUtils';

/**
 * Minimal formatter — smallest possible prompt.
 * Best for quick one-off questions or when token budget is very tight.
 */
export class MinimalPromptFormatter implements ICopilotPromptFormatter {

    readonly style            = CopilotPromptStyle.Minimal;
    readonly supportedTargets = Object.values(LLMTarget);

    format(request: CopilotPromptRequest): CopilotPromptSection[] {
        return [
            buildUserPromptSection(request),
            buildTargetEntitySection(request),
            buildDependencyChainSection(request),
            buildEntityAnalysisSection(request),
            buildSelectedFilesSection(request, 5),
            this._buildInstructions(request),
            buildContextStrategyFooterSection(request),
        ].sort((a, b) => a.priority - b.priority);
    }

    private _buildInstructions(request: CopilotPromptRequest): CopilotPromptSection {
        const selectedFileCount = request.aiResponse.contextPackage.summary.totalFilesIncluded;
        const hasContext = selectedFileCount > 0;

        const content = [
            '## Instructions',
            '',
            `Task: ${request.aiResponse.request.prompt}`,
            '',
            ...(hasContext
                ? ['Review the provided context and assist with the task.']
                : ['No relevant files were selected. Ask for specific target files/modules before proposing code changes.']),
        ].join('\n');
        return makeSection('final-instructions', 'Instructions', content, 100);
    }
}
