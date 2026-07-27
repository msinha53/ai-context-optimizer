export interface DomainRule {
    readonly name: string;
    readonly keywords: string[];
    readonly folderHints: string[];
    readonly symbolHints: string[];
    readonly technologyHints: string[];
}

export interface TechnologyBoostRule {
    readonly technology: string;
    readonly filePatterns: string[];
    readonly folderHints: string[];
    readonly symbolHints: string[];
}

export interface ConfigurationRankingRule {
    readonly configFileNames: string[];
    readonly configExtensions: string[];
    readonly explicitConfigKeywords: string[];
    readonly entryPointFileNames: string[];
}

export interface DependencyBoostRule {
    readonly enabled: boolean;
    readonly topSeedCount: number;
    readonly minSeedScore: number;
    readonly boostPerLinkedSeed: number;
    readonly maxBoost: number;
}

export interface DomainRuleConfiguration {
    readonly domains: DomainRule[];
    readonly technologyBoosts: TechnologyBoostRule[];
    readonly rankingWeights: Readonly<Record<string, number>>;
    readonly configurationRules: ConfigurationRankingRule;
    readonly dependencyBoost: DependencyBoostRule;
}
