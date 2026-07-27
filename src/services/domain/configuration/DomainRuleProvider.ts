import * as fs from 'fs';
import * as path from 'path';
import { IDomainRuleProvider } from '../../../interfaces/domain/IDomainRuleProvider';
import {
    DomainRule,
    DomainRuleConfiguration,
    TechnologyBoostRule,
    ConfigurationRankingRule,
    DependencyBoostRule,
} from '../../../models/domain/DomainRule';
import { ILogger } from '../../../models/ILogger';

interface RawDomainConfig {
    domains?: Array<Partial<DomainRule>>;
    technologyBoosts?: Array<Partial<TechnologyBoostRule>>;
    rankingWeights?: Record<string, number>;
    configurationRules?: Partial<ConfigurationRankingRule>;
    dependencyBoost?: Partial<DependencyBoostRule>;
}

const DEFAULT_DOMAINS: DomainRule[] = [
    {
        name: 'Authentication',
        keywords: ['login', 'signin', 'logout', 'jwt', 'oauth', 'oidc', 'okta', 'auth', 'identity', 'authorization', 'bearer'],
        folderHints: ['auth', 'authentication', 'security', 'login', 'identity', 'okta'],
        symbolHints: ['authservice', 'logincomponent', 'authguard', 'oktaconfiguration', 'authenticationcontroller', 'jwttokenprovider'],
        technologyHints: ['dotnet', 'angular', 'react'],
    },
    {
        name: 'Database',
        keywords: ['sql', 'postgres', 'postgresql', 'entity', 'ef', 'migration', 'repository', 'query', 'db', 'database'],
        folderHints: ['database', 'repository', 'repositories', 'data', 'migrations', 'postgres', 'sql'],
        symbolHints: ['repository', 'dbcontext', 'migration', 'queryhandler', 'postgresclient', 'unitofwork'],
        technologyHints: ['postgresql', 'sql', 'dotnet'],
    },
    {
        name: 'Cloud',
        keywords: ['azure', 'aks', 'kubernetes', 'docker', 'container', 'storage', 'keyvault', 'deployment', 'cluster'],
        folderHints: ['azure', 'aks', 'kubernetes', 'docker', 'container', 'deployment', 'infra', 'cloud'],
        symbolHints: ['azureclient', 'keyvaultprovider', 'kubernetesoperator', 'deploymentservice', 'containerconfig'],
        technologyHints: ['azure', 'kubernetes', 'docker'],
    },
    {
        name: 'Frontend',
        keywords: ['angular', 'react', 'component', 'routing', 'html', 'css', 'ui', 'view', 'page'],
        folderHints: ['components', 'component', 'pages', 'views', 'routing', 'ui', 'web', 'frontend'],
        symbolHints: ['component', 'module', 'route', 'controller', 'viewmodel', 'guard'],
        technologyHints: ['angular', 'react', 'typescript', 'javascript'],
    },
    {
        name: 'Messaging',
        keywords: ['kafka', 'redpanda', 'signalr', 'rabbitmq', 'servicebus', 'topic', 'consumer', 'producer', 'hub'],
        folderHints: ['messaging', 'signalr', 'kafka', 'events', 'eventbus', 'queue', 'servicebus', 'rabbitmq'],
        symbolHints: ['signalrhub', 'kafkaproducer', 'kafkaconsumer', 'eventpublisher', 'eventsubscriber', 'messagehandler'],
        technologyHints: ['kafka', 'signalr', 'azure'],
    },
    {
        name: 'OilAndGas',
        keywords: ['witsml', 'etp', 'channel', 'log', 'well', 'wellbore', 'trajectory', 'mudlog', 'dwo', 'rts'],
        folderHints: ['witsml', 'etp', 'well', 'wellbore', 'trajectory', 'mudlog', 'rts', 'drilling'],
        symbolHints: ['witsmlclient', 'etpconnection', 'rtsapi', 'wellboreservice', 'trajectoryservice', 'mudlogreader'],
        technologyHints: ['witsml', 'etp'],
    },
];

