import * as assert from 'assert';
import { ContextAssemblyService }  from '../../../../services/context/ContextAssemblyService';
import { ContextAssemblyCache }    from '../../../../services/context/ContextAssemblyCache';
import { ContextRequest }          from '../../../../models/context/ContextRequest';
import { MockLogger }              from '../../../mocks/MockLogger';
import { MockWorkspaceQueryService }   from '../../../mocks/MockWorkspaceQueryService';
import { MockDependencyQueryService }  from '../../../mocks/MockDependencyQueryService';
import { makeFile, makeScoringResult, makeSampleFiles, makeContextRequest } from '../../../fixtures/SampleData';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeService(files = makeSampleFiles()): ContextAssemblyService {
    return new ContextAssemblyService(
        new MockDependencyQueryService(),
        new MockWorkspaceQueryService(files, []),
        [],   // no exporters needed for assembly tests
        new ContextAssemblyCache(),
        new MockLogger(),
    );
}

function makeRequest(
    files = makeSampleFiles(),
    maxTokens = 16_000,
): ContextRequest {
    return makeContextRequest(files, maxTokens);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('ContextAssemblyService', () => {

    test('assembles a package for a healthy request', async () => {
        const svc = makeService();
        const pkg = await svc.assemble(makeRequest());

        assert.ok(pkg, 'package must be returned');
        assert.ok(pkg.sections.length > 0, 'at least one section expected');
        assert.ok(pkg.summary.totalFilesIncluded > 0, 'at least one file expected');
    });

    test('included files match available candidates', async () => {
        const files = makeSampleFiles();
        const svc   = makeService(files);
        const pkg   = await svc.assemble(makeRequest(files));

        const totalFiles = pkg.sections.reduce((s, sec) => s + sec.files.length, 0);
        assert.ok(totalFiles <= files.length, 'cannot include more files than available');
    });

    // ── Budget enforcement ────────────────────────────────────────────────────

    test('total tokens do not exceed the available budget', async () => {
        const files      = makeSampleFiles();
        const totalCost  = files.reduce((s, f) => s + f.estimatedTokenCount, 0);
        const maxTokens  = Math.floor(totalCost / 2);  // allow only half

        const svc = makeService(files);
        const pkg = await svc.assemble(makeRequest(files, maxTokens));

        const used = pkg.sections.reduce((s, sec) => s + sec.totalTokens, 0);
        assert.ok(used <= maxTokens,
            `Token budget violated: used=${used} > budget=${maxTokens}`);
    });

    test('budget-exhausted files are tracked in statistics', async () => {
        const files     = makeSampleFiles();
        const totalCost = files.reduce((s, f) => s + f.estimatedTokenCount, 0);
        const tightBudget = 200;  // far below total

        const svc = makeService(files);
        const pkg = await svc.assemble(makeRequest(files, tightBudget));

        assert.ok(pkg.statistics.budgetExhaustedAt !== undefined,
            'budgetExhaustedAt must be set when budget is exhausted');
        assert.ok(pkg.summary.totalFilesExcluded > 0,
            'some files must be excluded when budget is tight');
    });

    // ── Deduplication ─────────────────────────────────────────────────────────

    test('no file appears in multiple sections', async () => {
        const files = makeSampleFiles();
        const svc   = makeService(files);
        const pkg   = await svc.assemble(makeRequest(files));

        const allPaths  = pkg.sections.flatMap(s => s.files.map(f => f.relativePath));
        const uniquePaths = new Set(allPaths);
        assert.strictEqual(allPaths.length, uniquePaths.size,
            'Files must not appear more than once across sections');
    });

    test('statistics.duplicatesSkipped is populated', async () => {
        const svc = makeService();
        const pkg = await svc.assemble(makeRequest());
        assert.ok(pkg.statistics.duplicatesSkipped >= 0);
    });

    // ── Section ordering ──────────────────────────────────────────────────────

    test('primary section appears before supporting sections', async () => {
        const svc = makeService();
        const pkg = await svc.assemble(makeRequest());

        const sectionTypes = pkg.sections.map(s => s.type);
        const primaryIdx   = sectionTypes.indexOf('primary');
        const supportingIdx = sectionTypes.findIndex(t => t !== 'primary');

        if (primaryIdx !== -1 && supportingIdx !== -1) {
            assert.ok(primaryIdx < supportingIdx,
                'primary section must come before supporting sections');
        }
    });

    // ── Quality score ─────────────────────────────────────────────────────────

    test('summary.qualityScore is between 0 and 100', async () => {
        const svc = makeService();
        const pkg = await svc.assemble(makeRequest());

        assert.ok(pkg.summary.qualityScore >= 0,   'qualityScore must be ≥ 0');
        assert.ok(pkg.summary.qualityScore <= 100,  'qualityScore must be ≤ 100');
    });

    test('summary.qualityScore reflects relevance of included files', async () => {
        // High-relevance files → higher score vs. low-relevance files
        const highRelevance = makeSampleFiles().map((f, i) => makeScoringResult(f, 90 - i * 2));
        const lowRelevance  = makeSampleFiles().map((f, i) => makeScoringResult(f, 20 - i));

        const files = makeSampleFiles();
        const svcHigh = makeService(files);
        const svcLow  = makeService(files);

        const reqHigh = { ...makeRequest(files), rankedCandidates: highRelevance };
        const reqLow  = { ...makeRequest(files), rankedCandidates: lowRelevance };

        const pkgHigh = await svcHigh.assemble(reqHigh);
        const pkgLow  = await svcLow.assemble(reqLow);

        assert.ok(pkgHigh.summary.qualityScore >= pkgLow.summary.qualityScore,
            `High-relevance quality (${pkgHigh.summary.qualityScore}) should be ≥ ` +
            `low-relevance quality (${pkgLow.summary.qualityScore})`);
    });

    // ── Metadata ──────────────────────────────────────────────────────────────

    test('assembledAt is a valid ISO timestamp', async () => {
        const svc = makeService();
        const pkg = await svc.assemble(makeRequest());
        assert.ok(!isNaN(Date.parse(pkg.assembledAt)), 'assembledAt must be valid ISO date');
    });

    test('elapsedMs is non-negative', async () => {
        const svc = makeService();
        const pkg = await svc.assemble(makeRequest());
        assert.ok(pkg.elapsedMs >= 0, 'elapsedMs must be ≥ 0');
    });

    test('empty candidate list yields an empty package', async () => {
        const svc = makeService([]);
        const pkg = await svc.assemble({ ...makeRequest([]), rankedCandidates: [] });
        assert.strictEqual(pkg.summary.totalFilesIncluded, 0);
    });

    test('low-relevance candidates are excluded instead of filling context with unrelated files', async () => {
        const files = makeSampleFiles();
        const svc = makeService(files);
        const rankedCandidates = files.map((f, i) => makeScoringResult(f, 11 - i, 20));

        const pkg = await svc.assemble({
            ...makeRequest(files),
            rankedCandidates,
        });

        assert.strictEqual(pkg.summary.totalFilesIncluded, 0,
            'Low-score candidates should not be included in assembled context');
        assert.ok(pkg.summary.excludedFiles.some(f => f.reason.includes('Below relevance threshold')),
            'Expected exclusion reason to mention relevance threshold');
    });
});
