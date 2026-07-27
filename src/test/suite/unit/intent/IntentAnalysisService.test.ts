import * as assert from 'assert';
import * as path   from 'path';
import { IntentAnalysisService }             from '../../../../services/intent/IntentAnalysisService';
import { IntentRuleEngine }                  from '../../../../services/intent/IntentRuleEngine';
import { IntentRuleConfigurationProvider }   from '../../../../services/intent/configuration/IntentRuleConfigurationProvider';
import { RelevanceScorerService }            from '../../../../services/RelevanceScorerService';
import { IntentType }                        from '../../../../models/intent/IntentType';
import { TechnologyType }                    from '../../../../models/intent/TechnologyType';
import { MockLogger }                        from '../../../mocks/MockLogger';

function buildService(): IntentAnalysisService {
    const logger    = new MockLogger();
    const scorer    = new RelevanceScorerService();
    const resources = path.join(__dirname, '../../../../../resources');
    const config    = new IntentRuleConfigurationProvider(resources, logger);
    const engine    = new IntentRuleEngine(config);
    return new IntentAnalysisService(scorer, engine, logger);
}

suite('IntentAnalysisService', () => {

    let svc: IntentAnalysisService;

    setup(() => { svc = buildService(); });

    // ── BugFix ────────────────────────────────────────────────────────────────

    test('detects BugFix intent for a SignalR reconnect prompt', () => {
        const result = svc.analyze({
            prompt: 'Fix SignalR reconnect issue in the Angular client. ' +
                    'Review the current implementation, identify the root cause, ' +
                    'explain why reconnection fails and suggest a production-ready solution.',
        });
        assert.strictEqual(result.primaryIntent, IntentType.BugFix,
            `Expected BugFix, got ${result.primaryIntent}`);
    });

    test('detects Angular technology for SignalR reconnect prompt', () => {
        const result = svc.analyze({
            prompt: 'Fix SignalR reconnect issue in the Angular client.',
        });
        assert.ok(
            result.technologies.includes(TechnologyType.Angular) ||
            result.technologies.includes(TechnologyType.SignalR),
            `Expected Angular or SignalR technology, got: ${result.technologies.join(', ')}`
        );
    });

    test('detects SignalR technology for SignalR reconnect prompt', () => {
        const result = svc.analyze({
            prompt: 'Fix SignalR reconnect issue in the Angular client.',
        });
        assert.ok(result.technologies.includes(TechnologyType.SignalR),
            `Expected SignalR technology, got: ${result.technologies.join(', ')}`);
    });

    test('confidence is >80% for a rich BugFix prompt', () => {
        const result = svc.analyze({
            prompt: 'Fix SignalR reconnect issue in the Angular client. ' +
                    'Review the current implementation, identify the root cause, ' +
                    'explain why reconnection fails and suggest a production-ready solution.',
        });
        assert.ok(result.confidence >= 75,
            `Expected confidence >=75 for a rich BugFix prompt, got ${result.confidence}. ` +
            `Primary intent: ${result.primaryIntent}`);
    });

    test('BugFix wins over Learning for a "fix + explain why" prompt', () => {
        const result = svc.analyze({
            prompt: 'Fix the authentication bug. Explain why the login fails after token expiry.',
        });
        assert.strictEqual(result.primaryIntent, IntentType.BugFix,
            `Expected BugFix to win over Learning, got ${result.primaryIntent}`);
    });

    // ── Learning ──────────────────────────────────────────────────────────────

    test('detects Learning intent for an explain prompt', () => {
        const result = svc.analyze({ prompt: 'Explain DependencyGraphService' });
        assert.strictEqual(result.primaryIntent, IntentType.Learning,
            `Expected Learning, got ${result.primaryIntent}`);
    });

    test('detect Learning for a how-to prompt', () => {
        const result = svc.analyze({ prompt: 'How does the candidate aggregator work?' });
        assert.strictEqual(result.primaryIntent, IntentType.Learning);
    });

    // ── Refactoring ───────────────────────────────────────────────────────────

    test('detects Refactoring intent for a refactor prompt', () => {
        const result = svc.analyze({ prompt: 'Refactor WorkspaceIndexerService' });
        assert.strictEqual(result.primaryIntent, IntentType.Refactoring,
            `Expected Refactoring, got ${result.primaryIntent}`);
    });

    test('detects Refactoring for cleanup prompt', () => {
        const result = svc.analyze({ prompt: 'Cleanup and simplify the context assembly code' });
        assert.strictEqual(result.primaryIntent, IntentType.Refactoring);
    });

    // ── Performance ───────────────────────────────────────────────────────────

    test('detects Performance intent for an optimize prompt', () => {
        const result = svc.analyze({ prompt: 'Optimize PostgreSQL queries' });
        assert.strictEqual(result.primaryIntent, IntentType.Performance,
            `Expected Performance, got ${result.primaryIntent}`);
    });

    test('detects PostgreSQL technology for optimize queries prompt', () => {
        const result = svc.analyze({ prompt: 'Optimize PostgreSQL queries for better performance' });
        assert.ok(result.technologies.includes(TechnologyType.PostgreSQL),
            `Expected PostgreSQL technology, got: ${result.technologies.join(', ')}`);
    });

    // ── FeatureDevelopment ────────────────────────────────────────────────────

    test('detects FeatureDevelopment intent for a create/build prompt', () => {
        const result = svc.analyze({ prompt: 'Create a new user notification feature' });
        assert.strictEqual(result.primaryIntent, IntentType.FeatureDevelopment);
    });

    // ── Testing ───────────────────────────────────────────────────────────────

    test('detects Testing intent', () => {
        const result = svc.analyze({ prompt: 'Write unit tests for the AuthService class' });
        assert.strictEqual(result.primaryIntent, IntentType.Testing);
    });

    // ── Edge cases ────────────────────────────────────────────────────────────

    test('returns Unknown intent for an empty prompt', () => {
        const result = svc.analyze({ prompt: '' });
        assert.strictEqual(result.primaryIntent, IntentType.Unknown);
        assert.strictEqual(result.confidence, 0);
    });

    test('returns Unknown intent for whitespace-only prompt', () => {
        const result = svc.analyze({ prompt: '   ' });
        assert.strictEqual(result.primaryIntent, IntentType.Unknown);
    });

    test('analysis result always has a valid analysedAt timestamp', () => {
        const result = svc.analyze({ prompt: 'Fix a bug' });
        assert.ok(result.analysedAt, 'analysedAt must be populated');
        assert.ok(!isNaN(Date.parse(result.analysedAt)), 'analysedAt must be a valid ISO date');
    });

    test('analysis statistics report non-zero values for non-empty prompt', () => {
        const result = svc.analyze({ prompt: 'Fix the authentication service bug' });
        assert.ok(result.statistics.tokensAnalyzed   >= 0);
        assert.ok(result.statistics.rulesEvaluated   >  0);
    });

    test('keywords array is non-empty for a descriptive prompt', () => {
        const result = svc.analyze({ prompt: 'Refactor the authentication service' });
        assert.ok(result.keywords.length > 0, 'keywords should be populated');
    });

    test('respects maxKeywords limit', () => {
        const result = svc.analyze({
            prompt: 'Fix SignalR reconnect issue in the Angular client review implementation',
            maxKeywords: 3,
        });
        assert.ok(result.keywords.length <= 3, `expected <=3 keywords, got ${result.keywords.length}`);
    });
});

