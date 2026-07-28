import { WorkspaceFileSummary }   from '../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary } from '../../models/query/WorkspaceSymbolSummary';
import { ScoringResult }          from '../../models/relevance/ScoringResult';
import { Candidate }              from '../../models/candidates/Candidate';
import { CandidateSourceType }    from '../../models/candidates/CandidateSourceType';
import { ContextPackage }         from '../../models/context/ContextPackage';
import { ContextFile }            from '../../models/context/ContextFile';
import { ContextSection }         from '../../models/context/ContextSection';
import { ContextSummary }         from '../../models/context/ContextSummary';
import { IntentAnalysis }         from '../../models/intent/IntentAnalysis';
import { IntentType }             from '../../models/intent/IntentType';
import { TechnologyType }         from '../../models/intent/TechnologyType';
import { defaultContextAssemblyOptions } from '../../models/context/ContextAssemblyOptions';

// ── File factories ────────────────────────────────────────────────────────────

export function makeFile(overrides: Partial<WorkspaceFileSummary> = {}): WorkspaceFileSummary {
    return {
        fileName:            overrides.fileName            ?? 'TestService.ts',
        relativePath:        overrides.relativePath        ?? 'src/services/TestService.ts',
        extension:           overrides.extension           ?? '.ts',
        language:            overrides.language            ?? 'typescript',
        fileSizeBytes:       overrides.fileSizeBytes       ?? 2_000,
        lineCount:           overrides.lineCount           ?? 80,
        estimatedTokenCount: overrides.estimatedTokenCount ?? 500,
        symbolCount:         overrides.symbolCount         ?? 10,
        modifiedAt:          overrides.modifiedAt          ?? '2024-01-01T00:00:00.000Z',
        indexError:          overrides.indexError,
    };
}

export function makeSymbol(overrides: Partial<WorkspaceSymbolSummary> = {}): WorkspaceSymbolSummary {
    return {
        name:         overrides.name         ?? 'execute',
        kind:         overrides.kind         ?? 'method',
        relativePath: overrides.relativePath ?? 'src/services/TestService.ts',
        fileName:     overrides.fileName     ?? 'TestService.ts',
        line:         overrides.line         ?? 10,
    };
}

/** Build a set of diverse sample files (TypeScript + JSON + Markdown). */
export function makeSampleFiles(): WorkspaceFileSummary[] {
    return [
        makeFile({ fileName: 'AuthService.ts',     relativePath: 'src/services/AuthService.ts',    estimatedTokenCount: 800, symbolCount: 12 }),
        makeFile({ fileName: 'UserController.ts',  relativePath: 'src/controllers/UserController.ts', estimatedTokenCount: 600, symbolCount: 8 }),
        makeFile({ fileName: 'IUserRepository.ts', relativePath: 'src/interfaces/IUserRepository.ts', estimatedTokenCount: 200, symbolCount: 5 }),
        makeFile({ fileName: 'appsettings.json',   relativePath: 'appsettings.json',               estimatedTokenCount: 100, extension: '.json', language: 'json', symbolCount: 3 }),
        makeFile({ fileName: 'README.md',          relativePath: 'README.md',                      estimatedTokenCount: 150, extension: '.md',   language: 'markdown', symbolCount: 2 }),
    ];
}

export function makeSampleSymbols(): WorkspaceSymbolSummary[] {
    return [
        makeSymbol({ name: 'AuthService',     kind: 'class',     relativePath: 'src/services/AuthService.ts',    fileName: 'AuthService.ts' }),
        makeSymbol({ name: 'login',           kind: 'method',    relativePath: 'src/services/AuthService.ts',    fileName: 'AuthService.ts', line: 20 }),
        makeSymbol({ name: 'logout',          kind: 'method',    relativePath: 'src/services/AuthService.ts',    fileName: 'AuthService.ts', line: 35 }),
        makeSymbol({ name: 'validateToken',   kind: 'method',    relativePath: 'src/services/AuthService.ts',    fileName: 'AuthService.ts', line: 50 }),
        makeSymbol({ name: 'UserController',  kind: 'class',     relativePath: 'src/controllers/UserController.ts', fileName: 'UserController.ts' }),
        makeSymbol({ name: 'getUser',         kind: 'method',    relativePath: 'src/controllers/UserController.ts', fileName: 'UserController.ts', line: 15 }),
        makeSymbol({ name: 'IUserRepository', kind: 'interface', relativePath: 'src/interfaces/IUserRepository.ts',  fileName: 'IUserRepository.ts' }),
    ];
}

// ── ScoringResult factories ───────────────────────────────────────────────────

export function makeScoringResult(file: WorkspaceFileSummary, score = 80, confidence = 75): ScoringResult {
    return {
        candidate:   { file },
        finalScore:  score,
        scores:      [],
        confidence,
        explanation: `Score: ${score}`,
    };
}

