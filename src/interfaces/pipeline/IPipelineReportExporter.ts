import { PipelineValidationResult } from '../../models/pipeline/PipelineValidationResult';

/**
 * Strategy interface for serialising a PipelineValidationResult into a
 * specific report format.
 *
 * Mirrors the existing IContextExporter architecture — new formats are
 * added by implementing this interface and injecting into PipelineReportExporter.
 * PipelineReportExporter never changes for new formats (OCP).
 */
export interface IPipelineReportExporter {
    /**
     * Stable, case-sensitive format identifier.
     * Examples: 'markdown', 'json'.
     */
    readonly format: string;

    /**
     * Serialises the validation result into a string representation.
     * Must be a pure function — same input always produces same output.
     *
     * @param result - The fully populated pipeline validation result.
     * @returns A non-null string in the target format.
     */
    export(result: PipelineValidationResult): string;
}
