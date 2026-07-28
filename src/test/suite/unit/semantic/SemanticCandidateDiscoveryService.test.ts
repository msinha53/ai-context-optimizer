import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { SemanticCandidateDiscoveryService } from '../../../../services/semantic/SemanticCandidateDiscoveryService';
import { BusinessVocabularyProvider } from '../../../../services/semantic/BusinessVocabularyProvider';
import { WorkspaceSemanticIndex } from '../../../../services/semantic/WorkspaceSemanticIndex';
import { FeatureUnderstandingService } from '../../../../services/semantic/FeatureUnderstandingService';
import { MockWorkspaceQueryService } from '../../../mocks/MockWorkspaceQueryService';
import { MockLogger } from '../../../mocks/MockLogger';
import { WorkspaceFileSummary } from '../../../../models/query/WorkspaceFileSummary';
import { WorkspaceSymbolSummary } from '../../../../models/query/WorkspaceSymbolSummary';
import { IDependencyQueryService } from '../../../../interfaces/dependency/query/IDependencyQueryService';
import { DependencyNodeSummary } from '../../../../models/dependency/query/DependencyNodeSummary';
import { DependencyQueryResult } from '../../../../models/dependency/query/DependencyQueryResult';
import { DependencyPath } from '../../../../models/dependency/query/DependencyPath';
import { DependencyCycle } from '../../../../models/dependency/query/DependencyCycle';
import { DependencyImpactReport } from '../../../../models/dependency/query/DependencyImpactReport';
import { DependencyQueryStatistics } from '../../../../models/dependency/query/DependencyQueryStatistics';
import { QuerySearchOptions } from '../../../../models/dependency/query/QuerySearchOptions';
import { DependencyNodeType } from '../../../../models/dependency/DependencyType';

