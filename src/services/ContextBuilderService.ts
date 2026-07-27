import * as vscode from 'vscode';
import * as path from 'path';
import { IContextBuilderService, BuildProgressCallback } from '../models/IContextBuilderService';
import { ContextBuildRequest } from '../models/ContextBuildRequest';
import { ContextBuildResult } from '../models/ContextBuildResult';
import { IDependencyAnalyzerService } from '../models/IDependencyAnalyzerService';
import { IRelevanceScorerService } from '../models/IRelevanceScorerService';
import { ITokenCounterService } from '../models/ITokenCounterService';
import { ILogger } from '../models/ILogger';
import { FileContent } from '../models/FileContent';
import { ScoredFile } from '../models/ScoredFile';
import {
    EXCLUDE_GLOB,
    MAX_SCAN_FILES,
    MAX_READ_BYTES,
    BATCH_SIZE,
    BINARY_EXTENSIONS,
    getLanguage,
    getRelativePath,
} from '../utils/WorkspaceUtils';

// -- Internal types -----------------------------------------------------------

interface FileMeta {
    uri:          vscode.Uri;
    relativePath: string;
    absolutePath: string;
    language:     string;
}

/** Number of candidates per requested file to read in full (content phase). */
const CANDIDATE_MULTIPLIER = 5;

// -- Service ------------------------------------------------------------------

export class ContextBuilderService implements IContextBuilderService {
    constructor(
        private readonly dependencyAnalyzer: IDependencyAnalyzerService,
        private readonly relevanceScorer:    IRelevanceScorerService,
        private readonly tokenCounter:       ITokenCounterService,
        private readonly logger:             ILogger,
    ) {}

    async build(
        request: ContextBuildRequest,
        onProgress?: BuildProgressCallback,
        token?: vscode.CancellationToken,
    ): Promise<ContextBuildResult> {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            return this.emptyResult(request.prompt);
        }

        const rootPath = workspaceFolders[0].uri.fsPath;
        this.logger.info(`ContextBuilderService: building context for "${request.prompt}"`);

        // Phase 1: Discover file URIs (no content I/O)
        onProgress?.('Discovering files', 5);
        const uris = await vscode.workspace.findFiles('**/*', EXCLUDE_GLOB, MAX_SCAN_FILES);
        const totalFilesScanned = uris.length;
        this.checkCancellation(token);

        const metas: FileMeta[] = [];
        for (const uri of uris) {
            const abs = uri.fsPath;
            if (BINARY_EXTENSIONS.has(path.extname(abs).toLowerCase())) { continue; }
            metas.push({
                uri,
                relativePath: getRelativePath(abs, rootPath),
                absolutePath: abs,
                language:     getLanguage(abs),
            });
        }

        if (metas.length === 0) { return this.emptyResult(request.prompt); }

        // Phase 2: Path-only pre-scoring -- select candidates
        onProgress?.('Scoring by filename', 15);
        const keywords   = this.relevanceScorer.extractKeywords(request.prompt);
        const pathScored = metas
            .map(m => ({ meta: m, score: this.scoreByPath(m.relativePath, keywords) }))
            .sort((a, b) => b.score - a.score);

        const candidateCount = Math.min(
            metas.length,
            Math.max(request.maxFiles * CANDIDATE_MULTIPLIER, 50),
        );
        const candidates = pathScored.slice(0, candidateCount).map(x => x.meta);

        // Phase 3: Read content of candidates
        onProgress?.('Reading candidate files', 25);
        this.checkCancellation(token);
        const fileContents = await this.readFiles(candidates, onProgress, token);

        // Phase 4: Build dependency graph
        onProgress?.('Analysing dependencies', 60);
        this.checkCancellation(token);
        const graph = this.dependencyAnalyzer.analyze(fileContents);

        // Phase 5: Full heuristic scoring
        onProgress?.('Scoring relevance', 70);
        const scored = this.relevanceScorer.score(request.prompt, fileContents, graph);
        scored.sort((a, b) => b.relevanceScore - a.relevanceScore);

        // Phase 6: Select files + dependency expansion
        onProgress?.('Selecting context set', 80);
        const selected = this.selectFiles(scored, graph, request);

        // Phase 7: Count tokens + apply token budget
        onProgress?.('Counting tokens', 90);
        const withTokens = await this.applyTokenBudget(selected, fileContents, request.maxTotalTokens);

        const totalTokens = withTokens.reduce((s, f) => s + f.tokenCount, 0);
        this.logger.info(
            `ContextBuilderService: selected ${withTokens.length} files, ` +
            `${totalTokens.toLocaleString()} tokens`,
        );
        onProgress?.('Done', 100);