export function makeScoringResults(files: WorkspaceFileSummary[]): ScoringResult[] {
    return files.map((f, i) => makeScoringResult(f, 90 - i * 5, 80 - i * 3));
}

// ── Candidate factories ───────────────────────────────────────────────────────

export function makeCandidate(
    relativePath: string,
    confidence = 80,
    providerName = 'TestProvider',
): Candidate {
    return {
        relativePath,
        fileName:            relativePath.split('/').pop() ?? relativePath,
        language:            'typescript',
        estimatedTokenCount: 500,
        symbolCount:         5,
        lineCount:           50,
        sources:             [{ providerName, sourceType: CandidateSourceType.Keyword, confidence }],
        mergedConfidence:    confidence,
    };
}

// ── ContextPackage factories ──────────────────────────────────────────────────

export function makeContextFile(file: WorkspaceFileSummary, score = 80): ContextFile {
    return {
        relativePath:    file.relativePath,
        fileName:        file.fileName,
        language:        file.language,
        estimatedTokens: file.estimatedTokenCount,
        originalEstimatedTokens: file.estimatedTokenCount,
        inclusionReason: 'primary',
        relevanceScore:  score,
        confidence:      score,
        symbolCount:     file.symbolCount,
        lineCount:       file.lineCount,
        sectionIndex:    0,
        symbols:         [],
        dependsOn:       [],
        isSummarized:    false,
    };
}

export function makeContextSection(files: WorkspaceFileSummary[]): ContextSection {
    const contextFiles = files.map(f => makeContextFile(f));
    return {
        type:        'primary',
        title:       'Primary Files',
        files:       contextFiles,
        totalTokens: contextFiles.reduce((s, f) => s + f.estimatedTokens, 0),
    };
}

export function makeContextSummary(files: WorkspaceFileSummary[]): ContextSummary {
    const tokens = files.reduce((s, f) => s + f.estimatedTokenCount, 0);
    return {
        totalFilesIncluded:   files.length,
        totalFilesExcluded:   0,
        totalFilesEvaluated:  files.length,
        coveragePct:          100,
        estimatedTotalTokens: tokens,
        tokenBudgetUsedPct:   Math.round((tokens / 16_000) * 100),
        dependencyCoverage:   100,
        qualityScore:         75,
        excludedFiles:        [],
    };
}

export function makeContextPackage(files: WorkspaceFileSummary[], prompt = 'test prompt'): ContextPackage {
    return {
        prompt,
        sections:     [makeContextSection(files)],
        budget:       { maxTokens: 16_000, reservedForPrompt: 100, availableTokens: 15_900 },
        summary:      makeContextSummary(files),
        statistics: {
            primaryFilesCount:        files.length,
            dependencyFilesCount:     0,
            interfaceFilesCount:      0,
            implementationFilesCount: 0,
            configurationFilesCount:  0,
            modelFilesCount:          0,
            supportingFilesCount:     0,
            summarizedFilesCount:     0,
            duplicatesSkipped:        0,
            budgetExhaustedAt:        null,
        },
        assembledAt:  new Date().toISOString(),
        elapsedMs:    5,
        indexVersion: '2024-01-01T00:00:00.000Z',
        graphVersion: null,
    };
}

// ── IntentAnalysis factory ────────────────────────────────────────────────────

/** Returns a fully-typed IntentAnalysis stub for use in tests. */
export function makeIntentAnalysis(
    intent      = IntentType.BugFix,
    confidence  = 85,
    technologies: TechnologyType[] = [],
): IntentAnalysis {
    return {
        primaryIntent:    intent,
        secondaryIntents: [],
        technologies,
        operations:       [],
        keywords:         [
            { term: 'fix', normalized: 'fix', isSynonym: false, canonical: 'fix', frequency: 1 },
        ],
        entities:         [],
        confidence,
        matchedRules:     [intent],
        matchedAction:    'fix',
        matchedDomain:    '',
        primaryReason:    'Matched action verb: "fix".',
        warnings:         [],
        recommendations:  [],
        statistics: {
            analysisMs:        1,
            tokensAnalyzed:    4,
            rulesEvaluated:    5,
            matchedRules:      1,
            synonymsExpanded:  0,
            stopWordsFiltered: 0,
            entitiesExtracted: 0,
        },
        analysedAt: new Date().toISOString(),
    };
}

// ── ContextRequest factory ────────────────────────────────────────────────────

export function makeContextRequest(files: WorkspaceFileSummary[], maxTokens = 16_000) {
    return {
        prompt:           'Fix the authentication service',
        rankedCandidates: makeScoringResults(files),
        budget: {
            maxTokens,
            reservedForPrompt: 100,
            availableTokens:   maxTokens - 100,
        },
        options:      defaultContextAssemblyOptions(),
        indexVersion: '2024-01-01T00:00:00.000Z',
        graphVersion: null,
    };
}

