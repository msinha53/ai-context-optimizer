import { WorkspaceFingerprint } from './WorkspaceFingerprint';
import { WorkspaceStatus }      from './WorkspaceStatus';

/**
 * In-memory record of workspace freshness managed by WorkspaceStateService.
 *
 * Kept entirely in memory; not persisted between extension restarts so that
 * the first invocation per VS Code session always performs a fresh validation.
 */
export interface WorkspaceState {
    /** Most-recently computed fingerprint, or null on first run. */
    fingerprint:      WorkspaceFingerprint | null;
    /** ISO 8601 timestamp of the last successful semantic index build, or null. */
    lastIndexBuiltAt: string | null;
    /** ISO 8601 timestamp of the last successful dependency graph build, or null. */
    lastGraphBuiltAt: string | null;
    /** ISO 8601 timestamp of the most-recent validation pass, or null. */
    lastValidatedAt:  string | null;
    /** Current freshness status. */
    status:           WorkspaceStatus;
    /** Total number of rebuilds triggered by this service in the current session. */
    refreshCount:     number;
    /** Total number of cache hits recorded in the current session. */
    cacheHitCount:    number;
}
