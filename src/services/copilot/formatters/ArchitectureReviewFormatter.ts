import { ICopilotPromptFormatter }  from '../../../interfaces/copilot/ICopilotPromptFormatter';
import { CopilotPromptStyle }       from '../../../models/copilot/CopilotPromptStyle';
import { CopilotPromptSection }     from '../../../models/copilot/CopilotPromptSection';
import { CopilotPromptRequest }     from '../../../models/copilot/CopilotPromptRequest';
import { LLMTarget }                from '../../../models/copilot/LLMTarget';
import {
    buildUserPromptSection,
    buildIntentSection,
    buildSelectedFilesSection,
    buildDependenciesSection,
    buildConfigurationSection,
    buildEntityAnalysisSection,
    buildTargetEntitySection,
    buildDependencyChainSection,
    buildContextStrategyFooterSection,
    makeSection,
} from './FormatterUtils';

/**
 * Architecture review formatter — emphasises dependencies, interfaces, and
 * structural relationships over implementation details.
 */
export class ArchitectureReviewFormatter implements ICopilotPromptFormatter {

    readonly style            = CopilotPromptStyle.ArchitectureReview;
    readonly supportedTargets = Object.values(LLMTarget);

    format(request: CopilotPromptRequest): CopilotPromptSection[] {
        const sections: CopilotPromptSection[] = [
            buildUserPromptSection(request),
            buildIntentSection(request, 6),
            buildTargetEntitySection(request),
            buildDependencyChainSection(request),
            buildEntityAnalysisSection(request),
            buildSelectedFilesSection(request, 15),
            this._buildArchitectureDependencies(request),
            buildDependenciesSection(request, 20),
            buildConfigurationSection(request),
            this._buildInterfacesSummary(request),
            this._buildInstructions(request),
            buildContextStrategyFooterSection(request),
        ];
        return sections.sort((a, b) => a.priority - b.priority);
    }

    private _buildArchitectureDependencies(request: CopilotPromptRequest): CopilotPromptSection {
        const pkg       = request.aiResponse.contextPackage;
        const ifaceFiles = pkg.sections.filter(s => s.type === 'interface').flatMap(s => s.files);
        const implFiles  = pkg.sections.filter(s => s.type === 'implementation').flatMap(s => s.files);
        const depFiles   = pkg.sections.filter(s => s.type === 'direct-dependency').flatMap(s => s.files);

        const lines = ['## Architecture Overview', ''];

        if (ifaceFiles.length > 0) {
            lines.push(`**Interfaces (${ifaceFiles.length}):**`);
            ifaceFiles.forEach(f => lines.push(`  - \`${f.relativePath}\``));
        }
        if (implFiles.length > 0) {
            lines.push(`**Implementations (${implFiles.length}):**`);
            implFiles.forEach(f => lines.push(`  - \`${f.relativePath}\``));
        }
        if (depFiles.length > 0) {
            lines.push(`**Direct Dependencies (${depFiles.length}):**`);
            depFiles.slice(0, 10).forEach(f => lines.push(`  - \`${f.relativePath}\``));
        }

        if (ifaceFiles.length + implFiles.length + depFiles.length === 0) {
            lines.push('*No architectural components identified.*');
        }

        return makeSection('architecture-overview', 'Architecture Overview', lines.join('\n'), 45);
    }

    private _buildInterfacesSummary(request: CopilotPromptRequest): CopilotPromptSection {
        const sc = request.aiResponse.smartContext;
        if (!sc) {
            return makeSection('interfaces-summary', 'Interfaces', '## Interfaces\n\n*Not available.*', 75, false);
        }

        // Pull interface sections from smart context
        const ifaceSections = sc.files
            .flatMap(f => f.sections.filter(s => s.generatorId === 'interface').map(s => ({ path: f.relativePath, content: s.content })))
            .slice(0, 8);

        if (ifaceSections.length === 0) {
            return makeSection('interfaces-summary', 'Interfaces', '## Interfaces\n\n*None in context.*', 75, false);
        }

        const lines = ['## Interface Contracts', ''];
        ifaceSections.forEach(({ path, content }) => {
            lines.push(`### \`${path}\``);
            lines.push(content.trim());
            lines.push('');
        });

        return makeSection('interfaces-summary', 'Interface Contracts', lines.join('\n'), 75);
    }

    private _buildInstructions(request: CopilotPromptRequest): CopilotPromptSection {
        const content = [
            '## Architecture Review Instructions',
            '',
            `Task: **${request.aiResponse.request.prompt}**`,
            '',
            'Focus on the **architectural implications** of the code:',
            '',
            '- **Component boundaries** — are responsibilities clearly separated?',
            '- **Dependency direction** — do dependencies point in the right direction?',
            '- **Interface contracts** — are abstractions appropriate and stable?',
            '- **Design patterns** — are patterns used consistently and appropriately?',
            '- **Coupling** — is there unnecessary coupling between components?',
            '- **Extensibility** — can the architecture accommodate future requirements?',
            '',
            'Reference specific interfaces and implementations by their workspace paths.',
        ].join('\n');
        return makeSection('final-instructions', 'Instructions', content, 100);
    }
}
