import * as assert from 'assert';
import { ExplainabilityService }         from '../../../../services/explainability/ExplainabilityService';
import { ExplanationCache }              from '../../../../services/explainability/ExplanationCache';
import { IntentExplanationProvider }     from '../../../../services/explainability/providers/IntentExplanationProvider';
import { KeywordExplanationProvider }    from '../../../../services/explainability/providers/KeywordExplanationProvider';
import { FileNameExplanationProvider }   from '../../../../services/explainability/providers/FileNameExplanationProvider';
import { ExplanationRequest }            from '../../../../models/explainability/ExplanationRequest';
import { IntentType }                    from '../../../../models/intent/IntentType';
import { MockLogger }                    from '../../../mocks/MockLogger';
import { makeFile, makeScoringResult, makeSampleFiles, makeContextPackage, makeIntentAnalysis } from '../../../fixtures/SampleData';

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildService(): ExplainabilityService {
    return new ExplainabilityService(
        [
            new IntentExplanationProvider(),
            new KeywordExplanationProvider(),
            new FileNameExplanationProvider(),
        ],
        new ExplanationCache(),
        new MockLogger(),
    );
}

function makeAnalysis() { return makeIntentAnalysis(); }

function makeRequest(files = makeSampleFiles()): ExplanationRequest {
    const ranked = files.map((f, i) => makeScoringResult(f, 90 - i * 5));
    const pkg    = makeContextPackage(files, 'Fix the authentication service');
    return {
        prompt:           'Fix the authentication service',
        intentAnalysis:   makeAnalysis(),
        rankedCandidates: ranked,
        contextPackage:   pkg,
    };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('ExplainabilityService', () => {

    let svc: ExplainabilityService;

    setup(() => { svc = buildService(); });

    test('returns one explanation item per included file', () => {
        const files  = makeSampleFiles();
        const result = svc.explain(makeRequest(files));

        assert.strictEqual(result.items.length, files.length,
            `Expected one item per file. Got ${result.items.length}, expected ${files.length}`);
    });

    test('every item has a non-empty relativePath', () => {
        const result = svc.explain(makeRequest());
        result.items.forEach(item => {
            assert.ok(item.relativePath, 'item.relativePath must be non-empty');
        });
    });

    test('every item has at least one reason', () => {
        const result = svc.explain(makeRequest());
        result.items.forEach(item => {
            assert.ok(item.reasons.length > 0,
                `Expected ≥1 reason for ${item.relativePath}, got 0`);
        });
    });

    test('every reason has a non-empty description', () => {
        const result = svc.explain(makeRequest());
        result.items.forEach(item => {
            item.reasons.forEach(r => {
                assert.ok(r.reason, `reason.reason must be non-empty for ${item.relativePath}`);
            });
        });
    });

    test('summary is populated with non-empty values', () => {
        const result = svc.explain(makeRequest());
        assert.ok(result.summary, 'summary must be present');
        assert.ok(result.summary.totalFilesExplained >= 0);
    });

    test('statistics.generationMs is non-negative', () => {
        const result = svc.explain(makeRequest());
        assert.ok(result.statistics.generationMs >= 0);
    });

    test('statistics.providersExecuted equals the number of injected providers', () => {
        const result = svc.explain(makeRequest());
        assert.strictEqual(result.statistics.providersExecuted, 3);
    });

    test('items are ordered by confidence descending', () => {
        const files  = makeSampleFiles();
        const result = svc.explain(makeRequest(files));

        for (let i = 1; i < result.items.length; i++) {
            assert.ok(
                result.items[i - 1].confidence >= result.items[i].confidence,
                `Items out of order at index ${i}: ${result.items[i-1].confidence} < ${result.items[i].confidence}`
            );
        }
    });

    test('empty candidates list produces empty items', () => {
        const pkg    = makeContextPackage([], 'Fix a bug');
        const request: ExplanationRequest = {
            prompt:           'Fix a bug',
            intentAnalysis:   makeAnalysis(),
            rankedCandidates: [],
            contextPackage:   pkg,
        };
        const result = svc.explain(request);
        assert.strictEqual(result.items.length, 0);
    });

    test('null intentAnalysis does not crash the service', () => {
        const files   = makeSampleFiles();
        const ranked  = files.map((f, i) => makeScoringResult(f, 90 - i * 5));
        const pkg     = makeContextPackage(files, 'Fix a bug');
        const request: ExplanationRequest = {
            prompt:           'Fix a bug',
            intentAnalysis:   null,
            rankedCandidates: ranked,
            contextPackage:   pkg,
        };
        assert.doesNotThrow(() => svc.explain(request));
    });

    test('second call for the same request hits the cache', () => {
        const request = makeRequest();
        const r1 = svc.explain(request);
        const r2 = svc.explain(request);

        assert.strictEqual(r1.items.length, r2.items.length);
        assert.ok(r2.statistics.cacheHit,
            'Expected cacheHit=true on second call for same request');
    });
});
