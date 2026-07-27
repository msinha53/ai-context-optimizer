import { WorkspaceFingerprint } from './WorkspaceFingerprint';
import { WorkspaceStatus }      from './WorkspaceStatus';

/**
 * Produced by IWorkspaceStateService.validateWorkspace().
 *
 * Captures the full outcome of a single lightweight validation pass so that
 * callers can decide whether to rebuild the index / graph and record telemetry
 * to the dashboard without performing any additional workspace scans.
 */
export interface WorkspaceValidationSummary {
    /** Overall freshness determination. */
    status:               WorkspaceStatus;
    /** True when the workspace file-set or modification times have changed. */
    changed:              boolean;
    /** True when the stored fingerprint matched and no rebuild is required. */
    cacheHit:             boolean;
    /** Wall-clock duration of the validation scan in milliseconds. */
    validationMs:         number;
    /** True when the semantic index is absent or the workspace has changed. */
    indexStale:           boolean;
    /** True when the dependency graph is absent or the index is stale. */
    graphStale:           boolean;
    /** ISO 8601 timestamp of this validation. */
    validatedAt:          string;
    /** Fingerprint stored before this validation (null on first run). */
    previousFingerprint:  WorkspaceFingerprint | null;
    /** Freshly computed fingerprint produced by this validation. */
    currentFingerprint:   WorkspaceFingerprint;
}
