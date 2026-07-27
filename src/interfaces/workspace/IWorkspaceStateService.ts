import { WorkspaceIndex }            from '../../models/indexing/WorkspaceIndex';
import { WorkspaceStatus }           from '../../models/workspace/WorkspaceStatus';
import { WorkspaceState }            from '../../models/workspace/WorkspaceState';
import { WorkspaceValidationSummary } from '../../models/workspace/WorkspaceValidationSummary';

/**
 * Tracks workspace freshness and decides whether the semantic index and
 * dependency graph need to be rebuilt before executing the AI pipeline.
 *
 * Responsibilities:
 * - Compute a lightweight workspace fingerprint (file paths + mtimes, no content reads).
 * - Compare the current fingerprint against the last-known fingerprint.
 * - Expose stale-ness flags consumed by GenerateCopilotPromptCommand.
 * - Record build timestamps so the dashboard can show "Last Indexed" / "Last Graph".
 *
 * Constraints:
 * - MUST NOT read file contents.
 * - MUST NOT trigger indexing or graph builds.
 * - MUST NOT access WorkspaceIndexStorage directly.
 * - Validation must be lightweight (target <500ms for typical workspaces).
 */
export interface IWorkspaceStateService {

    // ── Validation ────────────────────────────────────────────────────────────

    /**
     * Scans the workspace for current file paths and modification times,
     * computes a fingerprint, and compares it against the stored fingerprint.
     *
     * Returns a WorkspaceValidationSummary that includes:
     * - whether the workspace has changed,
     * - whether the index and graph are stale,
     * - wall-clock validation duration.
     *
     * Does NOT read file contents.  Uses vscode.workspace.findFiles() and
     * vscode.workspace.fs.stat() only.
     */
    validateWorkspace(): Promise<WorkspaceValidationSummary>;

    // ── Stale-ness flags ──────────────────────────────────────────────────────

    /**
     * Returns true when the semantic index is absent or the last validation
     * detected a workspace change.
     */
    isSemanticIndexStale(): boolean;

    /**
     * Returns true when the dependency graph is absent or the semantic index
     * is stale (graph must be rebuilt whenever the index is rebuilt).
     */
    isDependencyGraphStale(): boolean;

    // ── State updates ─────────────────────────────────────────────────────────

    /**
     * Persists the workspace fingerprint and index build timestamp after a
     * successful index (re)build.  Must be called immediately after
     * IWorkspaceIndexerService.buildIndex() / rebuildIndex() resolves.
     */
    updateAfterIndexBuild(index: WorkspaceIndex): void;

    /**
     * Persists the graph build timestamp after a successful graph (re)build.
     * Must be called immediately after IDependencyGraphService resolves.
     */
    updateAfterGraphBuild(graphBuiltAt: string): void;

    // ── Status queries ────────────────────────────────────────────────────────

    /** Returns the current freshness status. */
    getWorkspaceStatus(): WorkspaceStatus;

    /** Returns a snapshot of the full workspace state (safe to spread / serialise). */
    getState(): WorkspaceState;
}
