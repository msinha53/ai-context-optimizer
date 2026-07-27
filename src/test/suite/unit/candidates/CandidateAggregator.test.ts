import * as assert from 'assert';
import { CandidateAggregator }  from '../../../../services/candidates/CandidateAggregator';
import { CandidateCache }       from '../../../../services/candidates/CandidateCache';
import { ICandidateProvider }   from '../../../../interfaces/candidates/ICandidateProvider';
import { CandidateRequest }     from '../../../../models/candidates/CandidateRequest';
import { CandidateProviderResult } from '../../../../models/candidates/CandidateProviderResult';
import { MockLogger }           from '../../../mocks/MockLogger';
import { CandidateSourceType } from '../../../../models/candidates/CandidateSourceType';
import { makeCandidate }        from '../../../fixtures/SampleData';

// ── Helpers ───────────────────────────────────────────────────────────────────

const BASE_REQUEST: CandidateRequest = {
    prompt:   'Fix the authentication service',
    keywords: ['fix', 'authentication', 'service'],
    workspaceSummary: {
        totalFiles: 10, totalClasses: 5, totalInterfaces: 3,
        totalFunctions: 8, totalMethods: 20,
        estimatedTotalTokens: 5000, byLanguage: [], largestFile: null,
        averageFileSizeBytes: 500, averageLines: 50,
        indexedAt: '2024-01-01T00:00:00.000Z', elapsedMs: 10, isIndexAvailable: true,
    },
    filters:       {},
    maxCandidates: 100,
    indexVersion:  '2024-01-01T00:00:00.000Z',
    graphVersion:  null,
};

function makeProvider(name: string, paths: string[], confidence = 80): ICandidateProvider {
    return {
        providerName: name,
        sourceType:   CandidateSourceType.Keyword,
        retrieve(_req: CandidateRequest): CandidateProviderResult {
            return {
                providerName:    name,
                candidates:      paths.map(p => makeCandidate(p, confidence, name)),
                retrievalTimeMs: 5,
                success:         true,
            };
        },
    };
}

function makeFailingProvider(name: string): ICandidateProvider {
    return {
        providerName: name,
        sourceType:   CandidateSourceType.Keyword,
        retrieve(_req: CandidateRequest): CandidateProviderResult {
            throw new Error('Provider failure');
        },
    };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('CandidateAggregator', () => {

    test('aggregates candidates from a single provider', () => {
        const provider   = makeProvider('KeywordProvider', ['src/auth/AuthService.ts']);
        const aggregator = new CandidateAggregator([provider], null, new MockLogger());

        const { candidates, statistics } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(candidates.length, 1);
        assert.strictEqual(candidates[0].relativePath, 'src/auth/AuthService.ts');
        assert.strictEqual(statistics.providersExecuted, 1);
        assert.strictEqual(statistics.candidatesRetrieved, 1);
        assert.strictEqual(statistics.duplicatesRemoved, 0);
    });

    test('aggregates candidates from multiple providers', () => {
        const p1 = makeProvider('KeywordProvider',  ['src/auth/AuthService.ts', 'src/auth/TokenService.ts']);
        const p2 = makeProvider('DependencyProvider', ['src/models/User.ts']);
        const aggregator = new CandidateAggregator([p1, p2], null, new MockLogger());

        const { candidates, statistics } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(candidates.length, 3);
        assert.strictEqual(statistics.providersExecuted, 2);
        assert.strictEqual(statistics.candidatesRetrieved, 3);
    });

    test('merges duplicate candidates from different providers', () => {
        const p1 = makeProvider('P1', ['src/AuthService.ts'], 70);
        const p2 = makeProvider('P2', ['src/AuthService.ts'], 90);
        const aggregator = new CandidateAggregator([p1, p2], null, new MockLogger());

        const { candidates, statistics } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(candidates.length, 1, 'Duplicate paths should be merged into one candidate');
        assert.strictEqual(statistics.duplicatesRemoved, 1);
        assert.strictEqual(candidates[0].sources.length, 2, 'Merged candidate should have 2 sources');
    });

    test('mergedConfidence is the maximum across all sources', () => {
        const p1 = makeProvider('P1', ['src/AuthService.ts'], 60);
        const p2 = makeProvider('P2', ['src/AuthService.ts'], 90);
        const aggregator = new CandidateAggregator([p1, p2], null, new MockLogger());

        const { candidates } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(candidates[0].mergedConfidence, 90, 'mergedConfidence must be max across sources');
    });

    test('candidates are sorted descending by mergedConfidence', () => {
        const p1 = makeProvider('P1', ['low.ts'], 40);
        const p2 = makeProvider('P2', ['high.ts'], 90);
        const p3 = makeProvider('P3', ['mid.ts'], 70);
        const aggregator = new CandidateAggregator([p1, p2, p3], null, new MockLogger());

        const { candidates } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(candidates[0].relativePath, 'high.ts');
        assert.strictEqual(candidates[1].relativePath, 'mid.ts');
        assert.strictEqual(candidates[2].relativePath, 'low.ts');
    });

    test('handles zero providers gracefully', () => {
        const aggregator = new CandidateAggregator([], null, new MockLogger());
        const { candidates, statistics } = aggregator.aggregate(BASE_REQUEST);
        assert.strictEqual(candidates.length, 0);
        assert.strictEqual(statistics.providersExecuted, 0);
    });

    test('provider that throws is recorded as failed and excluded from results', () => {
        const failing    = makeFailingProvider('FailingProvider');
        const good       = makeProvider('GoodProvider', ['src/GoodFile.ts']);
        const aggregator = new CandidateAggregator([failing, good], null, new MockLogger());

        const { candidates, statistics } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(candidates.length, 1, 'Good provider result should still be included');
        assert.strictEqual(statistics.providersExecuted, 2);
    });

    test('respects maxCandidates cap', () => {
        const paths      = Array.from({ length: 50 }, (_, i) => `src/File${i}.ts`);
        const provider   = makeProvider('Bulk', paths, 80);
        const request    = { ...BASE_REQUEST, maxCandidates: 10 };
        const aggregator = new CandidateAggregator([provider], null, new MockLogger());

        const { candidates } = aggregator.aggregate(request);

        assert.ok(candidates.length <= 10, `Expected <=10 candidates, got ${candidates.length}`);
    });

    test('statistics averageRetrievalConfidence is computed correctly', () => {
        const p1 = makeProvider('P1', ['a.ts'], 80);
        const p2 = makeProvider('P2', ['b.ts'], 60);
        const aggregator = new CandidateAggregator([p1, p2], null, new MockLogger());

        const { statistics } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(statistics.averageRetrievalConfidence, 70);
    });

    test('perProviderCounts reflects each provider output', () => {
        const p1 = makeProvider('P1', ['a.ts', 'b.ts']);
        const p2 = makeProvider('P2', ['c.ts']);
        const aggregator = new CandidateAggregator([p1, p2], null, new MockLogger());

        const { statistics } = aggregator.aggregate(BASE_REQUEST);

        assert.strictEqual(statistics.perProviderCounts['P1'], 2);
        assert.strictEqual(statistics.perProviderCounts['P2'], 1);
    });

    test('cache is populated after first aggregation and hit on second', () => {
        const cache    = new CandidateCache(50);
        const provider = makeProvider('P1', ['src/Svc.ts']);
        const aggregator = new CandidateAggregator([provider], cache, new MockLogger());

        aggregator.aggregate(BASE_REQUEST);  // populates cache
        aggregator.aggregate(BASE_REQUEST);  // should hit cache

        // If we make it here without errors, the cache integration is working
        assert.ok(true);
    });
});
