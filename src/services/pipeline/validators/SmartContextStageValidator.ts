import { IPipelineStageValidator }    from '../../../interfaces/pipeline/IPipelineStageValidator';
import { PipelineStage }             from '../../../models/pipeline/PipelineStage';
import { PipelineStageResult }       from '../../../models/pipeline/PipelineStageResult';
import { PipelineIssue }             from '../../../models/pipeline/PipelineIssue';
import { PipelineValidationRequest } from '../../../models/pipeline/PipelineValidationRequest';

/**
 * Validates the Smart Context Generation phase (Phase 6).
 *
 * Quality gates:
 * - WARN : smart context not available
 * - WARN : zero files processed
 * - INFO : token reduction percentage
 * - INFO : quality score
 * - INFO : cache hit status
 */
export class SmartContextStageValidator implements IPipelineStageValidator {

    readonly stage   = PipelineStage.SmartContext;
    readonly version = '3.3.5';

    validate(request: PipelineValidationRequest): PipelineStageResult {
        const executionMs = request.phaseTimings[PipelineStage.SmartContext] ?? 0;
        const issues: PipelineIssue[] = [];
        const notes:  string[] = [];
        const { contextPackage, smartContext } = request;

        const totalInputFiles = contextPackage.sections
            .reduce((sum, s) => sum + s.files.length, 0);

        if (!smartContext) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'SMART_CTX_NULL',
                message:  'Smart context generation was not performed.',
                detail:   'The smart context service may not be configured.',
            });
            return {
                stage: this.stage, status: 'warning', executionMs,
                inputCount: totalInputFiles, outputCount: 0,
                issues, cacheUsed: false, version: this.version, notes,
            };
        }

        const { filesProcessed, cacheHit, tokenReductionPct, estimatedTokensAfter } = smartContext.statistics;

        if (filesProcessed === 0) {
            issues.push({
                stage:    this.stage,
                severity: 'warning',
                code:     'SMART_CTX_NO_FILES',
                message:  'Smart context processed zero files.',
                detail:   'Check that the context package contains valid file content.',
            });
        }

        if (tokenReductionPct > 0) {
            issues.push({
                stage:    this.stage,
                severity: 'info',
                code:     'SMART_CTX_TOKEN_REDUCTION',
                message:  `Token reduction: ${tokenReductionPct.toFixed(1)}% (${estimatedTokensAfter} tokens after).`,
            });
        }

        if (cacheHit) {
            issues.push({
                stage:    this.stage,
                severity: 'info',
                code:     'SMART_CTX_CACHE_HIT',
                message:  'Smart context results were served from cache.',
            });
        }

        const qualityScore = smartContext.qualityScore.overall;
        issues.push({
            stage:    this.stage,
            severity: 'info',
            code:     'SMART_CTX_QUALITY',
            message:  `Context quality score: ${qualityScore}/100.`,
        });

        notes.push(`Files processed: ${filesProcessed}, Token reduction: ${tokenReductionPct.toFixed(1)}%`);
        notes.push(`Quality score: ${qualityScore}/100, Cache hit: ${cacheHit}`);

        const status = issues.some(i => i.severity === 'warning') ? 'warning' : 'completed';

        return {
            stage: this.stage, status, executionMs,
            inputCount: totalInputFiles, outputCount: filesProcessed,
            issues, cacheUsed: cacheHit, version: this.version, notes,
        };
    }
}
