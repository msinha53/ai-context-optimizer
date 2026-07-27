import { IPipelineReportExporter }   from '../../../interfaces/pipeline/IPipelineReportExporter';
import { PipelineValidationResult } from '../../../models/pipeline/PipelineValidationResult';

/**
 * Exports a PipelineValidationResult as a formatted JSON string.
 * Follows the same pattern as JsonContextExporter.
 */
export class JsonPipelineReportExporter implements IPipelineReportExporter {

    readonly format = 'json';

    export(result: PipelineValidationResult): string {
        // Build a serialisable envelope that strips the request payload for brevity
        const payload = {
            pipelineVersion: result.request.pipelineVersion,
            ranAt:           result.request.ranAt,
            validatedAt:     result.validatedAt,
            validationMs:    result.validationMs,
            health:          result.health,
            benchmark:       result.benchmark,
            performance:     result.performance,
            stageResults:    result.stageResults.map(r => ({
                stage:       r.stage,
                status:      r.status,
                executionMs: r.executionMs,
                inputCount:  r.inputCount,
                outputCount: r.outputCount,
                cacheUsed:   r.cacheUsed,
                version:     r.version,
                notes:       r.notes,
                issueCount:  r.issues.length,
                issues:      r.issues,
            })),
            issues:          result.issues,
            recommendations: result.recommendations,
            diagnostics:     result.diagnostics,
            trace:           result.trace,
        };

        return JSON.stringify(payload, null, 2);
    }
}
