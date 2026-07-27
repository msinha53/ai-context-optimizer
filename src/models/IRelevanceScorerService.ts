import { FileContent } from './FileContent';
import { DependencyMap } from './IDependencyAnalyzerService';
import { ScoredFile } from './ScoredFile';

export interface IRelevanceScorerService {
    /**
     * Tokenise prompt into meaningful keywords, stripping stop words and
     * splitting camelCase / PascalCase identifiers.
     * Exposed so ContextBuilderService can reuse keywords for path-only
     * pre-filtering before any file content is read.
     */
    extractKeywords(prompt: string): string[];

    /**
     * Score each file against the prompt using filename, path, content, and
     * graph-centrality heuristics. Returns a ScoredFile for every input file.
     */
    score(prompt: string, files: FileContent[], graph: DependencyMap): ScoredFile[];
}
