/**
 * Describes the freshness of the workspace relative to the last-known index.
 *
 * - `Fresh`           — fingerprint unchanged; cached index / graph are valid.
 * - `RefreshRequired` — fingerprint changed; index and/or graph must be rebuilt.
 * - `Refreshing`      — a rebuild is currently in progress.
 * - `Unknown`         — no fingerprint has been stored yet (first run).
 */
export type WorkspaceStatus = 'Fresh' | 'RefreshRequired' | 'Refreshing' | 'Unknown';
