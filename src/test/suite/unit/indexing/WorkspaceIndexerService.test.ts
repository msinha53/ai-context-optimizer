import * as assert from 'assert';
import * as path   from 'path';
import * as vscode from 'vscode';
import { WorkspaceIndexerService } from '../../../../services/indexing/WorkspaceIndexerService';
import { WorkspaceIndexStorage }   from '../../../../services/indexing/WorkspaceIndexStorage';
import { IndexedFile }             from '../../../../models/indexing/IndexedFile';
import { MockLogger }              from '../../../mocks/MockLogger';

/**
 * Tests for WorkspaceIndexerService.
 *
 * These tests run inside the VS Code extension host against the actual
 * AI Context Optimizer workspace, providing real behaviour verification
 * for indexing, symbol extraction, and exclusion logic.
 */
suite('WorkspaceIndexerService', function () {
    this.timeout(15_000);  // indexing can take a few seconds

    let indexer: WorkspaceIndexerService;
    let logger:  MockLogger;

    setup(() => {
        logger  = new MockLogger();
        indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
    });

    test('indexes TypeScript files in the workspace', async () => {
        const index   = await indexer.rebuildIndex();
        const tsFiles = index.getFiles().filter((f: IndexedFile) => f.extension === '.ts');
        assert.ok(tsFiles.length > 0, 'Expected TypeScript files to be indexed');
    });

    test('indexes JSON files in the workspace', async () => {
        const index      = await indexer.rebuildIndex();
        const jsonFiles  = index.getFiles().filter((f: IndexedFile) => f.extension === '.json');
        assert.ok(jsonFiles.length > 0, 'Expected JSON files to be indexed');
    });

    test('indexes Markdown files in the workspace', async () => {
        const index  = await indexer.rebuildIndex();
        const mdFiles = index.getFiles().filter((f: IndexedFile) => f.extension === '.md');
        assert.ok(mdFiles.length > 0, 'Expected Markdown files to be indexed');
    });

    test('excludes node_modules from the index', async () => {
        const index    = await indexer.rebuildIndex();
        const excluded = index.getFiles().filter((f: IndexedFile) => f.relativePath.includes('node_modules'));
        assert.strictEqual(excluded.length, 0, 'node_modules should not appear in the index');
    });

    test('excludes package-lock.json from the index (regression: lock file fix)', async () => {
        const index    = await indexer.rebuildIndex();
        const lockFile = index.getFiles().find((f: IndexedFile) => f.fileName === 'package-lock.json');
        assert.ok(!lockFile, 'package-lock.json should NOT appear in the index');
    });

    test('excludes yarn.lock and pnpm-lock.yaml from the index', async () => {
        const index     = await indexer.rebuildIndex();
        const lockFiles = index.getFiles().filter((f: IndexedFile) =>
            f.fileName === 'yarn.lock' || f.fileName === 'pnpm-lock.yaml'
        );
        assert.strictEqual(lockFiles.length, 0, 'Lock files must be excluded');
    });

    test('provides positive token estimates for TypeScript files', async () => {
        const index          = await indexer.rebuildIndex();
        const tsFiles        = index.getFiles().filter((f: IndexedFile) => f.extension === '.ts');
        const allHaveTokens  = tsFiles.every((f: IndexedFile) => f.estimatedTokenCount > 0);
        assert.ok(allHaveTokens, 'All TypeScript files should have a positive estimated token count');
    });

    test('extracts class and interface symbols from TypeScript files', async () => {
        const index   = await indexer.rebuildIndex();
        const classes = index.getFiles().flatMap((f: IndexedFile) => f.symbols.filter(s => s.kind === 'class'));
        assert.ok(classes.length > 0, 'Expected class symbols to be extracted');
    });

    test('extracts method symbols from TypeScript files (regression: Methods=0 fix)', async () => {
        const index   = await indexer.rebuildIndex();
        const methods = index.getFiles().flatMap((f: IndexedFile) => f.symbols.filter(s => s.kind === 'method'));
        assert.ok(methods.length > 0,
            `Expected method symbols to be extracted, got 0. ` +
            `This is a regression test for the TypeScriptParser method pattern fix.`);
    });

    test('completes indexing and marks isIndexing=false afterwards', async () => {
        const indexPromise = indexer.rebuildIndex();
        await indexPromise;
        assert.strictEqual(indexer.isIndexing(), false);
    });

    test('getIndex() returns the built index after rebuildIndex()', async () => {
        await indexer.rebuildIndex();
        const index = indexer.getIndex();
        assert.ok(index !== null, 'getIndex() should return the index after building');
        assert.ok(index!.getFiles().length > 0);
    });

    test('onIndexReady handler is called when index completes', async () => {
        let handlerCalled = false;
        indexer.onIndexReady(() => { handlerCalled = true; });
        await indexer.rebuildIndex();
        assert.ok(handlerCalled, 'onIndexReady handler must be called after build');
    });

    test('index records builtAt timestamp', async () => {
        const index = await indexer.rebuildIndex();
        assert.ok(index.builtAt, 'index.builtAt should be populated');
        assert.ok(!isNaN(Date.parse(index.builtAt)), 'builtAt must be a valid ISO date');
    });

    test('files in index have valid relative paths (no absolute paths)', async () => {
        const index    = await indexer.rebuildIndex();
        const badPaths = index.getFiles().filter((f: IndexedFile) => path.isAbsolute(f.relativePath));
        assert.strictEqual(badPaths.length, 0, 'All paths must be relative');
    });

    test('excludes out/ build output directory', async () => {
        const index    = await indexer.rebuildIndex();
        const outFiles = index.getFiles().filter((f: IndexedFile) =>
            f.relativePath.startsWith('out/') || f.relativePath.startsWith('out\\')
        );
        assert.strictEqual(outFiles.length, 0, 'out/ directory should be excluded');
    });

    test('second buildIndex() call returns cached index without re-scanning', async () => {
        const first  = await indexer.buildIndex();
        const second = await indexer.buildIndex();
        assert.strictEqual(first, second, 'buildIndex() should return the same cached index on second call');
    });
});


