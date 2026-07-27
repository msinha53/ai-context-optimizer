import * as path from 'path';

/**
 * Central registry of workspace exclusion rules.
 *
 * ALL services that need to exclude directories, files, or paths must import
 * from here — never define their own exclusion constants.
 *
 * Sprint 3.5 — Phase 1: Centralised exclusion config.
 */

// ── Excluded directory names ──────────────────────────────────────────────────

/**
 * Names of directories that must never be traversed.
 * These are bare names (no path separators) matched against every segment
 * of a relative path.
 */
export const EXCLUDED_DIR_NAMES: ReadonlySet<string> = new Set([
    // Package managers
    'node_modules', 'packages',
    // Build / compile outputs
    'bin', 'obj', 'dist', 'out', 'build',
    // Test runners
    'coverage', '.nyc_output',
    // Version control
    '.git',
    // VS Code tooling
    '.vscode', '.vscode-test',
    // Source-control meta / caches
    '.github', '.history', '.cache',
    // Modern framework outputs
    '.next', '.angular', '.nuxt', '.svelte-kit',
    // Temp
    'temp', 'tmp',
]);

// ── Glob patterns for VS Code findFiles API ───────────────────────────────────

/**
 * VS Code `findFiles` exclude glob.  Use as the second argument to
 * `vscode.workspace.findFiles(SUPPORTED_GLOB, INDEXER_EXCLUDE_GLOB)`.
 */
export const INDEXER_EXCLUDE_GLOB: string =
    `**/{${[...EXCLUDED_DIR_NAMES].join(',')}}/**`;

/**
 * Brace-expansion exclude glob for services that use `{...}` syntax.
 * Compatible with `glob` and `minimatch` libraries.
 */
export const SCANNER_EXCLUDE_GLOB: string =
    [...EXCLUDED_DIR_NAMES].map(d => `**/${d}/**`).join(',');

// ── Excluded file names ───────────────────────────────────────────────────────

/**
 * Exact file names that must never be indexed (lock files, generated docs,
 * licence files, etc.).
 */
export const EXCLUDED_FILENAMES: ReadonlySet<string> = new Set([
    // Lock files
    'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
    'npm-shrinkwrap.json', 'packages.lock.json', 'Packages.lock.json',
    // Generated / boilerplate docs
    'CHANGELOG.md', 'README.md', 'LICENSE', 'LICENSE.txt',
]);

// ── Excluded file patterns ────────────────────────────────────────────────────

/**
 * Regular expression matched against the file name (not the full path).
 * Files whose name matches are silently excluded.
 */
export const EXCLUDED_FILE_RE: RegExp =
    /\.(min|bundle|chunk)\.[jt]s$|\.vsix$|\.vsixmanifest$|\.map$|\.d\.ts$/;

// ── Supported languages / extensions ─────────────────────────────────────────

/** File extensions the indexer can parse.  Lower-case, with leading dot. */
export const SUPPORTED_EXTENSIONS: ReadonlySet<string> = new Set([
    '.cs', '.ts', '.js', '.json', '.md', '.yml', '.yaml',
]);

/** Glob for `vscode.workspace.findFiles` to scope the initial search. */
export const SUPPORTED_GLOB = '**/*.{cs,ts,js,json,md,yml,yaml}';

// ── Path helpers ──────────────────────────────────────────────────────────────

/**
 * Returns `true` when `fsPath` (or `relativePath`) contains any excluded
 * directory segment.  Works correctly on both Windows and POSIX.
 */
export function containsExcludedSegment(filePath: string): boolean {
    const parts = filePath.replace(/\\/g, '/').split('/');
    return parts.some(p => EXCLUDED_DIR_NAMES.has(p));
}

/**
 * Returns `true` when the **file name** (not path) should be excluded,
 * based on `EXCLUDED_FILENAMES` or `EXCLUDED_FILE_RE`.
 */
export function isExcludedFileName(filePath: string): boolean {
    const base = path.basename(filePath);
    return EXCLUDED_FILENAMES.has(base) || EXCLUDED_FILE_RE.test(base);
}

/**
 * Returns `true` when a relative path should be excluded from indexing,
 * candidate generation, entity matching, and smart context.
 *
 * This is the single canonical check — prefer this over calling
 * `containsExcludedSegment` and `isExcludedFileName` separately.
 */
export function isExcludedPath(relativePath: string): boolean {
    return containsExcludedSegment(relativePath) || isExcludedFileName(relativePath);
}

/**
 * Returns `true` when `fsPath` is located inside at least one workspace root.
 * Comparison is case-insensitive on Windows, case-sensitive on other platforms.
 */
export function isInsideAnyRoot(fsPath: string, roots: readonly string[]): boolean {
    const normalized = path.normalize(fsPath);
    if (process.platform === 'win32') {
        const lower = normalized.toLowerCase();
        return roots.some(r => lower.startsWith(r.toLowerCase()));
    }
    return roots.some(r => normalized.startsWith(r));
}
