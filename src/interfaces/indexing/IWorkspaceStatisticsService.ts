import { WorkspaceIndex }     from '../../models/indexing/WorkspaceIndex';
import { WorkspaceStatistics } from '../../models/indexing/WorkspaceStatistics';

/**
 * Computes aggregate workspace statistics from a WorkspaceIndex.
 * All implementations must be pure (no I/O, no side effects).
 */
export interface IWorkspaceStatisticsService {
    compute(index: WorkspaceIndex): WorkspaceStatistics;
}
