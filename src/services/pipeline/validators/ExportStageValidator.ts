import { IPipelineStageValidator }    from '../../../interfaces/pipeline/IPipelineStageValidator';
import { PipelineStage }             from '../../../models/pipeline/PipelineStage';
import { PipelineStageResult }       from '../../../models/pipeline/PipelineStageResult';
import { PipelineIssue }             from '../../../models/pipeline/PipelineIssue';
import { PipelineValidationRequest } from '../../../models/pipeline/PipelineValidationRequest';

/**
 * Validates that the assembled context package is ready for export (Phase 7 / Export).
 *
 * Does NOT perform any actual export — all checks are structural/format validation.
 *
 * Quality gates:
 * - ERROR : assembledAt is missing or not a valid ISO 8601 date
 * - ERROR : token budget maxTokens is zero or negative
 * - WARN  : any section has an empty title
 * - INFO  : number of sections and files ready for export
 */
export class ExportStageValidator implements IPipelineStageValidator {

    readonly stage   = PipelineStage.Export;
    readonly version = '3.3.5';

    validate(request: PipelineValidationRequest): PipelineStageResult {
        const executionMs = request.phaseTimings[PipelineStage.Export] ?? 0;
        const issues: PipelineIssue[] = [];
        const notes:  string[] = [];
        const { contextPackage } = request;
        const { budget, sections, summary } = contextPackage;

        // Validate assembledAt is a valid ISO 8601 timestamp
        const assembledAt = contextPackage.assembledAt;
        if (!assembledAt || isNaN(Date.parse(assembledAt))) {
            issues.push({
                stage:    this.stage,
                severity: 'error',
                code:     'EXPORT_INVALID_TIMESTAMP',
                message:  'Context package assembledAt is missing or not a valid ISO 8601 date.',
                detail:   `assembledAt: "${assembledAt}"`,
            });
        }

        // Validate token budget
        if (!budget || budget.maxTokens <= 0) {
            issues.push({
                stage:    this.stage,
                severity: 'error',
                code:     'EXPORT_INVALID_BUDGET',
                message:  'Context package has an invalid token budget (maxTokens must be > 0).',
            });
        }

        // Check section titles
        const sectionsWithEmptyTitles = sections.filter(s => !s.title || s.title.trim() === '');
        if (sectionsWithEmptyTitles.length > 0) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'EXPORT_EMPTY_SECTION_TITLES',
                message:  `${sectionsWithEmptyTitles.length} section(s) have empty titles.`,
                detail:   'Export output may be missing section headers.',
            });
        }

        const totalFiles = summary.totalFilesIncluded;
        notes.push(`Sections ready for export: ${sections.length}, Files: ${totalFiles}`);

        const status = issues.some(i => i.severity === 'error') ? 'failed' :
                       issues.some(i => i.severity === 'warning') ? 'warning' : 'completed';

        return {
            stage: this.stage, status, executionMs,
            inputCount: sections.length, outputCount: sections.length,
            issues, cacheUsed: false, version: this.version, notes,
        };
    }
}
