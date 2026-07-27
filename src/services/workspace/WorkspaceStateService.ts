import * as vscode from 'vscode';
import * as path   from 'path';

import { IWorkspaceStateService }    from '../../interfaces/workspace/IWorkspaceStateService';
import { ILogger }                   from '../../models/ILogger';
import { WorkspaceIndex }            from '../../models/indexing/WorkspaceIndex';
import { WorkspaceFingerprint }      from '../../models/workspace/WorkspaceFingerprint';
import { WorkspaceStatus }           from '../../models/workspace/WorkspaceStatus';
import { WorkspaceState }            from '../../models/workspace/WorkspaceState';
import { WorkspaceValidationSummary } from '../../models/workspace/WorkspaceValidationSummary';

// ── Discovery configuration (mirrors WorkspaceIndexerService) ─────────────────

const SUPPORTED_GLOB = '**/*.{cs,ts,js,json,md,yml,yaml}';
const EXCLUDE_GLOB   = '**/{node_modules,bin,obj,dist,out,coverage,.git,.vscode,packages,.next,build,temp,tmp}/**';
const PIPELINE_VERSION = '3.4';

const EXCLUDED_FILENAMES = new Set([
    'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
    'npm-shrinkwrap.json', 'packages.lock.json', 'Packages.lock.json',
]);
const EXCLUDED_FILE_RE      = /\.(min|bundle|chunk)\.[jt]s$/;
const EXCLUDED_DIR_SEGMENTS = new Set([
    'node_modules', 'bin', 'obj', 'dist', 'out', 'coverage',
    '.git', '.vscode', 'packages', '.next', 'build', 'temp', 'tmp',
]);

// ── Service ───────────────────────────────────────────────────────────────────

/**
 * Tracks workspace freshness by maintaining a lightweight fingerprint of
 * the current file-set (paths + modification timestamps, no content reads).
 *
 * The service is intentionally stateless across VS Code restarts — there is no
 * persistence layer — so the first invocation per session always performs a
 * full validation scan.  Subsequent validations within the same session benefit
 * from a stored fingerprint and return within the <100ms target for cache hits.
 */
export class WorkspaceStateService implements IWorkspaceStateService {

    private _state: WorkspaceState = {
        fingerprint:      null,
        lastIndexBuiltAt: null,
        lastGraphBuiltAt: null,
        lastValidatedAt:  null,
        status:           'Unknown',
        refreshCount:     0,
        cacheHitCount:    0,
    };

    constructor(private readonly _logger: ILogger) {}

    // ── IWorkspaceStateService ────────────────────────────────────────────────

    async validateWorkspace(): Promise<WorkspaceValidationSummary> {
        const t0 = Date.now();
        this._logger.info('[WorkspaceStateService] Workspace validation started.');

        const workspaceRoot       = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
        const currentFingerprint  = await this._computeFingerprint(workspaceRoot);
        const previousFingerprint = this._state.fingerprint;

        // Compare: workspace changed if there is no previous fingerprint, if
        // the workspace root changed, or if the file-set checksum differs.
        const changed =
            !previousFingerprint ||
            previousFingerprint.workspaceRoot !== currentFingerprint.workspaceRoot ||
            previousFingerprint.checksum      !== currentFingerprint.checksum;

        const cacheHit  = !changed;
        const indexStale = changed || this._state.lastIndexBuiltAt === null;
        const graphStale = indexStale || this._state.lastGraphBuiltAt === null;
        const status: WorkspaceStatus = cacheHit ? 'Fresh' : 'RefreshRequired';

        this._state.lastValidatedAt = new Date().toISOString();
        this._state.status          = status;

        if (cacheHit) {
            this._state.cacheHitCount++;
            this._logger.info('[WorkspaceStateService] Workspace unchanged — cache hit.');
        } else {
            this._logger.info(
                '[WorkspaceStateService] Workspace changed — refresh required. ' +
                `(files: ${previousFingerprint?.fileCount ?? 'n/a'} → ${currentFingerprint.fileCount}, ` +
                `checksum: ${previousFingerprint?.checksum ?? 'none'} → ${currentFingerprint.checksum})`
            );
        }

        const validationMs = Date.now() - t0;
        this._logger.info(`[WorkspaceStateService] Workspace validation completed in ${validationMs}ms.`);

        return {
            status,
            changed,
            cacheHit,
            validationMs,
            indexStale,
            graphStale,
            validatedAt:         this._state.lastValidatedAt,
            previousFingerprint,
            currentFingerprint,
        };
    }

