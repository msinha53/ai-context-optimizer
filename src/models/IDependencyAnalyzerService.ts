import { FileContent } from './FileContent';

/**
 * Bidirectional dependency graph keyed by absolute file paths.
 */
export interface DependencyMap {
    /** absolutePath → set of absolutePaths this file imports. */
    readonly dependencies: Map<string, Set<string>>;
    /** absolutePath → set of absolutePaths that import this file. */
    readonly dependents: Map<string, Set<string>>;
}

export interface IDependencyAnalyzerService {
    /**
     * Parse imports / require / using / include statements across all files
     * and return a bidirectional dependency map.
     */
    analyze(files: FileContent[]): DependencyMap;
}