const FILES: WorkspaceFileSummary[] = [
    {
        fileName: 'upload.component.ts',
        relativePath: 'src/app/components/upload/upload.component.ts',
        extension: '.ts',
        language: 'typescript',
        fileSizeBytes: 1400,
        lineCount: 120,
        estimatedTokenCount: 360,
        symbolCount: 6,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'upload.service.ts',
        relativePath: 'src/app/services/upload.service.ts',
        extension: '.ts',
        language: 'typescript',
        fileSizeBytes: 900,
        lineCount: 80,
        estimatedTokenCount: 240,
        symbolCount: 5,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'upload.controller.cs',
        relativePath: 'src/api/controllers/upload.controller.cs',
        extension: '.cs',
        language: 'csharp',
        fileSizeBytes: 1700,
        lineCount: 140,
        estimatedTokenCount: 430,
        symbolCount: 8,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'trajectory-calculator.service.ts',
        relativePath: 'src/app/services/trajectory-calculator.service.ts',
        extension: '.ts',
        language: 'typescript',
        fileSizeBytes: 1800,
        lineCount: 160,
        estimatedTokenCount: 480,
        symbolCount: 9,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'unt-parser.service.cs',
        relativePath: 'src/api/services/unt-parser.service.cs',
        extension: '.cs',
        language: 'csharp',
        fileSizeBytes: 1300,
        lineCount: 110,
        estimatedTokenCount: 320,
        symbolCount: 7,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'upload-settings.json',
        relativePath: 'src/config/upload-settings.json',
        extension: '.json',
        language: 'json',
        fileSizeBytes: 300,
        lineCount: 30,
        estimatedTokenCount: 75,
        symbolCount: 2,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'login.component.ts',
        relativePath: 'src/app/components/auth/login.component.ts',
        extension: '.ts',
        language: 'typescript',
        fileSizeBytes: 1100,
        lineCount: 95,
        estimatedTokenCount: 290,
        symbolCount: 6,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'auth.service.ts',
        relativePath: 'src/app/services/auth.service.ts',
        extension: '.ts',
        language: 'typescript',
        fileSizeBytes: 980,
        lineCount: 86,
        estimatedTokenCount: 250,
        symbolCount: 5,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'signalr-hub.cs',
        relativePath: 'src/api/hubs/signalr-hub.cs',
        extension: '.cs',
        language: 'csharp',
        fileSizeBytes: 1200,
        lineCount: 100,
        estimatedTokenCount: 310,
        symbolCount: 5,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'postgres-repository.cs',
        relativePath: 'src/api/repositories/postgres-repository.cs',
        extension: '.cs',
        language: 'csharp',
        fileSizeBytes: 1450,
        lineCount: 120,
        estimatedTokenCount: 360,
        symbolCount: 6,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'dashboard-filter.component.ts',
        relativePath: 'src/app/components/dashboard/dashboard-filter.component.ts',
        extension: '.ts',
        language: 'typescript',
        fileSizeBytes: 1350,
        lineCount: 130,
        estimatedTokenCount: 390,
        symbolCount: 7,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
    {
        fileName: 'las-parser.service.ts',
        relativePath: 'src/api/services/las-parser.service.ts',
        extension: '.ts',
        language: 'typescript',
        fileSizeBytes: 1250,
        lineCount: 112,
        estimatedTokenCount: 315,
        symbolCount: 5,
        modifiedAt: '2026-07-28T00:00:00.000Z',
    },
];

const SYMBOLS: WorkspaceSymbolSummary[] = [
    { name: 'UploadComponent', kind: 'class', relativePath: 'src/app/components/upload/upload.component.ts', fileName: 'upload.component.ts', line: 4 },
    { name: 'onUntUpload', kind: 'method', relativePath: 'src/app/components/upload/upload.component.ts', fileName: 'upload.component.ts', line: 32 },
    { name: 'UploadService', kind: 'class', relativePath: 'src/app/services/upload.service.ts', fileName: 'upload.service.ts', line: 6 },
    { name: 'postUpload', kind: 'method', relativePath: 'src/app/services/upload.service.ts', fileName: 'upload.service.ts', line: 18 },
    { name: 'UploadController', kind: 'class', relativePath: 'src/api/controllers/upload.controller.cs', fileName: 'upload.controller.cs', line: 10 },
    { name: 'ImportUntFile', kind: 'method', relativePath: 'src/api/controllers/upload.controller.cs', fileName: 'upload.controller.cs', line: 30 },
    { name: 'UntParserService', kind: 'class', relativePath: 'src/api/services/unt-parser.service.cs', fileName: 'unt-parser.service.cs', line: 8 },
    { name: 'ParseUnt', kind: 'method', relativePath: 'src/api/services/unt-parser.service.cs', fileName: 'unt-parser.service.cs', line: 20 },
    { name: 'TrajectoryCalculatorService', kind: 'class', relativePath: 'src/app/services/trajectory-calculator.service.ts', fileName: 'trajectory-calculator.service.ts', line: 10 },
    { name: 'LoginComponent', kind: 'class', relativePath: 'src/app/components/auth/login.component.ts', fileName: 'login.component.ts', line: 5 },
    { name: 'AuthService', kind: 'class', relativePath: 'src/app/services/auth.service.ts', fileName: 'auth.service.ts', line: 8 },
    { name: 'SignalRHub', kind: 'class', relativePath: 'src/api/hubs/signalr-hub.cs', fileName: 'signalr-hub.cs', line: 6 },
    { name: 'ReconnectService', kind: 'class', relativePath: 'src/app/services/upload.service.ts', fileName: 'upload.service.ts', line: 44 },
    { name: 'PostgresRepository', kind: 'class', relativePath: 'src/api/repositories/postgres-repository.cs', fileName: 'postgres-repository.cs', line: 10 },
    { name: 'DashboardFilterComponent', kind: 'class', relativePath: 'src/app/components/dashboard/dashboard-filter.component.ts', fileName: 'dashboard-filter.component.ts', line: 6 },
    { name: 'LASParserService', kind: 'class', relativePath: 'src/api/services/las-parser.service.ts', fileName: 'las-parser.service.ts', line: 9 },
];

class DependencyStub implements IDependencyQueryService {
    findDependencies(nodeId: string): DependencyQueryResult {
        if (nodeId === 'upload-controller') {
            return {
                nodeId,
                nodeSummary: makeNode('upload-controller', 'UploadController', 'File', 'src/api/controllers/upload.controller.cs'),
                directDependencies: [makeNode('unt-parser', 'UntParserService', 'File', 'src/api/services/unt-parser.service.cs')],
                indirectDependencies: [],
                totalDirectCount: 1,
                totalIndirectCount: 0,
                maxDepth: 1,
            };
        }
        return emptyQueryResult(nodeId);
    }

    findDependents(nodeId: string): DependencyQueryResult {
        if (nodeId === 'upload-controller') {
            return {
                nodeId,
                nodeSummary: makeNode('upload-controller', 'UploadController', 'File', 'src/api/controllers/upload.controller.cs'),
                directDependencies: [makeNode('upload-component', 'UploadComponent', 'File', 'src/app/components/upload/upload.component.ts')],
                indirectDependencies: [],
                totalDirectCount: 1,
                totalIndirectCount: 0,
                maxDepth: 1,
            };
        }
        return emptyQueryResult(nodeId);
    }

    findDirectDependencies(_nodeId: string): DependencyNodeSummary[] { return []; }
    findIndirectDependencies(_nodeId: string): DependencyNodeSummary[] { return []; }
    findShortestPath(_sourceNodeId: string, _targetNodeId: string): DependencyPath | null { return null; }
    findCycles(): DependencyCycle[] { return []; }
    findMostConnectedNodes(_limit: number): DependencyNodeSummary[] { return []; }
    findLeastConnectedNodes(_limit: number): DependencyNodeSummary[] { return []; }
    findIsolatedNodes(): DependencyNodeSummary[] { return []; }
    findNodesByType(_type: DependencyNodeType): DependencyNodeSummary[] { return []; }
    findNodesByName(keyword: string, _options?: QuerySearchOptions): DependencyNodeSummary[] {
        const low = keyword.toLowerCase();
        if (low.includes('upload') || low.includes('import')) {
            return [makeNode('upload-controller', 'UploadController', 'File', 'src/api/controllers/upload.controller.cs')];
        }
        return [];
    }
    findNamespaces(): DependencyNodeSummary[] { return []; }
    findConfigurationNodes(): DependencyNodeSummary[] { return []; }
    generateImpactReport(_nodeId: string): DependencyImpactReport {
        return {
            node: null,
            directDependencies: [],
            indirectDependencies: [],
            affectedFiles: [],
            affectedSymbols: [],
            dependencyDepth: 0,
            connectivityScore: 0,
        };
    }
    getQueryStatistics(): DependencyQueryStatistics {
        return {
            averageGraphDepth: 0,
            maximumGraphDepth: 0,
            averageConnectivity: 0,
            mostConnectedNode: null,
            mostReferencedNode: null,
            totalCycles: 0,
            isolatedNodeCount: 0,
        };
    }
}

suite('SemanticCandidateDiscoveryService', () => {
    function buildService(): SemanticCandidateDiscoveryService {
        const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aco-semantic-rules-'));
        const resourcesPath = path.join(tmpRoot, 'resources');
        fs.mkdirSync(resourcesPath, { recursive: true });
        fs.writeFileSync(
            path.join(resourcesPath, 'business-rules.json'),
            JSON.stringify({
                vocabulary: [
                    {
                        canonical: 'unt',
                        synonyms: ['untfile'],
                        expansions: ['upload', 'import', 'parser', 'file', 'trajectory', 'log'],
                    },
                ],
            }),
            'utf8',
        );

        const query = new MockWorkspaceQueryService(FILES, SYMBOLS);
        const vocab = new BusinessVocabularyProvider(resourcesPath, new MockLogger());
        const featureUnderstanding = new FeatureUnderstandingService(vocab, new MockLogger());
        const semanticIndex = new WorkspaceSemanticIndex(query);

        return new SemanticCandidateDiscoveryService(
            query,
            new DependencyStub(),
            vocab,
            featureUnderstanding,
            semanticIndex,
            new MockLogger(),
        );
    }

    test('discovers upload-related files from UNT via business vocabulary expansion', () => {
        const svc = buildService();
        const result = svc.discover({
            prompt: 'Please improve UNT upload feature',
            keywords: ['improve', 'unt', 'upload', 'feature'],
            maxCandidates: 50,
            indexVersion: 'idx-v1',
            graphVersion: 'g-v1',
            intentAnalysis: null,
        });

        const paths = result.candidates.map(c => c.relativePath);
        assert.ok(paths.includes('src/app/components/upload/upload.component.ts'));
        assert.ok(paths.includes('src/api/controllers/upload.controller.cs'));
        assert.strictEqual(result.featureAnalysis.detectedFeature, 'Upload');
        assert.ok(result.statistics.vocabularyMatches > 0);
    });

    test('folder similarity contributes to upload folder candidates', () => {
        const svc = buildService();
        const result = svc.discover({
            prompt: 'Improve upload flow',
            keywords: ['upload'],
            maxCandidates: 50,
            indexVersion: 'idx-v2',
            graphVersion: null,
            intentAnalysis: null,
        });

        const uploadComponent = result.candidates.find(c => c.relativePath === 'src/app/components/upload/upload.component.ts');
        assert.ok(uploadComponent);
        assert.ok((uploadComponent?.signals.folderSimilarity ?? 0) > 0);
        assert.ok(result.statistics.folderMatches > 0);
    });

    test('dependency-based expansion includes parser service neighbor', () => {
        const svc = buildService();
        const result = svc.discover({
            prompt: 'Fix upload processing',
            keywords: ['upload', 'processing'],
            maxCandidates: 50,
            indexVersion: 'idx-v3',
            graphVersion: 'g-v3',
            intentAnalysis: null,
        });

        const parser = result.candidates.find(c => c.relativePath === 'src/api/services/unt-parser.service.cs');
        assert.ok(parser, 'Expected dependency expansion to include UNT parser service');
        assert.ok((parser?.signals.dependencyGraphSimilarity ?? 0) > 0);
        assert.ok(result.statistics.dependencyMatches > 0);
    });

    test('cross-layer expansion links frontend and backend upload implementations', () => {
        const svc = buildService();
        const result = svc.discover({
            prompt: 'Improve upload component and backend handling',
            keywords: ['upload', 'component', 'backend'],
            maxCandidates: 50,
            indexVersion: 'idx-v4',
            graphVersion: 'g-v4',
            intentAnalysis: null,
        });

        const frontend = result.candidates.find(c => c.relativePath === 'src/app/components/upload/upload.component.ts');
        const backend = result.candidates.find(c => c.relativePath === 'src/api/controllers/upload.controller.cs');
        assert.ok(frontend);
        assert.ok(backend);
        assert.ok((frontend?.signals.crossLayerSimilarity ?? 0) > 0 || (backend?.signals.crossLayerSimilarity ?? 0) > 0);
        assert.ok(result.statistics.crossLayerMatches > 0);
    });

    test('returns a broad candidate set and leaves final ordering to later ranking stages', () => {
        const svc = buildService();
        const result = svc.discover({
            prompt: 'Improve trajectory calculation and upload flow',
            keywords: ['trajectory', 'calculation', 'upload'],
            maxCandidates: 50,
            indexVersion: 'idx-v5',
            graphVersion: null,
            intentAnalysis: null,
        });

        assert.ok(result.candidates.length >= 4, `Expected broad retrieval, got ${result.candidates.length}`);
        assert.ok(result.statistics.durationMs >= 0);
    });

    test('does not return zero candidates for authentication and SignalR prompts when implementations exist', () => {
        const svc = buildService();

        const authResult = svc.discover({
            prompt: 'Improve authentication',
            keywords: ['improve', 'authentication'],
            maxCandidates: 50,
            indexVersion: 'idx-v6',
            graphVersion: 'g-v6',
            intentAnalysis: null,
        });

        const signalRResult = svc.discover({
            prompt: 'Improve SignalR reconnect',
            keywords: ['improve', 'signalr', 'reconnect'],
            maxCandidates: 50,
            indexVersion: 'idx-v7',
            graphVersion: 'g-v7',
            intentAnalysis: null,
        });

        assert.ok(authResult.candidates.length > 0);
        assert.ok(signalRResult.candidates.length > 0);
        assert.ok(authResult.candidates.some(c => c.relativePath.includes('auth')));
        assert.ok(signalRResult.candidates.some(c => c.relativePath.includes('signalr') || c.relativePath.includes('reconnect')));
    });

    test('does not return zero candidates for PostgreSQL and dashboard filtering prompts when implementations exist', () => {
        const svc = buildService();

        const dbResult = svc.discover({
            prompt: 'Optimize PostgreSQL query',
            keywords: ['optimize', 'postgresql', 'query'],
            maxCandidates: 50,
            indexVersion: 'idx-v8',
            graphVersion: 'g-v8',
            intentAnalysis: null,
        });

        const dashboardResult = svc.discover({
            prompt: 'Improve dashboard filtering',
            keywords: ['improve', 'dashboard', 'filtering'],
            maxCandidates: 50,
            indexVersion: 'idx-v9',
            graphVersion: 'g-v9',
            intentAnalysis: null,
        });

        assert.ok(dbResult.candidates.length > 0);
        assert.ok(dashboardResult.candidates.length > 0);
        assert.ok(dbResult.candidates.some(c => c.relativePath.includes('postgres')));
        assert.ok(dashboardResult.candidates.some(c => c.relativePath.includes('dashboard')));
    });

    test('does not return zero candidates for LAS import prompt when implementations exist', () => {
        const svc = buildService();

        const lasResult = svc.discover({
            prompt: 'Improve LAS import',
            keywords: ['improve', 'las', 'import'],
            maxCandidates: 50,
            indexVersion: 'idx-v10',
            graphVersion: 'g-v10',
            intentAnalysis: null,
        });

        assert.ok(lasResult.candidates.length > 0);
        assert.ok(lasResult.candidates.some(c => c.relativePath.includes('las') || c.relativePath.includes('import')));
    });
});

function makeNode(id: string, label: string, type: DependencyNodeType, relativePath: string): DependencyNodeSummary {
    return {
        id,
        label,
        type,
        relativePath,
        incomingEdges: 1,
        outgoingEdges: 1,
        totalEdges: 2,
    };
}

function emptyQueryResult(nodeId: string): DependencyQueryResult {
    return {
        nodeId,
        nodeSummary: null,
        directDependencies: [],
        indirectDependencies: [],
        totalDirectCount: 0,
        totalIndirectCount: 0,
        maxDepth: 0,
    };
}