    isSemanticIndexStale(): boolean {
        return this._state.status !== 'Fresh' || this._state.lastIndexBuiltAt === null;
    }

    isDependencyGraphStale(): boolean {
        return this.isSemanticIndexStale() || this._state.lastGraphBuiltAt === null;
    }

    updateAfterIndexBuild(index: WorkspaceIndex): void {
        const workspaceRoot       = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
        this._state.fingerprint   = this._computeFingerprintFromIndex(index, workspaceRoot);
        this._state.lastIndexBuiltAt = index.builtAt;
        this._state.status        = 'Fresh';
        this._state.refreshCount++;
        this._logger.info(
            `[WorkspaceStateService] State updated after index build ` +
            `(checksum: ${this._state.fingerprint.checksum}, files: ${this._state.fingerprint.fileCount}).`
        );
    }

    updateAfterGraphBuild(graphBuiltAt: string): void {
        this._state.lastGraphBuiltAt = graphBuiltAt;
        this._logger.info('[WorkspaceStateService] State updated after graph build.');
    }

    getWorkspaceStatus(): WorkspaceStatus {
        return this._state.status;
    }

    getState(): WorkspaceState {
        // Return a shallow clone so callers cannot mutate internal state.
        return { ...this._state };
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    /**
     * Discovers workspace files (same globs as WorkspaceIndexerService),
     * reads each file's mtime via vscode.workspace.fs.stat(), and builds a
     * fingerprint.  All stat calls are issued in parallel for speed.
     */
    private async _computeFingerprint(workspaceRoot: string): Promise<WorkspaceFingerprint> {
        const uris     = await vscode.workspace.findFiles(SUPPORTED_GLOB, EXCLUDE_GLOB);
        const filtered = uris.filter(u => {
            const base     = path.basename(u.fsPath);
            const segments = u.fsPath.split(/[\\/]/);
            return !EXCLUDED_FILENAMES.has(base)
                && !EXCLUDED_FILE_RE.test(base)
                && !segments.some(seg => EXCLUDED_DIR_SEGMENTS.has(seg));
        });

        // Parallel stat calls — no content reads, only mtime.
        const entries = await Promise.all(
            filtered.map(async u => {
                try {
                    const rel  = vscode.workspace.asRelativePath(u, false);
                    const stat = await vscode.workspace.fs.stat(u);
                    return `${rel}:${stat.mtime}`;
                } catch {
                    // If stat fails, include the path with a sentinel mtime of 0
                    // so the file still contributes to add/delete detection.
                    return `${vscode.workspace.asRelativePath(u, false)}:0`;
                }
            })
        );

        entries.sort();
        const checksum = WorkspaceStateService._hashEntries(entries);

        return {
            workspaceRoot,
            fileCount:       filtered.length,
            lastScanAt:      new Date().toISOString(),
            checksum,
            pipelineVersion: PIPELINE_VERSION,
        };
    }

    /**
     * Computes a fingerprint directly from an already-built WorkspaceIndex.
     * O(n) string work, zero filesystem I/O.  Used immediately after a build
     * to avoid a redundant filesystem scan.
     */
    private _computeFingerprintFromIndex(
        index:         WorkspaceIndex,
        workspaceRoot: string,
    ): WorkspaceFingerprint {
        const entries  = index.getFiles()
            .map(f => `${f.relativePath}:${f.modifiedAt}`)
            .sort();
        const checksum = WorkspaceStateService._hashEntries(entries);
        return {
            workspaceRoot,
            fileCount:       entries.length,
            lastScanAt:      index.builtAt,
            checksum,
            pipelineVersion: PIPELINE_VERSION,
        };
    }

    /**
     * djb2-variant hash over an array of pre-sorted strings.
     * Returns an 8-character lower-case hex string (32-bit unsigned).
     * Not cryptographic — used only for change detection.
     */
    private static _hashEntries(entries: string[]): string {
        let h = 5381;
        for (const entry of entries) {
            for (let i = 0; i < entry.length; i++) {
                // h = h * 33 ^ charCode
                h = ((h << 5) + h) ^ entry.charCodeAt(i);
                h |= 0;   // keep it 32-bit
            }
        }
        return (h >>> 0).toString(16).padStart(8, '0');
    }
}
