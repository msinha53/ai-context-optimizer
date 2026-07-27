import { ICopilotExporter }      from '../../../interfaces/copilot/ICopilotExporter';
import { CopilotPromptResult }  from '../../../models/copilot/CopilotPromptResult';

/**
 * Exports a CopilotPromptResult as a formatted JSON document.
 * Follows the same pattern as JsonContextExporter.
 */
export class JsonCopilotExporter implements ICopilotExporter {

    readonly format = 'json';

    export(result: CopilotPromptResult): string {
        const payload = {
            style:        result.request.style,
            target:       result.request.target,
            generatedAt:  result.generatedAt,
            statistics:   result.statistics,
            workflow:     result.workflow,
            sections:     result.sections.map(s => ({
                id:       s.id,
                title:    s.title,
                tokens:   s.tokens,
                priority: s.priority,
                included: s.included,
                content:  s.content,
            })),
            fullPrompt:   result.fullPrompt,
        };
        return JSON.stringify(payload, null, 2);
    }
}