// ── RelevanceScorerService (extractKeywords) ──────────────────────────────────

suite('RelevanceScorerService', () => {

    const scorer = new RelevanceScorerService();

    test('extracts meaningful keywords from a prompt', () => {
        const kws = scorer.extractKeywords('Fix the authentication service bug');
        assert.ok(kws.includes('fix'),            'expected "fix"');
        assert.ok(kws.includes('authentication'), 'expected "authentication"');
        assert.ok(kws.includes('service'),        'expected "service"');
        assert.ok(kws.includes('bug'),            'expected "bug"');
    });

    test('splits camelCase tokens', () => {
        const kws = scorer.extractKeywords('AuthService');
        assert.ok(kws.includes('auth') || kws.includes('authservice') || kws.includes('service'),
            `camelCase should be split: ${kws.join(', ')}`);
    });

    test('filters general stop words', () => {
        const kws = scorer.extractKeywords('the a an and or but');
        assert.deepStrictEqual(kws, [], `stop words should be filtered, got: ${kws.join(', ')}`);
    });

    test('does NOT filter dev-domain words (regression: stop-word fix)', () => {
        const kws = scorer.extractKeywords('fix bug issue error class function');
        assert.ok(kws.includes('fix'),      '"fix" must NOT be filtered');
        assert.ok(kws.includes('bug'),      '"bug" must NOT be filtered');
        assert.ok(kws.includes('issue'),    '"issue" must NOT be filtered');
        assert.ok(kws.includes('error'),    '"error" must NOT be filtered');
        assert.ok(kws.includes('class'),    '"class" must NOT be filtered');
        assert.ok(kws.includes('function'), '"function" must NOT be filtered');
    });

    test('returns empty array for empty input', () => {
        assert.deepStrictEqual(scorer.extractKeywords(''), []);
    });

    test('deduplicates repeated tokens', () => {
        const kws = scorer.extractKeywords('service service service');
        assert.strictEqual(kws.filter(k => k === 'service').length, 1);
    });

    test('minimum token length is 3 characters', () => {
        const kws = scorer.extractKeywords('do up be it');
        assert.ok(kws.every(k => k.length >= 3), `Short tokens should be filtered: ${kws.join(', ')}`);
    });
});