/**
 * Tests for WorkspaceIndexerService.
 *
 * These tests run inside the VS Code extension host against the actual
 * AI Context Optimizer workspace, providing real behaviour verification
 * for indexing, symbol extraction, and exclusion logic.
 */
suite('WorkspaceIndexerService', function () {
    this.timeout(15_000);  // indexing can take a few seconds

    let indexer: WorkspaceIndexerService;
    let logger:  MockLogger;

    setup(() => {
        logger  = new MockLogger();
        indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
    });

    test('indexes TypeScript files in the workspace', async () => {
        const index = await indexer.rebuildIndex();
        const tsFiles = index.getFiles().filter((f: IndexedFile) => f.extension === '.ts');
        assert.ok(tsFiles.length > 0, 'Expected TypeScript files to be indexed');
    });

    test('indexes JSON files in the workspace', async () => {
        const index = await indexer.rebuildIndex();
        const jsonFiles = index.getFiles().filter((f: IndexedFile) => f.extension === '.json');
        assert.ok(jsonFiles.length > 0, 'Expected JSON files to be indexed');
    });

    test('indexes Markdown files in the workspace', async () => {
        const index = await indexer.rebuildIndex();
        const mdFiles = index.getFiles().filter((f: IndexedFile) => f.extension === '.md');
        assert.ok(mdFiles.length > 0, 'Expected Markdown files to be indexed');
    });

    test('excludes node_modules from the index', async () => {
        const index = await indexer.rebuildIndex();
        const excluded = index.getFiles().filter((f: IndexedFile) => f.relativePath.includes('node_modules'));
        assert.strictEqual(excluded.length, 0, 'node_modules should not appear in the index');
    });

    test('excludes package-lock.json from the index (regression: lock file fix)', async () => {
        const index = await indexer.rebuildIndex();
        const lockFile = index.getFiles().find(f => f.fileName === 'package-lock.json');
        assert.ok(!lockFile, 'package-lock.json should NOT appear in the index');
    });

    test('excludes yarn.lock and pnpm-lock.yaml from the index', async () => {
        const index = await indexer.rebuildIndex();
        const lockFiles = index.getFiles().filter((f: IndexedFile) =>
            f.fileName === 'yarn.lock' || f.fileName === 'pnpm-lock.yaml'
        );
        assert.strictEqual(lockFiles.length, 0, 'Lock files must be excluded');
    });

    test('provides positive token estimates for TypeScript files', async () => {
        const index   = await indexer.rebuildIndex();
        const tsFiles = index.getFiles().filter((f: IndexedFile) => f.extension === '.ts');
        const allHaveTokens = tsFiles.every(f => f.estimatedTokenCount > 0);
        assert.ok(allHaveTokens, 'All TypeScript files should have a positive estimated token count');
    });

    test('extracts class and interface symbols from TypeScript files', async () => {
        const index   = await indexer.rebuildIndex();
        const classes = index.getFiles().flatMap((f: IndexedFile) => f.symbols.filter(s => s.kind === 'class'));
        assert.ok(classes.length > 0, 'Expected class symbols to be extracted');
    });

    test('extracts method symbols from TypeScript files (regression: Methods=0 fix)', async () => {
        const index   = await indexer.rebuildIndex();
        const methods = index.getFiles().flatMap((f: IndexedFile) => f.symbols.filter(s => s.kind === 'method'));
        assert.ok(methods.length > 0,
            `Expected method symbols to be extracted, got 0. ` +
            `This is a regression test for the TypeScriptParser method pattern fix.`);
    });

    test('completes indexing and marks isIndexing=false afterwards', async () => {
        const indexPromise = indexer.rebuildIndex();
        await indexPromise;
        assert.strictEqual(indexer.isIndexing(), false);
    });

    test('getIndex() returns the built index after rebuildIndex()', async () => {
        await indexer.rebuildIndex();
        const index = indexer.getIndex();
        assert.ok(index !== null, 'getIndex() should return the index after building');
        assert.ok(index!.getFiles().length > 0);
    });

    test('onIndexReady handler is called when index completes', async () => {
        let handlerCalled = false;
        indexer.onIndexReady(() => { handlerCalled = true; });
        await indexer.rebuildIndex();
        assert.ok(handlerCalled, 'onIndexReady handler must be called after build');
    });

    test('index records builtAt timestamp', async () => {
        const index = await indexer.rebuildIndex();
        assert.ok(index.builtAt, 'index.builtAt should be populated');
        assert.ok(!isNaN(Date.parse(index.builtAt)), 'builtAt must be a valid ISO date');
    });

    test('files in index have valid relative paths (no absolute paths)', async () => {
        const index = await indexer.rebuildIndex();
        const badPaths = index.getFiles().filter((f: IndexedFile) => path.isAbsolute(f.relativePath));
        assert.strictEqual(badPaths.length, 0, 'All paths must be relative');
    });

    test('excludes out/ build output directory', async () => {
        const index = await indexer.rebuildIndex();
        const outFiles = index.getFiles().filter((f: IndexedFile) => f.relativePath.startsWith('out/') || f.relativePath.startsWith('out\\'));
        assert.strictEqual(outFiles.length, 0, 'out/ directory should be excluded');
    });

    test('second buildIndex() call returns cached index without re-scanning', async () => {
        const first  = await indexer.buildIndex();
        const second = await indexer.buildIndex();
        assert.strictEqual(first, second, 'buildIndex() should return the same cached index on second call');
    });
});

