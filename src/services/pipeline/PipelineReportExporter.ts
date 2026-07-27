import { IPipelineReportExporter }   from '../../interfaces/pipeline/IPipelineReportExporter';
import { PipelineValidationResult } from '../../models/pipeline/PipelineValidationResult';

/**
 * Service that delegates pipeline validation report serialisation to
 * registered IPipelineReportExporter implementations.
 *
 * Mirrors the ContextAssemblyService + IContextExporter architecture.
 * Adding new formats requires ZERO changes here (OCP).
 */
export class PipelineReportExporter {

    constructor(private readonly _exporters: IPipelineReportExporter[]) {}

    /**
     * Exports the validation result in the requested format.
     *
     * @throws {Error} if no exporter is registered for the given format.
     */
    export(result: PipelineValidationResult, format: string): string {
        const exporter = this._exporters.find(e => e.format === format);
        if (!exporter) {
            throw new Error(
                `PipelineReportExporter: no exporter registered for format "${format}". ` +
                `Available: ${this.availableFormats.join(', ')}`
            );
        }
        return exporter.export(result);
    }

    /** Exports the result as a Markdown report. Convenience wrapper. */
    exportMarkdown(result: PipelineValidationResult): string {
        return this.export(result, 'markdown');
    }

    /** Exports the result as a JSON string. Convenience wrapper. */
    exportJson(result: PipelineValidationResult): string {
        return this.export(result, 'json');
    }

    /** Returns all registered format identifiers. */
    get availableFormats(): string[] {
        return this._exporters.map(e => e.format);
    }
}
