import { ICopilotExporter }      from '../../../interfaces/copilot/ICopilotExporter';
import { CopilotPromptResult }  from '../../../models/copilot/CopilotPromptResult';

/**
 * Exports a CopilotPromptResult as plain text (no Markdown formatting).
 * Useful for LLMs that do not render Markdown, or for plain-text clipboard workflows.
 */
export class PlainTextCopilotExporter implements ICopilotExporter {

    readonly format = 'plaintext';

    export(result: CopilotPromptResult): string {
        // Strip markdown heading and bold markers; keep content readable
        const plain = result.fullPrompt
            .replace(/^#{1,6}\s+/gm, '')           // Remove headings
            .replace(/\*\*(.*?)\*\*/g, '$1')        // Remove bold
            .replace(/\*(.*?)\*/g, '$1')            // Remove italic
            .replace(/`([^`]+)`/g, '$1')            // Remove inline code
            .replace(/\|[^\n]+\|/g, '')             // Remove table rows
            .replace(/^-{3,}$/gm, '---')            // Keep horizontal rules
            .replace(/\n{3,}/g, '\n\n')             // Collapse excess blank lines
            .trim();

        if (!result.request.exportOptions.includeMetadata) {
            return plain;
        }

        const s   = result.statistics;
        const header = [
            `Copilot Prompt — Style: ${result.request.style} | Target: ${result.request.target}`,
            `Generated: ${result.generatedAt}`,
            `Tokens: ~${s.estimatedTokens.toLocaleString()} | Characters: ${s.estimatedCharacters.toLocaleString()}`,
            `Token reduction: ${s.tokenReductionPct.toFixed(1)}% | Budget usage: ${s.budgetUsagePct.toFixed(1)}%`,
            '---',
            '',
        ].join('\n');

        return header + plain;
    }
}