        return {
            prompt:            request.prompt,
            selectedFiles:     withTokens,
            totalFilesScanned,
            totalTokens,
            buildTimestamp:    new Date().toISOString(),
        };
    }

    // -- Phase 2: Path-only scoring -------------------------------------------

    private scoreByPath(relativePath: string, keywords: string[]): number {
        if (keywords.length === 0) { return 0; }
        const relLower = relativePath.toLowerCase().replace(/\\/g, '/');
        const stem     = path.basename(relLower, path.extname(relLower));
        let score = 0;
        for (const kw of keywords) {
            if (stem.includes(kw))          { score += 10; }
            else if (relLower.includes(kw)) { score += 3; }
        }
        return score;
    }

    // -- Phase 3: File reading ------------------------------------------------

    private async readFiles(
        metas: FileMeta[],
        onProgress?: BuildProgressCallback,
        token?: vscode.CancellationToken,
    ): Promise<FileContent[]> {
        const files: FileContent[] = [];
        const total = metas.length;

        for (let i = 0; i < total; i += BATCH_SIZE) {
            this.checkCancellation(token);

            const batch   = metas.slice(i, i + BATCH_SIZE);
            const settled = await Promise.allSettled(
                batch.map(async m => {
                    const stat        = await vscode.workspace.fs.stat(m.uri);
                    const sizeInBytes = stat.size;
                    let content = '';
                    if (sizeInBytes > 0 && sizeInBytes <= MAX_READ_BYTES) {
                        const bytes = await vscode.workspace.fs.readFile(m.uri);
                        content = Buffer.from(bytes).toString('utf8');
                    }
                    return { relativePath: m.relativePath, absolutePath: m.absolutePath,
                             language: m.language, sizeInBytes, content } as FileContent;
                }),
            );

            for (const r of settled) {
                if (r.status === 'fulfilled') { files.push(r.value); }
            }

            const pct = 25 + Math.round(((i + BATCH_SIZE) / total) * 35);
            onProgress?.('Reading candidate files', Math.min(pct, 59));
        }

        return files;
    }

    // -- Phase 6: Selection + dependency expansion ----------------------------

    private selectFiles(
        scored: ScoredFile[],
        graph: { dependencies: Map<string, Set<string>>; dependents: Map<string, Set<string>> },
        request: ContextBuildRequest,
    ): ScoredFile[] {
        const selected    = new Map<string, ScoredFile>();
        const scoredByAbs = new Map(scored.map(f => [f.absolutePath, f]));

        for (const f of scored) {
            if (selected.size >= request.maxFiles) { break; }
            if (f.relevanceScore > 0) {
                selected.set(f.absolutePath, { ...f, includedVia: 'direct' });
            }
        }

        if (!request.includeTransitiveDeps) {
            return [...selected.values()];
        }

        const directPaths = new Set(selected.keys());

        // Files imported by direct matches (depth 1)
        for (const abs of directPaths) {
            for (const depAbs of graph.dependencies.get(abs) ?? new Set()) {
                if (selected.size >= request.maxFiles) { break; }
                if (!selected.has(depAbs)) {
                    const s = scoredByAbs.get(depAbs);
                    if (s) { selected.set(depAbs, { ...s, includedVia: 'dependency' }); }
                }
            }
        }

        // Files that import high-confidence direct matches (callers)
        for (const abs of directPaths) {
            if ((selected.get(abs)?.relevanceScore ?? 0) < 30) { continue; }
            for (const callerAbs of graph.dependents.get(abs) ?? new Set()) {
                if (selected.size >= request.maxFiles) { break; }
                if (!selected.has(callerAbs)) {
                    const s = scoredByAbs.get(callerAbs);
                    if (s) { selected.set(callerAbs, { ...s, includedVia: 'transitive' }); }
                }
            }
        }

        return [...selected.values()].sort((a, b) => b.relevanceScore - a.relevanceScore);
    }

    // -- Phase 7: Token counting + budget enforcement -------------------------

    private async applyTokenBudget(
        files:        ScoredFile[],
        fileContents: FileContent[],
        maxTokens:    number,
    ): Promise<ScoredFile[]> {
        const contentByAbs = new Map(fileContents.map(f => [f.absolutePath, f.content]));
        const result: ScoredFile[] = [];
        let tokenTotal = 0;

        for (const f of files) {
            const tokens = (await this.tokenCounter.countTokens(
                contentByAbs.get(f.absolutePath) ?? '',
            )).tokenCount;

            if (tokenTotal + tokens > maxTokens) { break; }
            tokenTotal += tokens;
            result.push({ ...f, tokenCount: tokens });
        }

        return result;
    }

    // -- Utilities ------------------------------------------------------------

    private checkCancellation(token?: vscode.CancellationToken): void {
        if (token?.isCancellationRequested) {
            this.logger.info('ContextBuilderService: build cancelled by user.');
            throw new vscode.CancellationError();
        }
    }

    private emptyResult(prompt: string): ContextBuildResult {
        return {
            prompt,
            selectedFiles:     [],
            totalFilesScanned: 0,
            totalTokens:       0,
            buildTimestamp:    new Date().toISOString(),
        };
    }
}
