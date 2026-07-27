import * as assert from 'assert';
import { RelevanceEngine } from '../../../../services/relevance/RelevanceEngine';
import { RelevanceScoreCache } from '../../../../services/relevance/RelevanceScoreCache';
import { RelevanceWeightsConfig } from '../../../../services/relevance/RelevanceWeightsConfig';
import { IntentScorer } from '../../../../services/relevance/scorers/IntentScorer';
import { DomainScorer } from '../../../../services/relevance/scorers/DomainScorer';
import { TechnologyScorer } from '../../../../services/relevance/scorers/TechnologyScorer';
import { FolderScorer } from '../../../../services/relevance/scorers/FolderScorer';
import { KeywordScorer } from '../../../../services/relevance/scorers/KeywordScorer';
import { SymbolScorer } from '../../../../services/relevance/scorers/SymbolScorer';
import { FileNameScorer } from '../../../../services/relevance/scorers/FileNameScorer';
import { DependencyScorer } from '../../../../services/relevance/scorers/DependencyScorer';
import { ConfigurationScorer } from '../../../../services/relevance/scorers/ConfigurationScorer';
import { RecencyScorer } from '../../../../services/relevance/scorers/RecencyScorer';
import { DomainAnalyzer } from '../../../../services/domain/DomainAnalyzer';
import { RelevanceScorerService } from '../../../../services/RelevanceScorerService';
import { MockDependencyGraphService } from '../../../mocks/MockDependencyGraphService';
import { MockWorkspaceQueryService } from '../../../mocks/MockWorkspaceQueryService';
import { MockLogger } from '../../../mocks/MockLogger';
import { makeFile, makeSymbol, makeIntentAnalysis } from '../../../fixtures/SampleData';
import { IDomainRuleProvider } from '../../../../interfaces/domain/IDomainRuleProvider';
import { DomainRuleConfiguration } from '../../../../models/domain/DomainRule';
import { TechnologyType } from '../../../../models/intent/TechnologyType';

class TestDomainRuleProvider implements IDomainRuleProvider {
    getConfiguration(): DomainRuleConfiguration {
        return {
            domains: [
                {
                    name: 'Authentication',
                    keywords: ['okta', 'login', 'auth', 'jwt'],
                    folderHints: ['auth', 'login', 'identity'],
                    symbolHints: ['authservice', 'logincomponent', 'authguard'],
                    technologyHints: ['angular', 'dotnet'],
                },
            ],
            technologyBoosts: [
                {
                    technology: 'Angular',
                    filePatterns: ['.component.ts', 'app-routing.module.ts'],
                    folderHints: ['components', 'app'],
                    symbolHints: ['component', 'route'],
                },
            ],
            rankingWeights: {
                Intent: 25,
                Domain: 25,
                Technology: 15,
                Symbol: 15,
                Folder: 10,
                Dependency: 5,
                Recency: 5,
                Keyword: 0,
                FileName: 0,
                Configuration: 0,
                Custom: 0,
            },
            configurationRules: {
                configFileNames: ['package.json', 'tsconfig.json'],
                configExtensions: ['.json'],
                explicitConfigKeywords: ['config', 'package', 'version', 'tsconfig'],
                entryPointFileNames: ['main.ts', 'app.ts'],
            },
            dependencyBoost: {
                enabled: true,
                topSeedCount: 5,
                minSeedScore: 60,
                boostPerLinkedSeed: 3,
                maxBoost: 12,
            },
        };
    }
}

