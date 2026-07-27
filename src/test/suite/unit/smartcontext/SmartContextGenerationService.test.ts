import * as assert from 'assert';
import { SmartContextGenerationService } from '../../../../services/smartcontext/SmartContextGenerationService';
import { SmartContextCache }             from '../../../../services/smartcontext/SmartContextCache';
import { SummaryGenerator }              from '../../../../services/smartcontext/generators/SummaryGenerator';
import { SymbolGenerator }               from '../../../../services/smartcontext/generators/SymbolGenerator';
import { InterfaceGenerator }            from '../../../../services/smartcontext/generators/InterfaceGenerator';
import { MethodGenerator }               from '../../../../services/smartcontext/generators/MethodGenerator';
import { SmartContextRequest }           from '../../../../models/smartcontext/SmartContextRequest';
import { IntentType }                    from '../../../../models/intent/IntentType';
import { MockLogger }                    from '../../../mocks/MockLogger';
import { makeSampleFiles, makeScoringResult, makeContextPackage, makeIntentAnalysis } from '../../../fixtures/SampleData';

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildService(): SmartContextGenerationService {
    return new SmartContextGenerationService(
        [new SummaryGenerator(), new SymbolGenerator(), new InterfaceGenerator(), new MethodGenerator()],
        new SmartContextCache(),
        new MockLogger(),
    );
}

function makeRequest(prompt = 'Fix the authentication service'): SmartContextRequest {
    const files  = makeSampleFiles();
    const ranked = files.map((f, i) => makeScoringResult(f, 90 - i * 5));
    const pkg    = makeContextPackage(files, prompt);

    return {
        prompt,
        intentAnalysis: makeIntentAnalysis(),
        rankedCandidates: ranked,
        contextPackage:   pkg,
        budget: { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
    };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('SmartContextGenerationService', () => {

    let svc: SmartContextGenerationService;

    setup(() => { svc = buildService(); });

    test('returns a non-null result', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result, 'result must not be null');
    });

    test('returns one SmartContextFile per included file', () => {
        const files  = makeSampleFiles();
        const result = svc.generate(makeRequest());

        assert.strictEqual(result.files.length, files.length,
            `Expected one SmartContextFile per included file`);
    });

    test('every file has a non-empty relativePath', () => {
        const result = svc.generate(makeRequest());
        result.files.forEach(f => {
            assert.ok(f.relativePath, 'relativePath must be non-empty');
        });
    });

    test('every file has at least one section', () => {
        const result = svc.generate(makeRequest());
        result.files.forEach(f => {
            assert.ok(f.sections.length > 0,
                `Expected ≥1 section for ${f.relativePath}`);
        });
    });

    test('summary is populated', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result.summary, 'summary must be present');
    });

    test('qualityScore.overall is between 0 and 100', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result.qualityScore.overall >= 0,   'qualityScore.overall must be ≥ 0');
        assert.ok(result.qualityScore.overall <= 100,  'qualityScore.overall must be ≤ 100');
    });

    test('statistics.generationMs is non-negative', () => {
        const result = svc.generate(makeRequest());
        assert.ok(result.statistics.generationMs >= 0);
    });

    test('statistics.generatorsExecuted equals the number of injected generators', () => {
        const result = svc.generate(makeRequest());
        assert.strictEqual(result.statistics.generatorsExecuted, 4);
    });

    test('empty context package yields no files', () => {
        const pkg    = makeContextPackage([], 'test prompt');
        const request: SmartContextRequest = {
            prompt:           'test prompt',
            intentAnalysis:   null,
            rankedCandidates: [],
            contextPackage:   pkg,
            budget:           { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
        };
        const result = svc.generate(request);
        assert.strictEqual(result.files.length, 0);
    });

    test('null intentAnalysis does not crash', () => {
        const files  = makeSampleFiles();
        const ranked = files.map((f, i) => makeScoringResult(f, 80 - i * 5));
        const pkg    = makeContextPackage(files, 'Fix a bug');
        const request: SmartContextRequest = {
            prompt:           'Fix a bug',
            intentAnalysis:   null,
            rankedCandidates: ranked,
            contextPackage:   pkg,
            budget:           { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
        };
        assert.doesNotThrow(() => svc.generate(request));
    });

    test('second call for the same request hits the cache', () => {
        const req = makeRequest();
        const r1  = svc.generate(req);
        const r2  = svc.generate(req);
        assert.ok(r2.statistics.cacheHit,
            'Expected cacheHit=true on second call for same request');
    });

    test('topN limits the number of files processed', () => {
        const files   = makeSampleFiles();
        const ranked  = files.map((f, i) => makeScoringResult(f, 90 - i * 5));
        const pkg     = makeContextPackage(files, 'Fix');
        const request: SmartContextRequest = {
            prompt: 'Fix', intentAnalysis: null, rankedCandidates: ranked,
            contextPackage: pkg,
            budget: { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
            topN: 2,
        };
        const result = svc.generate(request);
        assert.ok(result.files.length <= 2,
            `Expected ≤2 files when topN=2, got ${result.files.length}`);
    });
});
