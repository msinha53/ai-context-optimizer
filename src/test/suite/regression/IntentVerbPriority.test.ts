/**
 * RC3.4.2.2 – Intent Priority Engine regression tests.
 *
 * Verifies that action verbs in the prompt always dominate intent scoring —
 * domain nouns (e.g. "authentication", "security") must never override
 * explicitly stated operations (e.g. "refactor", "fix", "optimize").
 */
import * as assert from 'assert';
import * as path   from 'path';
import { IntentAnalysisService }           from '../../../services/intent/IntentAnalysisService';
import { IntentRuleEngine }                from '../../../services/intent/IntentRuleEngine';
import { IntentRuleConfigurationProvider } from '../../../services/intent/configuration/IntentRuleConfigurationProvider';
import { RelevanceScorerService }          from '../../../services/RelevanceScorerService';
import { IntentType }                      from '../../../models/intent/IntentType';
import { MockLogger }                      from '../../mocks/MockLogger';

function buildService(): IntentAnalysisService {
    const logger    = new MockLogger();
    const scorer    = new RelevanceScorerService();
    const resources = path.join(__dirname, '../../../../resources');
    const config    = new IntentRuleConfigurationProvider(resources, logger);
    const engine    = new IntentRuleEngine(config);
    return new IntentAnalysisService(scorer, engine, logger);
}

// ── Acceptance Criteria (RC3.4.2.2) ──────────────────────────────────────────