suite('SemanticDomainRanking', () => {
    test('authentication prompt prioritizes auth/login files over generic config files', () => {
        const files = [
            makeFile({ fileName: 'auth.service.ts', relativePath: 'src/auth/auth.service.ts', modifiedAt: '2026-07-20T00:00:00.000Z' }),
            makeFile({ fileName: 'login.component.ts', relativePath: 'src/app/login.component.ts', modifiedAt: '2026-07-20T00:00:00.000Z' }),
            makeFile({ fileName: 'DashboardWebviewProvider.ts', relativePath: 'src/providers/DashboardWebviewProvider.ts', modifiedAt: '2026-07-20T00:00:00.000Z' }),
            makeFile({ fileName: 'package.json', relativePath: 'package.json', extension: '.json', language: 'json', modifiedAt: '2026-07-20T00:00:00.000Z' }),
        ];
        const symbols = [
            makeSymbol({ name: 'AuthService', kind: 'class', relativePath: 'src/auth/auth.service.ts', fileName: 'auth.service.ts' }),
            makeSymbol({ name: 'LoginComponent', kind: 'class', relativePath: 'src/app/login.component.ts', fileName: 'login.component.ts' }),
            makeSymbol({ name: 'DashboardWebviewProvider', kind: 'class', relativePath: 'src/providers/DashboardWebviewProvider.ts', fileName: 'DashboardWebviewProvider.ts' }),
        ];

        const queryService = new MockWorkspaceQueryService(files, symbols);
        const domainRuleProvider = new TestDomainRuleProvider();
        const domainAnalyzer = new DomainAnalyzer(domainRuleProvider);

        const engine = new RelevanceEngine(
            [
                new IntentScorer(),
                new DomainScorer(),
                new TechnologyScorer(),
                new FolderScorer(),
                new KeywordScorer(),
                new DependencyScorer(),
                new SymbolScorer(),
                new FileNameScorer(),
                new ConfigurationScorer(),
                new RecencyScorer(),
            ],
            RelevanceWeightsConfig.getDefaults(),
            new RelevanceScoreCache(),
            queryService,
            new MockDependencyGraphService(),
            new RelevanceScorerService(),
            domainAnalyzer,
            domainRuleProvider,
            new MockLogger(),
        );

        const intent = makeIntentAnalysis(undefined, 88, [TechnologyType.Angular]);
        const context = engine.buildContext('Please add Okta login page in this solution.', {
            intentAnalysis: intent,
        });
        const candidates = files.map(f => ({ file: f }));
        const ranked = engine.score(context, candidates);

        assert.ok(ranked.length >= 4);
        const topTwo = ranked.slice(0, 2).map(r => r.candidate.file.relativePath);
        assert.ok(topTwo.includes('src/auth/auth.service.ts'));
        assert.ok(topTwo.includes('src/app/login.component.ts'));
        const packageRank = ranked.findIndex(r => r.candidate.file.relativePath === 'package.json');
        assert.ok(packageRank >= 2, 'package.json should not dominate non-configuration auth prompt');
    });

    test('configuration prompt promotes package.json to top rank', () => {
        const files = [
            makeFile({ fileName: 'auth.service.ts', relativePath: 'src/auth/auth.service.ts' }),
            makeFile({ fileName: 'package.json', relativePath: 'package.json', extension: '.json', language: 'json' }),
        ];

        const queryService = new MockWorkspaceQueryService(files, []);
        const domainRuleProvider = new TestDomainRuleProvider();
        const domainAnalyzer = new DomainAnalyzer(domainRuleProvider);

        const engine = new RelevanceEngine(
            [new IntentScorer(), new ConfigurationScorer(), new KeywordScorer()],
            RelevanceWeightsConfig.getDefaults(),
            null,
            queryService,
            new MockDependencyGraphService(),
            new RelevanceScorerService(),
            domainAnalyzer,
            domainRuleProvider,
            new MockLogger(),
        );

        const intent = makeIntentAnalysis(undefined, 80, []);
        const context = engine.buildContext('Update package version in package.json', { intentAnalysis: intent });
        const ranked = engine.score(context, files.map(file => ({ file })));

        assert.strictEqual(ranked[0].candidate.file.relativePath, 'package.json');
        assert.ok(ranked[0].finalScore >= ranked[1].finalScore);
    });
});
