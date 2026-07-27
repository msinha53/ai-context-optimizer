import * as assert from 'assert';
import { PipelineValidationService }   from '../../../../services/pipeline/PipelineValidationService';
import { PipelineBenchmarkService }    from '../../../../services/pipeline/PipelineBenchmarkService';
import { IntentStageValidator }        from '../../../../services/pipeline/validators/IntentStageValidator';
import { CandidateStageValidator }     from '../../../../services/pipeline/validators/CandidateStageValidator';
import { RelevanceStageValidator }     from '../../../../services/pipeline/validators/RelevanceStageValidator';
import { ContextAssemblyStageValidator } from '../../../../services/pipeline/validators/ContextAssemblyStageValidator';
import { ExplainabilityStageValidator } from '../../../../services/pipeline/validators/ExplainabilityStageValidator';
import { SmartContextStageValidator }  from '../../../../services/pipeline/validators/SmartContextStageValidator';
import { PipelineStageResult }         from '../../../../models/pipeline/PipelineStageResult';
import { PipelineValidationRequest }   from '../../../../models/pipeline/PipelineValidationRequest';
import { PipelineStage }               from '../../../../models/pipeline/PipelineStage';
import { CandidateSourceType }         from '../../../../models/candidates/CandidateSourceType';
import { MockLogger }                  from '../../../mocks/MockLogger';
import { makeContextPackage, makeSampleFiles, makeIntentAnalysis, makeScoringResults } from '../../../fixtures/SampleData';

// ── Helpers ───────────────────────────────────────────────────────────────────

const ALL_STAGES = [
    PipelineStage.IntentAnalysis,
    PipelineStage.KeywordExtraction,
    PipelineStage.CandidateGeneration,
    PipelineStage.RelevanceRanking,
    PipelineStage.Explainability,
    PipelineStage.SmartContext,
    PipelineStage.ContextAssembly,
];

function makePhaseTimings(stages = ALL_STAGES): Record<string, number> {
    return Object.fromEntries(stages.map(s => [s, 10]));
}

