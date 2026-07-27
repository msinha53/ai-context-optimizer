import { Candidate }            from '../../models/candidates/Candidate';
import { CandidateSource }      from '../../models/candidates/CandidateSource';
import { CandidateSourceType }  from '../../models/candidates/CandidateSourceType';
import { CandidateFilter }      from '../../models/candidates/CandidateFilter';
import { WorkspaceFileSummary } from '../../models/query/WorkspaceFileSummary';

/**
 * Shared utility functions used by all ICandidateProvider implementations.
 *
 * Centralising these helpers eliminates duplication across providers while
 * keeping each provider independently testable.
 */

/**
 * Constructs a Candidate from a WorkspaceFileSummary.
 * The resulting candidate has a single source entry.
 */
export function fileToCandidate(
    file:         WorkspaceFileSummary,
    providerName: string,
    sourceType:   CandidateSourceType,
    confidence:   number,
): Candidate {
    const clampedConfidence = Math.max(0, Math.min(100, Math.round(confidence)));
    const source: CandidateSource = { providerName, sourceType, confidence: clampedConfidence };
    return {
        relativePath:        file.relativePath,
        fileName:            file.fileName,
        language:            file.language,
        estimatedTokenCount: file.estimatedTokenCount,
        symbolCount:         file.symbolCount,
        lineCount:           file.lineCount,
        sources:             [source],
        mergedConfidence:    clampedConfidence,
    };
}

/**
 * Returns true when the file satisfies all constraints in `filter`.
 * An empty filter (all fields undefined) always returns true.
 */
export function passesFilter(file: WorkspaceFileSummary, filter: CandidateFilter): boolean {
    if (filter.languages && filter.languages.length > 0) {
        if (!filter.languages.includes(file.language)) { return false; }
    }

    if (filter.extensions && filter.extensions.length > 0) {
        const ext = file.extension.startsWith('.') ? file.extension : `.${file.extension}`;
        const normalised = filter.extensions.map(e => e.startsWith('.') ? e : `.${e}`);
        if (!normalised.includes(ext)) { return false; }
    }

    if (filter.folderPaths && filter.folderPaths.length > 0) {
        const lowerPath = file.relativePath.toLowerCase().replace(/\\/g, '/');
        if (!filter.folderPaths.some(fp => lowerPath.includes(fp.toLowerCase()))) {
            return false;
        }
    }

    return true;
}

/**
 * Returns confidence (0-100) for how strongly a keyword matches a filename.
 * Used by FileName-based providers.
 */
export function filenameMatchConfidence(fileName: string, keyword: string): number {
    const stem   = fileName.toLowerCase().replace(/\.[^.]+$/, '');
    const kwLow  = keyword.toLowerCase();
    if (stem === kwLow)           { return 95; }
    if (stem.startsWith(kwLow))   { return 80; }
    if (stem.endsWith(kwLow))     { return 75; }
    if (stem.includes(kwLow))     { return 65; }
    return 0;
}
