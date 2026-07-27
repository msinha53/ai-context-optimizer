import { IPipelineStageValidator }    from '../../../interfaces/pipeline/IPipelineStageValidator';
import { PipelineStage }             from '../../../models/pipeline/PipelineStage';
import { PipelineStageResult }       from '../../../models/pipeline/PipelineStageResult';
import { PipelineIssue }             from '../../../models/pipeline/PipelineIssue';
import { PipelineValidationRequest } from '../../../models/pipeline/PipelineValidationRequest';

/**
 * Validates the Context Assembly phase (Phase 4).
 *
 * Quality gates:
 * - ERROR : context package has no sections
 * - ERROR : zero files included
 * - WARN  : token budget usage above 95%
 * - INFO  : files included and token budget usage
 */
export class ContextAssemblyStageValidator implements IPipelineStageValidator {

    readonly stage   = PipelineStage.ContextAssembly;
    readonly version = '3.3.5';

    validate(request: PipelineValidationRequest): PipelineStageResult {
        const executionMs = request.phaseTimings[PipelineStage.ContextAssembly] ?? 0;
        const issues: PipelineIssue[] = [];
        const notes:  string[] = [];
        const { rankedCandidates, contextPackage } = request;
        const { summary } = contextPackage;

        if (contextPackage.sections.length === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'error',
                code:     'ASSEMBLY_EMPTY_SECTIONS',
                message:  'Context package contains no sections.',
                detail:   'The context assembly service produced an empty result.',
            });
        }

        if (summary.totalFilesIncluded === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'error',
                code:     'ASSEMBLY_NO_FILES',
                message:  'No files were included in the context package.',
                detail:   'All candidates may have been filtered out or the context budget is too small.',
            });
        }

        const budgetUsedPct = summary.tokenBudgetUsedPct ?? 0;
        if (budgetUsedPct > 95) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'ASSEMBLY_BUDGET_NEAR_LIMIT',
                message:  `Token budget usage is ${budgetUsedPct.toFixed(1)}% — near limit.`,
                detail:   'Some relevant files may have been excluded. Consider increasing the token budget.',
            });
        }

        notes.push(`Files included: ${summary.totalFilesIncluded}, Sections: ${contextPackage.sections.length}`);
        notes.push(`Token budget used: ${budgetUsedPct.toFixed(1)}%`);

        const status = issues.some(i => i.severity === 'error') ? 'failed' :
                       issues.some(i => i.severity === 'warning') ? 'warning' : 'completed';

        return {
            stage: this.stage, status, executionMs,
            inputCount: rankedCandidates.length, outputCount: summary.totalFilesIncluded,
            issues, cacheUsed: false, version: this.version, notes,
        };
    }
}