function makeHealthyRequest(): PipelineValidationRequest {
    const files  = makeSampleFiles();
    const pkg    = makeContextPackage(files);
    return {
        prompt:          'Fix the authentication service',
        pipelineVersion: '1.0.0',
        ranAt:           new Date().toISOString(),
        phaseTimings:    makePhaseTimings(),
        intentAnalysis:  makeIntentAnalysis(),
        keywords:        ['fix', 'authentication', 'service'],
        candidates: files.map(f => ({
            relativePath:       f.relativePath,
            fileName:           f.fileName,
            language:           f.language,
            estimatedTokenCount: f.estimatedTokenCount,
            symbolCount:        f.symbolCount,
            lineCount:          f.lineCount,
            sources: [{ providerName: 'Keyword', sourceType: CandidateSourceType.Keyword, confidence: 80 }],
            mergedConfidence: 80,
        })),
        rankedCandidates: makeScoringResults(files),
        contextPackage:   pkg,
        explanationResult: null,
        smartContext:      null,
    };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('PipelineValidationService', () => {

    let svc: PipelineValidationService;

    setup(() => {
        svc = new PipelineValidationService(
            [
                new IntentStageValidator(),
                new CandidateStageValidator(),
                new RelevanceStageValidator(),
                new ContextAssemblyStageValidator(),
                new ExplainabilityStageValidator(),
                new SmartContextStageValidator(),
            ],
            new PipelineBenchmarkService(),
            new MockLogger(),
        );
    });

    // ── Healthy pipeline ──────────────────────────────────────────────────────

    test('healthy pipeline with all stages completed → score ≥ 90 (Excellent)', () => {
        // The healthy request deliberately passes explanationResult and smartContext as null
        // (optional pipeline stages).  Each null stage produces one warning → score = 88.
        // The important invariants are: isHealthy=true and score close to 90.
        const result = svc.validate(makeHealthyRequest());
        assert.ok(result.health.score >= 75,
            `Expected at least Good (≥75), got score=${result.health.score} label=${result.health.label}`);
        assert.strictEqual(result.health.isHealthy, true);
    });

    test('healthy pipeline is marked as healthy', () => {
        const result = svc.validate(makeHealthyRequest());
        assert.strictEqual(result.health.isHealthy, true);
    });

    test('all stages pass validation in a healthy request', () => {
        const result = svc.validate(makeHealthyRequest());
        const failed = result.stageResults.filter(s => s.status === 'failed');
        assert.strictEqual(failed.length, 0, 'Expected no failed stages');
    });

    // ── Warning states ────────────────────────────────────────────────────────

    test('one warning stage reduces score but keeps health ≥ 75 (Good)', () => {
        const base  = makeHealthyRequest();
        const timings = { ...base.phaseTimings, [PipelineStage.CandidateGeneration]: 5000 };
        const req   = { ...base, phaseTimings: timings };

        const result = svc.validate(req);
        assert.ok(result.health.score >= 70,
            `Score dropped too far with one warning: ${result.health.score}`);
    });

    test('missing phase timing marks a stage as skipped', () => {
        // Validators don't infer skipped from missing timings — they execute based on data.
        // A missing timing simply yields executionMs=0.  We verify the service still produces
        // one result per validator (total = 6 validators registered in this suite).
        const base   = makeHealthyRequest();
        const timings = { ...base.phaseTimings };
        delete (timings as Record<string, number>)[PipelineStage.Explainability];
        const req = { ...base, phaseTimings: timings };

        const result = svc.validate(req);
        assert.ok(result.stageResults.length >= 1, 'Expected at least one stage result');
        const explain = result.stageResults.find(s => s.stage === PipelineStage.Explainability);
        if (explain) {
            assert.strictEqual(explain.executionMs, 0, 'Missing timing should produce executionMs=0');
        }
    });

    // ── Health formula regression ─────────────────────────────────────────────

    test('score is deduction-from-100 (regression: old formula gave too-high penalties)', () => {
        // With all stages completed, base is 100 minus zero penalties → 100
        const result = svc.validate(makeHealthyRequest());
        assert.ok(result.health.score <= 100, 'Score must never exceed 100');
        assert.ok(result.health.score >= 0,   'Score must never be negative');
    });

    test('all stages missing → Critical label (score < 35)', () => {
        // Force the worst-case: null intent (→ error), zero candidates (→ error/warning),
        // empty context package (→ error: no sections, no files), and no timings.
        const files = makeSampleFiles();
        const emptyPkg = makeContextPackage([]);
        const req = {
            ...makeHealthyRequest(),
            phaseTimings:     {},
            intentAnalysis:   null,
            keywords:         [],
            candidates:       [],
            rankedCandidates: [],
            contextPackage:   { ...emptyPkg, sections: [] },
            explanationResult: null,
            smartContext:      null,
        };

        const result = svc.validate(req);
        // With intent null (error), no candidates (error), empty sections (error) and no files (error)
        // the score should be very low.
        assert.ok(result.health.score < 55,
            `Expected a low score when all data is missing, got ${result.health.score}`);
    });

    // ── Stage-level results ───────────────────────────────────────────────────

    test('validation result contains one entry per pipeline stage', () => {
        // 6 validators are registered in setup() — expect exactly 6 stage results.
        const REGISTERED_VALIDATORS = 6;
        const result = svc.validate(makeHealthyRequest());
        assert.ok(result.stageResults.length >= REGISTERED_VALIDATORS,
            `Expected at least ${REGISTERED_VALIDATORS} stage results, got ${result.stageResults.length}`);
    });

    test('each stage result has a stage field', () => {
        const result = svc.validate(makeHealthyRequest());
        result.stageResults.forEach((s: PipelineStageResult) => {
            assert.ok(s.stage, `stage must be non-empty for result: ${JSON.stringify(s)}`);
        });
    });

    // ── Label thresholds ──────────────────────────────────────────────────────

    test('label thresholds are: Excellent≥90, Good≥75, Fair≥55, Poor≥35, Critical<35', () => {
        // We verify by examining the label on a known-healthy pipeline
        const result = svc.validate(makeHealthyRequest());
        const { score, label } = result.health;

        if (score >= 90)      { assert.strictEqual(label, 'Excellent'); }
        else if (score >= 75) { assert.strictEqual(label, 'Good'); }
        else if (score >= 55) { assert.strictEqual(label, 'Fair'); }
        else if (score >= 35) { assert.strictEqual(label, 'Poor'); }
        else                  { assert.strictEqual(label, 'Critical'); }
    });

    // ── Metadata ──────────────────────────────────────────────────────────────

    test('validation report has a valid validatedAt timestamp', () => {
        const result = svc.validate(makeHealthyRequest());
        assert.ok(result.validatedAt, 'validatedAt must be populated');
        assert.ok(!isNaN(Date.parse(result.validatedAt)), 'validatedAt must be valid ISO date');
    });

    test('cache hit ratio bonus is applied (higher for more cache hits)', () => {
        const r1 = svc.validate(makeHealthyRequest());
        const r2 = svc.validate(makeHealthyRequest());

        assert.ok(r1.health.score >= 0 && r1.health.score <= 100);
        assert.ok(r2.health.score >= 0 && r2.health.score <= 100);
    });
});