const DEFAULT_TECHNOLOGY_BOOSTS: TechnologyBoostRule[] = [
    {
        technology: 'Angular',
        filePatterns: ['.component.ts', '.module.ts', '.service.ts', '.guard.ts', 'app-routing.module.ts', 'angular.json'],
        folderHints: ['components', 'services', 'guards', 'modules'],
        symbolHints: ['component', 'ngmodule', 'injectable', 'guard', 'route'],
    },
    {
        technology: 'React',
        filePatterns: ['.tsx', '.jsx', 'index.tsx', 'app.tsx'],
        folderHints: ['components', 'hooks', 'pages'],
        symbolHints: ['useeffect', 'usestate', 'memo', 'props', 'component'],
    },
    {
        technology: 'DotNet',
        filePatterns: ['.cs', 'program.cs', 'startup.cs'],
        folderHints: ['controllers', 'services', 'middleware'],
        symbolHints: ['controller', 'service', 'builder', 'host', 'dependencyinjection'],
    },
    {
        technology: 'SignalR',
        filePatterns: ['hub.cs', 'signalr'],
        folderHints: ['hubs', 'signalr'],
        symbolHints: ['hub', 'hubconnection', 'clientproxy'],
    },
    {
        technology: 'Kafka',
        filePatterns: ['kafka', 'producer', 'consumer'],
        folderHints: ['kafka', 'messaging', 'events'],
        symbolHints: ['producer', 'consumer', 'topic', 'broker'],
    },
    {
        technology: 'PostgreSQL',
        filePatterns: ['postgres', 'npgsql', 'migration'],
        folderHints: ['repository', 'migrations', 'database', 'data'],
        symbolHints: ['dbcontext', 'repository', 'migration', 'query'],
    },
    {
        technology: 'Azure',
        filePatterns: ['azure', 'servicebus', 'functions'],
        folderHints: ['azure', 'cloud', 'infra'],
        symbolHints: ['servicebus', 'keyvault', 'blob', 'cosmos'],
    },
    {
        technology: 'Kubernetes',
        filePatterns: ['k8s', 'kubernetes', 'helm'],
        folderHints: ['k8s', 'kubernetes', 'deploy'],
        symbolHints: ['deployment', 'pod', 'cluster'],
    },
];

