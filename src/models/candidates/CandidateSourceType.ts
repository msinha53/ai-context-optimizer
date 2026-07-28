/**
 * Identifies which retrieval strategy produced a candidate.
 *
 * A single Candidate can carry multiple sources when more than one provider
 * independently returned the same file — evidence the file is highly relevant.
 */
export enum CandidateSourceType {
    Keyword       = 'Keyword',
    Semantic      = 'Semantic',
    Dependency    = 'Dependency',
    FileName      = 'FileName',
    Configuration = 'Configuration',
    Namespace     = 'Namespace',
    Class         = 'Class',
    Interface     = 'Interface',
    Method        = 'Method',
    Folder        = 'Folder',
    Recent        = 'Recent',
    Custom        = 'Custom',
}
