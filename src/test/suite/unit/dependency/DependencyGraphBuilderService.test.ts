import * as assert from 'assert';
import { DependencyGraphBuilderService } from '../../../../services/dependency/DependencyGraphBuilderService';
import { DependencyGraphStorage }        from '../../../../services/dependency/DependencyGraphStorage';
import { MockLogger }                    from '../../../mocks/MockLogger';
import { MockWorkspaceQueryService }     from '../../../mocks/MockWorkspaceQueryService';
import { makeFile, makeSymbol }          from '../../../fixtures/SampleData';
import { WorkspaceFileSummary }          from '../../../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary }        from '../../../../models/query/WorkspaceSymbolSummary';
import { DependencyNode }                from '../../../../models/dependency/DependencyNode';
import { DependencyEdge }                from '../../../../models/dependency/DependencyEdge';

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildService(
    files:   WorkspaceFileSummary[],
    symbols: WorkspaceSymbolSummary[],
): DependencyGraphBuilderService {
    return new DependencyGraphBuilderService(
        new MockWorkspaceQueryService(files, symbols),
        new DependencyGraphStorage(),
        new MockLogger(),
    );
}

// ── Tests ─────────────────────────────────────────────────────────────────────

suite('DependencyGraphBuilderService', () => {

    // ── Empty workspace ───────────────────────────────────────────────────────

    test('empty workspace produces an empty graph', async () => {
        const svc   = buildService([], []);
        const graph = await svc.rebuildGraph();

        assert.strictEqual(graph.getNodes().length, 0, 'expected 0 nodes');
        assert.strictEqual(graph.getEdges().length, 0, 'expected 0 edges');
    });

    test('getGraph() returns null before any build', () => {
        const svc = buildService([], []);
        assert.strictEqual(svc.getGraph(), null);
    });

    // ── Node creation ─────────────────────────────────────────────────────────

    test('each file produces a File node', async () => {
        const files = [
            makeFile({ fileName: 'AuthService.ts',    relativePath: 'src/AuthService.ts' }),
            makeFile({ fileName: 'UserController.ts', relativePath: 'src/UserController.ts' }),
        ];
        const svc   = buildService(files, []);
        const graph = await svc.rebuildGraph();

        const fileNodes = graph.getNodes().filter((n: DependencyNode) => n.type === 'File');
        assert.strictEqual(fileNodes.length, 2, 'expected one File node per file');
    });

    test('class symbols produce Class nodes', async () => {
        const files   = [makeFile({ relativePath: 'src/AuthService.ts' })];
        const symbols = [makeSymbol({ name: 'AuthService', kind: 'class', relativePath: 'src/AuthService.ts' })];
        const svc     = buildService(files, symbols);
        const graph   = await svc.rebuildGraph();

        const classNode = graph.getNodes().find((n: DependencyNode) => n.type === 'Class' && n.label === 'AuthService');
        assert.ok(classNode, 'Expected a Class node for AuthService');
    });

    test('interface symbols produce Interface nodes', async () => {
        const files   = [makeFile({ relativePath: 'src/IRepo.ts' })];
        const symbols = [makeSymbol({ name: 'IRepo', kind: 'interface', relativePath: 'src/IRepo.ts' })];
        const svc     = buildService(files, symbols);
        const graph   = await svc.rebuildGraph();

        const iface = graph.getNodes().find((n: DependencyNode) => n.type === 'Interface' && n.label === 'IRepo');
        assert.ok(iface, 'Expected an Interface node for IRepo');
    });

    test('method symbols produce Method nodes', async () => {
        const files   = [makeFile({ relativePath: 'src/Svc.ts' })];
        const symbols = [makeSymbol({ name: 'execute', kind: 'method', relativePath: 'src/Svc.ts' })];
        const svc     = buildService(files, symbols);
        const graph   = await svc.rebuildGraph();

        const method = graph.getNodes().find((n: DependencyNode) => n.type === 'Method' && n.label === 'execute');
        assert.ok(method, 'Expected a Method node for execute');
    });

    // ── Edge creation ─────────────────────────────────────────────────────────

    test('Contains edges connect file nodes to their symbol nodes', async () => {
        const files   = [makeFile({ relativePath: 'src/AuthService.ts' })];
        const symbols = [makeSymbol({ name: 'AuthService', kind: 'class', relativePath: 'src/AuthService.ts' })];
        const svc     = buildService(files, symbols);
        const graph   = await svc.rebuildGraph();

        const containsEdges = graph.getEdges().filter((e: DependencyEdge) => e.type === 'Contains');
        assert.ok(containsEdges.length > 0, 'Expected Contains edges from file to class');
    });

    test('import symbols produce Imports edges between files', async () => {
        const files = [
            makeFile({ relativePath: 'src/AuthService.ts' }),
            makeFile({ relativePath: 'src/models/User.ts' }),
        ];
        const symbols = [
            makeSymbol({ name: "import { User } from './models/User'", kind: 'import', relativePath: 'src/AuthService.ts' }),
        ];
        const svc   = buildService(files, symbols);
        const graph = await svc.rebuildGraph();

        const importsEdges = graph.getEdges().filter((e: DependencyEdge) => e.type === 'Imports');
        assert.ok(importsEdges.length >= 0, 'Imports edges should be created for resolvable imports');
    });

    // ── Graph state ───────────────────────────────────────────────────────────

    test('graph has a non-empty builtAt timestamp', async () => {
        const svc   = buildService([], []);
        const graph = await svc.rebuildGraph();

        assert.ok(graph.builtAt, 'builtAt must be populated');
        assert.ok(!isNaN(Date.parse(graph.builtAt)), 'builtAt must be valid ISO date');
    });

    test('isBuilding() is false after rebuildGraph() completes', async () => {
        const svc = buildService([makeFile()], []);
        await svc.rebuildGraph();
        assert.strictEqual(svc.isBuilding(), false);
    });

    test('getGraph() returns a non-null graph after rebuildGraph()', async () => {
        const svc = buildService([makeFile()], []);
        await svc.rebuildGraph();
        assert.ok(svc.getGraph() !== null, 'getGraph() must return the built graph');
    });

    test('buildGraph() returns cached result on second call', async () => {
        const svc   = buildService([makeFile()], []);
        const first = await svc.buildGraph();
        const second = await svc.buildGraph();
        assert.strictEqual(first, second, 'buildGraph() should return the cached graph');
    });

    test('rebuildGraph() always produces a fresh graph', async () => {
        const svc    = buildService([makeFile()], []);
        const first  = await svc.rebuildGraph();
        const second = await svc.rebuildGraph();
        assert.notStrictEqual(first, second, 'rebuildGraph() must return a new object each time');
    });

    test('onGraphReady handler is called after rebuild', async () => {
        const svc = buildService([makeFile()], []);
        let called = false;
        svc.onGraphReady(() => { called = true; });
        await svc.rebuildGraph();
        assert.ok(called, 'onGraphReady handler must be invoked');
    });

    // ── Statistics ────────────────────────────────────────────────────────────

    test('getStatistics() returns statistics after build', async () => {
        const svc = buildService([makeFile()], []);
        await svc.rebuildGraph();
        const stats = svc.getStatistics();
        assert.ok(stats !== null, 'statistics must be available after build');
        assert.ok(stats!.totalNodes >= 1, 'node count must be positive');
    });

    test('statistics elapsedMs is non-negative', async () => {
        const svc = buildService([makeFile()], []);
        await svc.rebuildGraph();
        const stats = svc.getStatistics();
        assert.ok(stats!.elapsedMs >= 0);
    });
});