const DEFAULT_CONFIG_RULES: ConfigurationRankingRule = {
    configFileNames: ['package.json', 'tsconfig.json', 'launch.json', 'settings.json', 'appsettings.json', 'nuget.config', 'dockerfile', 'docker-compose.yml'],
    configExtensions: ['.json', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', '.env'],
    explicitConfigKeywords: ['config', 'configure', 'configuration', 'settings', 'environment', 'package', 'tsconfig', 'launch', 'version', 'build', 'pipeline'],
    entryPointFileNames: ['program.cs', 'main.ts', 'app.ts', 'startup.cs', 'app.module.ts', 'index.ts'],
};

const DEFAULT_DEPENDENCY_BOOST: DependencyBoostRule = {
    enabled: true,
    topSeedCount: 5,
    minSeedScore: 60,
    boostPerLinkedSeed: 3,
    maxBoost: 12,
};

const DEFAULT_RANKING_WEIGHTS: Readonly<Record<string, number>> = {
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
};

export class DomainRuleProvider implements IDomainRuleProvider {

    private readonly _config: DomainRuleConfiguration;

    constructor(
        private readonly _resourcesPath: string,
        private readonly _logger: ILogger,
    ) {
        this._config = this.loadConfiguration();
    }

    getConfiguration(): DomainRuleConfiguration {
        return this._config;
    }

    private loadConfiguration(): DomainRuleConfiguration {
        const configPath = path.join(this._resourcesPath, 'domain-rules.json');

        try {
            if (!fs.existsSync(configPath)) {
                this._logger.warn(`[DomainRuleProvider] Config not found at "${configPath}" - using built-in defaults.`);
                return this.buildDefaults();
            }

            const raw = fs.readFileSync(configPath, 'utf8');
            const data = JSON.parse(raw) as RawDomainConfig;
            const cfg = this.parseRaw(data);
            this._logger.info(
                `[DomainRuleProvider] Loaded ${cfg.domains.length} domain rule(s), ` +
                `${cfg.technologyBoosts.length} technology boost rule(s) from "${configPath}".`
            );
            return cfg;
        } catch (err) {
            this._logger.warn(
                `[DomainRuleProvider] Failed to load config - using defaults. Reason: ${err instanceof Error ? err.message : String(err)}`,
            );
            return this.buildDefaults();
        }
    }

    private parseRaw(data: RawDomainConfig): DomainRuleConfiguration {
        const domains = this.parseDomains(data.domains);
        const technologyBoosts = this.parseTechnologyBoosts(data.technologyBoosts);
        const rankingWeights = this.parseWeights(data.rankingWeights);
        const configurationRules = this.parseConfigurationRules(data.configurationRules);
        const dependencyBoost = this.parseDependencyBoost(data.dependencyBoost);

        return {
            domains: domains.length > 0 ? domains : DEFAULT_DOMAINS,
            technologyBoosts: technologyBoosts.length > 0 ? technologyBoosts : DEFAULT_TECHNOLOGY_BOOSTS,
            rankingWeights,
            configurationRules,
            dependencyBoost,
        };
    }

    private parseDomains(raw: RawDomainConfig['domains']): DomainRule[] {
        if (!Array.isArray(raw)) { return []; }
        return raw
            .filter(r => typeof r?.name === 'string' && Array.isArray(r.keywords) && r.keywords.length > 0)
            .map(r => ({
                name: String(r.name),
                keywords: this.cleanArray(r.keywords),
                folderHints: this.cleanArray(r.folderHints),
                symbolHints: this.cleanArray(r.symbolHints),
                technologyHints: this.cleanArray(r.technologyHints),
            }));
    }

    private parseTechnologyBoosts(raw: RawDomainConfig['technologyBoosts']): TechnologyBoostRule[] {
        if (!Array.isArray(raw)) { return []; }
        return raw
            .filter(r => typeof r?.technology === 'string')
            .map(r => ({
                technology: String(r.technology),
                filePatterns: this.cleanArray(r.filePatterns),
                folderHints: this.cleanArray(r.folderHints),
                symbolHints: this.cleanArray(r.symbolHints),
            }));
    }

    private parseWeights(raw: RawDomainConfig['rankingWeights']): Readonly<Record<string, number>> {
        if (!raw) { return DEFAULT_RANKING_WEIGHTS; }

        const result: Record<string, number> = { ...DEFAULT_RANKING_WEIGHTS };
        for (const [k, v] of Object.entries(raw)) {
            if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
                result[k] = v;
            }
        }

        return result;
    }

    private parseConfigurationRules(raw: RawDomainConfig['configurationRules']): ConfigurationRankingRule {
        if (!raw) { return DEFAULT_CONFIG_RULES; }
        return {
            configFileNames: this.cleanArray(raw.configFileNames, DEFAULT_CONFIG_RULES.configFileNames),
            configExtensions: this.cleanArray(raw.configExtensions, DEFAULT_CONFIG_RULES.configExtensions),
            explicitConfigKeywords: this.cleanArray(raw.explicitConfigKeywords, DEFAULT_CONFIG_RULES.explicitConfigKeywords),
            entryPointFileNames: this.cleanArray(raw.entryPointFileNames, DEFAULT_CONFIG_RULES.entryPointFileNames),
        };
    }

    private parseDependencyBoost(raw: RawDomainConfig['dependencyBoost']): DependencyBoostRule {
        if (!raw) { return DEFAULT_DEPENDENCY_BOOST; }
        return {
            enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_DEPENDENCY_BOOST.enabled,
            topSeedCount: this.safeInt(raw.topSeedCount, DEFAULT_DEPENDENCY_BOOST.topSeedCount),
            minSeedScore: this.safeInt(raw.minSeedScore, DEFAULT_DEPENDENCY_BOOST.minSeedScore),
            boostPerLinkedSeed: this.safeInt(raw.boostPerLinkedSeed, DEFAULT_DEPENDENCY_BOOST.boostPerLinkedSeed),
            maxBoost: this.safeInt(raw.maxBoost, DEFAULT_DEPENDENCY_BOOST.maxBoost),
        };
    }

    private cleanArray(values: unknown, fallback: string[] = []): string[] {
        if (!Array.isArray(values)) { return [...fallback]; }
        return values
            .filter(v => typeof v === 'string')
            .map(v => (v as string).trim().toLowerCase())
            .filter(v => v.length > 0);
    }

    private safeInt(value: unknown, fallback: number): number {
        if (typeof value !== 'number' || !Number.isFinite(value)) { return fallback; }
        const rounded = Math.round(value);
        return rounded < 0 ? fallback : rounded;
    }

    private buildDefaults(): DomainRuleConfiguration {
        return {
            domains: DEFAULT_DOMAINS,
            technologyBoosts: DEFAULT_TECHNOLOGY_BOOSTS,
            rankingWeights: DEFAULT_RANKING_WEIGHTS,
            configurationRules: DEFAULT_CONFIG_RULES,
            dependencyBoost: DEFAULT_DEPENDENCY_BOOST,
        };
    }
}
