/**
 * Lightweight snapshot of the workspace file-set at a point in time.
 *
 * The checksum is derived from sorted "relativePath:mtime" strings for every
 * indexed file — no file contents are read.  Computing the fingerprint from an
 * already-built index is O(n) string work with no extra I/O.
 */
export interface WorkspaceFingerprint {
    /** Absolute path of the primary workspace root folder. */
    workspaceRoot:   string;
    /** Number of files included in the checksum. */
    fileCount:       number;
    /** ISO 8601 timestamp of when this fingerprint was computed. */
    lastScanAt:      string;
    /**
     * 8-character hex hash computed with djb2 over the sorted
     * "relativePath:mtime" entries.  Detects adds, deletes, renames, and
     * last-modified-timestamp changes.
     */
    checksum:        string;
    /** Pipeline version string — forces a refresh after major upgrades. */
    pipelineVersion: string;
}