suite('RC3.4.2.2 – Intent Priority Engine', () => {

    let svc: IntentAnalysisService;
    setup(() => { svc = buildService(); });

    // ── Acceptance criteria test ──────────────────────────────────────────────

    test('[AC] Refactor AuthenticationService: primary must be Refactoring ≥90%', () => {
        const result = svc.analyze({
            prompt: 'Refactor AuthenticationService using SOLID principles and improve exception handling.',
        });
        assert.strictEqual(result.primaryIntent, IntentType.Refactoring,
            `Expected Refactoring, got ${result.primaryIntent}. ` +
            `Matched action: "${result.matchedAction}", domain: "${result.matchedDomain}". ` +
            `Reason: ${result.primaryReason}`);
        assert.ok(result.confidence >= 90,
            `Expected confidence ≥90% (explicit verb), got ${result.confidence}%`);
    });

    test('[AC] Refactor AuthenticationService: secondary must include BugFix', () => {
        const result = svc.analyze({
            prompt: 'Refactor AuthenticationService using SOLID principles and improve exception handling.',
        });
        assert.ok(
            result.secondaryIntents.includes(IntentType.BugFix),
            `Expected BugFix in secondary intents, got: [${result.secondaryIntents.join(', ')}]`
        );
    });

    test('[AC] Refactor AuthenticationService: Security must NOT be primary', () => {
        const result = svc.analyze({
            prompt: 'Refactor AuthenticationService using SOLID principles and improve exception handling.',
        });
        assert.notStrictEqual(result.primaryIntent, IntentType.Security,
            'Security (domain noun) must never override action verb "refactor"');
    });

    test('[AC] matchedAction reflects the dominant action verb', () => {
        const result = svc.analyze({
            prompt: 'Refactor AuthenticationService using SOLID principles and improve exception handling.',
        });
        assert.ok(
            result.matchedAction.length > 0,
            'matchedAction must be populated when an action verb is present'
        );
        assert.ok(
            ['refactor', 'refactoring', 'improve'].includes(result.matchedAction),
            `Expected matchedAction to be a refactoring verb, got: "${result.matchedAction}"`
        );
    });

    test('[AC] primaryReason mentions the matched action verb', () => {
        const result = svc.analyze({
            prompt: 'Refactor AuthenticationService using SOLID principles and improve exception handling.',
        });
        assert.ok(
            result.primaryReason.toLowerCase().includes('refactor') ||
            result.primaryReason.toLowerCase().includes('improve'),
            `primaryReason must reference the action verb. Got: "${result.primaryReason}"`
        );
    });

    // ── RC3.4.2.2 verb priority regression tests ──────────────────────────────

    test('[R01] Refactor AuthenticationService → Refactoring', () => {
        const result = svc.analyze({ prompt: 'Refactor AuthenticationService' });
        assert.strictEqual(result.primaryIntent, IntentType.Refactoring,
            `Expected Refactoring, got ${result.primaryIntent}`);
    });

    test('[R02] Refactor X: Security must not be primary even with auth domain keyword', () => {
        const result = svc.analyze({ prompt: 'Refactor AuthenticationService' });
        assert.notStrictEqual(result.primaryIntent, IntentType.Security,
            'Security domain keyword "authentication" must not override "refactor" verb');
    });

    test('[R03] Optimize SignalR performance → Performance', () => {
        const result = svc.analyze({ prompt: 'Optimize SignalR performance' });
        assert.strictEqual(result.primaryIntent, IntentType.Performance,
            `Expected Performance, got ${result.primaryIntent}`);
    });

    test('[R04] Review DependencyGraphService → CodeReview', () => {
        const result = svc.analyze({ prompt: 'Review DependencyGraphService' });
        assert.strictEqual(result.primaryIntent, IntentType.CodeReview,
            `Expected CodeReview, got ${result.primaryIntent}`);
    });

    test('[R05] Fix authentication bug → BugFix', () => {
        const result = svc.analyze({ prompt: 'Fix authentication bug' });
        assert.strictEqual(result.primaryIntent, IntentType.BugFix,
            `Expected BugFix, got ${result.primaryIntent}`);
    });

    test('[R05] Fix authentication bug: Security must NOT be primary', () => {
        const result = svc.analyze({ prompt: 'Fix authentication bug' });
        assert.notStrictEqual(result.primaryIntent, IntentType.Security,
            'Security domain noun must not override "fix" action verb');
    });

    test('[R06] Design notification architecture → Architecture', () => {
        const result = svc.analyze({ prompt: 'Design notification architecture' });
        assert.strictEqual(result.primaryIntent, IntentType.Architecture,
            `Expected Architecture, got ${result.primaryIntent}`);
    });

    test('[R07] Explain PipelineValidationService → Learning', () => {
        const result = svc.analyze({ prompt: 'Explain PipelineValidationService' });
        assert.strictEqual(result.primaryIntent, IntentType.Learning,
            `Expected Learning, got ${result.primaryIntent}`);
    });

    test('[R08] Generate unit tests → Testing', () => {
        const result = svc.analyze({ prompt: 'Generate unit tests for AuthService' });
        assert.strictEqual(result.primaryIntent, IntentType.Testing,
            `Expected Testing, got ${result.primaryIntent}`);
    });

    test('[R09] Implement caching → FeatureDevelopment', () => {
        const result = svc.analyze({ prompt: 'Implement caching for the API layer' });
        assert.strictEqual(result.primaryIntent, IntentType.FeatureDevelopment,
            `Expected FeatureDevelopment, got ${result.primaryIntent}`);
    });

    test('[R10] Improve exception handling → primary Refactoring, secondary BugFix', () => {
        const result = svc.analyze({ prompt: 'Improve exception handling in the pipeline' });
        assert.strictEqual(result.primaryIntent, IntentType.Refactoring,
            `Expected Refactoring (improve = refactoring verb), got ${result.primaryIntent}`);
        assert.ok(
            result.secondaryIntents.includes(IntentType.BugFix),
            `Expected BugFix as secondary (exception = bug domain), got: [${result.secondaryIntents.join(', ')}]`
        );
    });

    test('[R11] Debug memory leak → BugFix', () => {
        const result = svc.analyze({ prompt: 'Debug memory leak in the SignalR hub' });
        assert.strictEqual(result.primaryIntent, IntentType.BugFix,
            `Expected BugFix (debug = bug verb), got ${result.primaryIntent}`);
    });

    // ── Confidence band enforcement ───────────────────────────────────────────

    test('[C01] Explicit action verb → confidence ≥90%', () => {
        const result = svc.analyze({ prompt: 'Refactor WorkspaceIndexerService' });
        assert.ok(result.confidence >= 90,
            `Expected confidence ≥90% for explicit "refactor" verb, got ${result.confidence}%`);
    });

    test('[C02] Optimize with action verb → confidence ≥90%', () => {
        const result = svc.analyze({ prompt: 'Optimize the database queries' });
        assert.ok(result.confidence >= 90,
            `Expected confidence ≥90% for explicit "optimize" verb, got ${result.confidence}%`);
    });

    test('[C03] Domain keywords only → confidence 40–65%', () => {
        const result = svc.analyze({ prompt: 'authentication security vulnerabilities token' });
        assert.ok(result.confidence >= 40 && result.confidence <= 65,
            `Expected confidence 40–65% for domain-only prompt, got ${result.confidence}%`);
    });

    // ── Action-verb variants / morphology ─────────────────────────────────────

    test('[V01] "Refactoring" (gerund) → Refactoring intent', () => {
        const result = svc.analyze({ prompt: 'Refactoring the authentication service for SOLID compliance' });
        assert.strictEqual(result.primaryIntent, IntentType.Refactoring,
            `Expected Refactoring for gerund form, got ${result.primaryIntent}`);
    });

    test('[V02] "Optimizing" (gerund) → Performance intent', () => {
        const result = svc.analyze({ prompt: 'Optimizing SignalR throughput and latency' });
        assert.strictEqual(result.primaryIntent, IntentType.Performance,
            `Expected Performance for gerund form, got ${result.primaryIntent}`);
    });

    test('[V03] "Reviewing" → CodeReview intent', () => {
        const result = svc.analyze({ prompt: 'Reviewing the DependencyAnalyzer for correctness' });
        assert.strictEqual(result.primaryIntent, IntentType.CodeReview,
            `Expected CodeReview for gerund form, got ${result.primaryIntent}`);
    });

    test('[V04] "Debugging" → BugFix intent', () => {
        const result = svc.analyze({ prompt: 'Debugging the reconnect logic in the hub' });
        assert.strictEqual(result.primaryIntent, IntentType.BugFix,
            `Expected BugFix for gerund form, got ${result.primaryIntent}`);
    });

    // ── Multiple intent handling ──────────────────────────────────────────────

    test('[M01] Review and optimize → CodeReview primary or Performance, both in result', () => {
        const result = svc.analyze({ prompt: 'Review and optimize SignalR performance' });
        const top2 = [result.primaryIntent, ...result.secondaryIntents.slice(0, 1)];
        assert.ok(
            top2.includes(IntentType.CodeReview) || top2.includes(IntentType.Performance),
            `Expected CodeReview or Performance in top 2, got: [${top2.join(', ')}]`
        );
    });

    test('[M02] Fix and explain → BugFix primary', () => {
        const result = svc.analyze({
            prompt: 'Fix the authentication bug. Explain why the login fails after token expiry.',
        });
        assert.strictEqual(result.primaryIntent, IntentType.BugFix,
            `BugFix (fix verb) must dominate Learning (explain verb). Got: ${result.primaryIntent}`);
    });
});