// ── RC3.4.2.1 – Workspace Pollution Fix regression tests ─────────────────────

/**
 * Regression tests verifying the workspace pollution fix:
 * - Files from outside workspace roots are never indexed
 * - Boilerplate files (CHANGELOG.md, README.md, LICENSE) are excluded
 * - New directory exclusions (.vscode-test, .github, .cache, .history) apply
 * - VS Code extension packages (.vsix) are excluded
 */
suite('WorkspaceIndexerService – Workspace Pollution Fix (RC3.4.2.1)', function () {
    this.timeout(15_000);

    let indexer: WorkspaceIndexerService;
    let logger:  MockLogger;

    setup(() => {
        logger  = new MockLogger();
        indexer = new WorkspaceIndexerService(new WorkspaceIndexStorage(), logger);
    });

    // ── Workspace boundary ────────────────────────────────────────────────────

    test('all indexed files are inside a workspace folder (boundary check)', async () => {
        const index            = await indexer.rebuildIndex();
        const workspaceFolders = vscode.workspace.workspaceFolders ?? [];
        if (workspaceFolders.length === 0) { return; }

        const roots = workspaceFolders.map(f =>
            (path.normalize(f.uri.fsPath) + path.sep).toLowerCase()
        );
        const outside = index.getFiles().filter((f: IndexedFile) => {
            const normalized = path.normalize(f.absolutePath).toLowerCase();
            return !roots.some(r => normalized.startsWith(r));
        });
        assert.strictEqual(outside.length, 0,
            `Files outside workspace roots must not be indexed. ` +
            `Found: ${outside.map((f: IndexedFile) => f.absolutePath).join(', ')}`);
    });

    test('no VS Code installation files appear in the index (boundary check)', async () => {
        const index     = await indexer.rebuildIndex();
        const polluted  = index.getFiles().filter((f: IndexedFile) =>
            f.absolutePath.includes('Microsoft VS Code') ||
            f.absolutePath.toLowerCase().includes('program files') ||
            f.absolutePath.toLowerCase().includes('appdata') && f.absolutePath.includes('extensions')
        );
        assert.strictEqual(polluted.length, 0,
            `VS Code installation files must not be indexed. ` +
            `Found: ${polluted.map((f: IndexedFile) => f.absolutePath).join(', ')}`);
    });

    // ── Boilerplate file exclusions ───────────────────────────────────────────

    test('excludes CHANGELOG.md from the index (regression: workspace pollution)', async () => {
        const index     = await indexer.rebuildIndex();
        const changelog = index.getFiles().find((f: IndexedFile) => f.fileName === 'CHANGELOG.md');
        assert.ok(!changelog, 'CHANGELOG.md must not appear in the index');
    });

    test('excludes README.md from the index (regression: workspace pollution)', async () => {
        const index  = await indexer.rebuildIndex();
        const readme = index.getFiles().find((f: IndexedFile) => f.fileName === 'README.md');
        assert.ok(!readme, 'README.md must not appear in the index');
    });

    test('excludes LICENSE and LICENSE.txt from the index', async () => {
        const index    = await indexer.rebuildIndex();
        const licenses = index.getFiles().filter((f: IndexedFile) =>
            f.fileName === 'LICENSE' || f.fileName === 'LICENSE.txt'
        );
        assert.strictEqual(licenses.length, 0, 'LICENSE files must not appear in the index');
    });

    // ── Extension package exclusions ──────────────────────────────────────────

    test('excludes .vsix extension packages', async () => {
        const index     = await indexer.rebuildIndex();
        const vsixFiles = index.getFiles().filter((f: IndexedFile) => f.extension === '.vsix');
        assert.strictEqual(vsixFiles.length, 0, '.vsix packages must not appear in the index');
    });

    // ── Directory exclusions ──────────────────────────────────────────────────

    test('excludes .vscode-test directory (regression: workspace pollution)', async () => {
        const index    = await indexer.rebuildIndex();
        const polluted = index.getFiles().filter((f: IndexedFile) =>
            f.relativePath.includes('.vscode-test')
        );
        assert.strictEqual(polluted.length, 0, '.vscode-test files must not appear in the index');
    });

    test('excludes .vscode directory from the index', async () => {
        const index    = await indexer.rebuildIndex();
        const polluted = index.getFiles().filter((f: IndexedFile) =>
            f.relativePath.startsWith('.vscode/') || f.relativePath.startsWith('.vscode\\')
        );
        assert.strictEqual(polluted.length, 0, '.vscode files must not appear in the index');
    });

    test('excludes .github directory from the index', async () => {
        const index    = await indexer.rebuildIndex();
        const polluted = index.getFiles().filter((f: IndexedFile) =>
            f.relativePath.startsWith('.github/') || f.relativePath.startsWith('.github\\')
        );
        assert.strictEqual(polluted.length, 0, '.github files must not appear in the index');
    });

    test('excludes .cache directory from the index', async () => {
        const index    = await indexer.rebuildIndex();
        const polluted = index.getFiles().filter((f: IndexedFile) =>
            f.relativePath.includes('.cache/')  || f.relativePath.includes('.cache\\')
        );
        assert.strictEqual(polluted.length, 0, '.cache files must not appear in the index');
    });

    // ── Logging ───────────────────────────────────────────────────────────────

    test('logs discovery summary with indexed and skip counts', async () => {
        await indexer.rebuildIndex();
        const infoMsgs     = logger.getMessages('info');
        const discoveryLog = infoMsgs.find(m => m.includes('Discovery complete') && m.includes('to index'));
        assert.ok(discoveryLog,
            `Expected a discovery-summary log. Info messages: ${infoMsgs.join(' | ')}`);
    });

    test('logs index-complete summary with Indexed: and Skipped: sections', async () => {
        await indexer.rebuildIndex();
        const infoMsgs      = logger.getMessages('info');
        const completionLog = infoMsgs.find(m =>
            m.includes('Index complete') && m.includes('Indexed:') && m.includes('Skipped:')
        );
        assert.ok(completionLog,
            `Expected an index-complete summary with Indexed/Skipped counts. Info messages: ${infoMsgs.join(' | ')}`);
    });
});
