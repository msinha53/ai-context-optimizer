import { ICopilotExporter }      from '../../../interfaces/copilot/ICopilotExporter';
import { CopilotPromptResult }  from '../../../models/copilot/CopilotPromptResult';

/**
 * Exports a CopilotPromptResult as a Markdown document.
 * Follows the same pattern as MarkdownContextExporter.
 */
export class MarkdownCopilotExporter implements ICopilotExporter {

    readonly format = 'markdown';

    export(result: CopilotPromptResult): string {
        const lines: string[] = [];
        const { statistics, request, workflow } = result;

        lines.push(`# Copilot Prompt — ${request.style}`);
        lines.push(`> **Target:** ${request.target} | **Generated:** ${result.generatedAt}`);
        lines.push('');

        if (request.exportOptions.includeMetadata) {
            lines.push('## Metadata');
            lines.push('');
            lines.push(`| Field              | Value |`);
            lines.push(`|--------------------|-------|`);
            lines.push(`| Style              | ${request.style} |`);
            lines.push(`| Target             | ${request.target} |`);
            lines.push(`| Estimated tokens   | ${statistics.estimatedTokens.toLocaleString()} |`);
            lines.push(`| Characters         | ${statistics.estimatedCharacters.toLocaleString()} |`);
            lines.push(`| Token reduction    | ${statistics.tokenReductionPct.toFixed(1)}% |`);
            lines.push(`| Budget usage       | ${statistics.budgetUsagePct.toFixed(1)}% |`);
            lines.push(`| Sections           | ${statistics.sectionCount} |`);
            lines.push(`| Generation time    | ${statistics.generationMs}ms |`);
            lines.push(`| Copied             | ${workflow.promptCopied ? 'Yes' : 'No'} |`);
            lines.push(`| Exported           | ${workflow.promptExported ? workflow.exportFormat ?? 'Yes' : 'No'} |`);
            lines.push('');
            lines.push('---');
            lines.push('');
        }

        lines.push(result.fullPrompt);
        return lines.join('\n');
    }
}
