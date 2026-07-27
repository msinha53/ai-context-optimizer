import * as fs   from 'fs';
import * as path from 'path';
import {
    IIntentRuleConfigurationProvider,
    IntentRuleConfiguration,
    ConfidenceWeights,
} from '../../../interfaces/intent/IIntentRuleConfigurationProvider';
import { IntentRule }     from '../../../models/intent/IntentRule';
import { TechnologyRule } from '../../../models/intent/TechnologyRule';
import { OperationRule }  from '../../../models/intent/OperationRule';
import { SynonymRule }    from '../../../models/intent/SynonymRule';
import { StopWordRule }   from '../../../models/intent/StopWordRule';
import { ILogger }        from '../../../models/ILogger';

// ── Internal JSON shape ───────────────────────────────────────────────────────

interface RawConfig {
    intents?:            Array<{ name?: string; actionKeywords?: string[]; keywords?: string[]; confidence?: number }>;
    technologies?:       Array<{ name?: string; keywords?: string[] }>;
    operations?:         Array<{ name?: string; keywords?: string[] }>;
    synonyms?:           Array<{ canonical?: string; synonyms?: string[] }>;
    stopWords?:          { words?: string[] };
    confidenceWeights?:  Partial<ConfidenceWeights>;
}

// ── Default rules (used when JSON is missing or invalid) ──────────────────────

/**
 * Action verbs per intent — these receive 60% weight and always dominate.
 * Domain keywords receive 25% weight and never override a matched action verb.
 */
const DEFAULT_INTENTS: IntentRule[] = [
    {
        name: 'BugFix',
        actionKeywords: ['fix', 'fixing', 'fixed', 'repair', 'resolve', 'patch', 'debug', 'debugging', 'correct', 'troubleshoot'],
        keywords:       ['bug', 'issue', 'error', 'exception', 'crash', 'fail', 'failure', 'broken', 'wrong', 'incorrect', 'problem', 'defect', 'regression'],
        confidence: 90,
    },
    {
        name: 'FeatureDevelopment',
        actionKeywords: ['create', 'build', 'implement', 'implementing', 'add', 'develop', 'generate', 'introduce', 'enable', 'scaffold', 'bootstrap'],
        keywords:       ['new', 'feature', 'functionality', 'support', 'capability'],
        confidence: 85,
    },
    {
        name: 'Refactoring',
        actionKeywords: ['refactor', 'refactoring', 'refactored', 'restructure', 'simplify', 'cleanup', 'clean', 'rewrite', 'reorganize', 'improve', 'enhance', 'strengthen', 'extract', 'rename', 'split', 'merge'],
        keywords:       ['solid', 'dry', 'clean code', 'technical debt', 'code quality', 'maintainability'],
        confidence: 85,
    },
    {
        name: 'Performance',
        actionKeywords: ['optimize', 'optimizing', 'optimized', 'tune', 'profile', 'benchmark', 'accelerate', 'speed up'],
        keywords:       ['performance', 'slow', 'fast', 'speed', 'latency', 'efficient', 'throughput', 'memory', 'cpu', 'bottleneck', 'cache'],
        confidence: 80,
    },
    {
        name: 'CodeReview',
        actionKeywords: ['review', 'reviewing', 'inspect', 'audit', 'evaluate', 'assess'],
        keywords:       ['quality', 'correctness', 'best practices', 'code smell', 'convention'],
        confidence: 80,
    },
    {
        name: 'CodeNavigation',
        actionKeywords: ['find', 'locate', 'navigate', 'browse', 'where', 'show', 'list', 'search'],
        keywords:       ['file', 'class', 'method', 'symbol', 'reference', 'usage', 'definition'],
        confidence: 75,
    },
    {
        name: 'Learning',
        actionKeywords: ['explain', 'explaining', 'understand', 'describe', 'clarify', 'elaborate', 'what', 'how', 'why'],
        keywords:       ['overview', 'detail', 'meaning', 'example', 'documentation', 'concept'],
        confidence: 75,
    },
    {
        name: 'Configuration',
        actionKeywords: ['configure', 'setup', 'install', 'initialise', 'initialize', 'set up', 'enable', 'disable'],
        keywords:       ['config', 'setting', 'settings', 'environment', 'env', 'appsettings', 'properties', 'variable'],
        confidence: 80,
    },
    {
        name: 'Testing',
        actionKeywords: ['test', 'testing', 'write test', 'generate test', 'mock', 'verify', 'validate', 'assert', 'cover'],
        keywords:       ['unit', 'integration', 'spec', 'xunit', 'nunit', 'jest', 'mocha', 'fixture', 'coverage'],
        confidence: 85,
    },
    {
        name: 'Documentation',
        actionKeywords: ['document', 'documenting', 'annotate', 'comment', 'write docs'],
        keywords:       ['readme', 'wiki', 'jsdoc', 'xmldoc', 'swagger', 'openapi', 'api docs'],
        confidence: 75,
    },
    {
        name: 'Security',
        actionKeywords: ['secure', 'securing', 'scan', 'pentest', 'harden', 'mitigate', 'sanitize', 'encrypt'],
        keywords:       ['security', 'vulnerability', 'auth', 'authentication', 'authorization', 'permission', 'access', 'token', 'injection', 'xss', 'csrf', 'owasp', 'secret', 'credential'],
        confidence: 80,
    },
    {
        name: 'Deployment',
        actionKeywords: ['deploy', 'deploying', 'release', 'publish', 'ship', 'rollout', 'provision'],
        keywords:       ['pipeline', 'ci', 'cd', 'artifact', 'container', 'cluster', 'rollback', 'docker', 'kubernetes'],
        confidence: 80,
    },
    {
        name: 'Architecture',
        actionKeywords: ['design', 'designing', 'architect', 'architecting', 'plan', 'structure', 'model'],
        keywords:       ['architecture', 'pattern', 'system design', 'diagram', 'component', 'module', 'layer', 'service'],
        confidence: 80,
    },
];

const DEFAULT_TECHNOLOGIES: TechnologyRule[] = [
    { name: 'DotNet',      keywords: ['dotnet', 'csharp', 'aspnet', 'linq', 'efcore'] },
    { name: 'Angular',     keywords: ['angular', 'ngmodule', 'rxjs', 'injectable'] },
    { name: 'React',       keywords: ['react', 'jsx', 'usestate', 'useeffect', 'redux'] },
    { name: 'SignalR',     keywords: ['signalr', 'hub', 'hubconnection'] },
    { name: 'Kafka',       keywords: ['kafka', 'topic', 'producer', 'consumer', 'broker'] },
    { name: 'PostgreSQL',  keywords: ['postgresql', 'postgres', 'npgsql'] },
    { name: 'Azure',       keywords: ['azure', 'cosmos', 'servicebus', 'functions'] },
    { name: 'Docker',      keywords: ['docker', 'dockerfile', 'compose'] },
    { name: 'Kubernetes',  keywords: ['kubernetes', 'k8s', 'kubectl', 'helm', 'pod'] },
    { name: 'REST',        keywords: ['rest', 'api', 'swagger', 'openapi', 'httpclient'] },
    { name: 'GraphQL',     keywords: ['graphql', 'resolver', 'apollo'] },
    { name: 'SQL',         keywords: ['sql', 'select', 'insert', 'join', 'migration'] },
    { name: 'TypeScript',  keywords: ['typescript', 'tsconfig', 'interface', 'generics'] },
    { name: 'JavaScript',  keywords: ['javascript', 'nodejs', 'npm', 'webpack'] },
    { name: 'JSON',        keywords: ['json', 'jsonobject', 'serialize', 'deserialize'] },
    { name: 'YAML',        keywords: ['yaml', 'yml'] },
];

const DEFAULT_OPERATIONS: OperationRule[] = [
    { name: 'Fix',       keywords: ['fix', 'repair', 'resolve', 'patch', 'debug'] },
    { name: 'Create',    keywords: ['create', 'new', 'add', 'generate', 'scaffold'] },
    { name: 'Update',    keywords: ['update', 'modify', 'change', 'edit', 'alter'] },
    { name: 'Delete',    keywords: ['delete', 'remove', 'drop', 'destroy'] },
    { name: 'Optimize',  keywords: ['optimize', 'tune', 'accelerate'] },
    { name: 'Explain',   keywords: ['explain', 'describe', 'clarify', 'elaborate'] },
    { name: 'Analyze',   keywords: ['analyze', 'check', 'inspect', 'audit'] },
    { name: 'Find',      keywords: ['find', 'search', 'locate', 'lookup', 'where'] },
    { name: 'Refactor',  keywords: ['refactor', 'reorganize', 'restructure', 'simplify'] },
    { name: 'Implement', keywords: ['implement', 'code', 'develop', 'write'] },
    { name: 'Review',    keywords: ['review', 'evaluate', 'assess'] },
    { name: 'Debug',     keywords: ['debug', 'debugging', 'troubleshoot', 'diagnose'] },
    { name: 'Design',    keywords: ['design', 'architect', 'plan', 'model'] },
    { name: 'Document',  keywords: ['document', 'annotate', 'comment'] },
    { name: 'Validate',  keywords: ['validate', 'verify', 'test'] },
    { name: 'Rename',    keywords: ['rename', 'move', 'relocate'] },
    { name: 'Extract',   keywords: ['extract', 'pull out', 'separate'] },
    { name: 'Split',     keywords: ['split', 'divide', 'break down', 'decompose'] },
    { name: 'Merge',     keywords: ['merge', 'combine', 'consolidate', 'unify'] },
];

const DEFAULT_SYNONYMS: SynonymRule[] = [
    { canonical: 'fix',       synonyms: ['repair', 'resolve', 'correct', 'patch', 'debug', 'troubleshoot'] },
    { canonical: 'refactor',  synonyms: ['refactoring', 'refactored', 'restructure', 'clean up', 'cleanup'] },
    { canonical: 'optimize',  synonyms: ['optimizing', 'optimized', 'optimise', 'tune', 'accelerate'] },
    { canonical: 'review',    synonyms: ['reviewing', 'inspect', 'audit', 'evaluate', 'assess'] },
    { canonical: 'implement', synonyms: ['implementing', 'implementation'] },
    { canonical: 'debug',     synonyms: ['debugging', 'diagnose', 'troubleshoot'] },
    { canonical: 'design',    synonyms: ['designing', 'architect', 'architecting', 'plan'] },
    { canonical: 'improve',   synonyms: ['improving', 'improved', 'enhance', 'strengthen'] },
    { canonical: 'explain',   synonyms: ['explaining', 'describe', 'clarify', 'elaborate', 'detail'] },
    { canonical: 'find',      synonyms: ['search', 'locate', 'lookup', 'browse', 'navigate'] },
    { canonical: 'create',    synonyms: ['build', 'make', 'generate', 'scaffold', 'develop'] },
    { canonical: 'delete',    synonyms: ['remove', 'drop', 'destroy', 'purge'] },
    { canonical: 'update',    synonyms: ['modify', 'change', 'edit', 'alter', 'revise'] },
];

const DEFAULT_STOP_WORDS: StopWordRule = {
    words: [
        'the', 'a', 'an', 'please', 'can', 'could', 'would', 'should',
        'help', 'kindly', 'i', 'me', 'my', 'we', 'our', 'you', 'your',
        'it', 'its', 'this', 'that', 'these', 'those',
        'is', 'are', 'was', 'were', 'be', 'been', 'being',
        'have', 'has', 'had', 'do', 'does', 'did',
        'will', 'shall', 'may', 'might', 'must', 'need', 'ought',
        'to', 'of', 'in', 'on', 'at', 'by', 'for', 'with', 'about',
        'as', 'into', 'and', 'but', 'or', 'nor', 'not', 'so', 'yet',
        'than', 'too', 'very', 'just', 'also', 'then', 'now', 'all',
    ],
};

const DEFAULT_WEIGHTS: ConfidenceWeights = {
    actionMatch:     0.60,
    domainMatch:     0.25,
    technologyMatch: 0.10,
    contextBonus:    0.05,
};

// ── Provider ──────────────────────────────────────────────────────────────────

/**
 * Loads `intent-rules.json` from the resources folder once at construction,
 * validates its shape, and exposes the result as a cached configuration.
 *
 * Falls back to built-in defaults automatically — no user action required.
 */
export class IntentRuleConfigurationProvider implements IIntentRuleConfigurationProvider {

    private readonly _config: IntentRuleConfiguration;

    constructor(
        private readonly _resourcesPath: string,
        private readonly _logger: ILogger,
    ) {
        this._config = this.loadConfiguration();
    }

    // ── IIntentRuleConfigurationProvider ─────────────────────────────────────

    getConfiguration(): IntentRuleConfiguration {
        return this._config;
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private loadConfiguration(): IntentRuleConfiguration {
        const configPath = path.join(this._resourcesPath, 'intent-rules.json');

        try {
            if (!fs.existsSync(configPath)) {
                this._logger.warn(
                    `[IntentRuleConfigurationProvider] Config not found at "${configPath}" — using built-in defaults.`
                );
                return this.buildDefaults();
            }

            const raw  = fs.readFileSync(configPath, 'utf8');
            const data = JSON.parse(raw) as RawConfig;
            const cfg  = this.parseRaw(data);

            this._logger.info(
                `[IntentRuleConfigurationProvider] Loaded ${cfg.intents.length} intent rule(s), ` +
                `${cfg.technologies.length} technology rule(s), ` +
                `${cfg.operations.length} operation rule(s) from "${configPath}".`
            );

            return cfg;

        } catch (err) {
            this._logger.warn(
                `[IntentRuleConfigurationProvider] Failed to load config — using built-in defaults. Reason: ${err instanceof Error ? err.message : String(err)}`
            );
            return this.buildDefaults();
        }
    }

    private parseRaw(data: RawConfig): IntentRuleConfiguration {
        const intents      = this.parseIntents(data.intents);
        const technologies = this.parseTechnologies(data.technologies);
        const operations   = this.parseOperations(data.operations);
        const synonyms     = this.parseSynonyms(data.synonyms);
        const stopWords    = this.parseStopWords(data.stopWords);
        const weights      = this.parseWeights(data.confidenceWeights);

        // Fall back section-by-section if a section is empty / malformed
        return {
            intents:           intents.length      > 0 ? intents      : DEFAULT_INTENTS,
            technologies:      technologies.length > 0 ? technologies : DEFAULT_TECHNOLOGIES,
            operations:        operations.length   > 0 ? operations   : DEFAULT_OPERATIONS,
            synonyms:          synonyms.length     > 0 ? synonyms     : DEFAULT_SYNONYMS,
            stopWords:         stopWords.words.length > 0 ? stopWords : DEFAULT_STOP_WORDS,
            confidenceWeights: weights,
        };
    }

    private parseIntents(raw: RawConfig['intents']): IntentRule[] {
        if (!Array.isArray(raw)) { return []; }
        return raw
            .filter(r => typeof r.name === 'string' && (
                (Array.isArray(r.actionKeywords) && r.actionKeywords.length > 0) ||
                (Array.isArray(r.keywords) && r.keywords.length > 0)
            ))
            .map(r => ({
                name:           r.name as string,
                actionKeywords: Array.isArray(r.actionKeywords)
                    ? (r.actionKeywords as string[]).map(k => k.toLowerCase())
                    : [],
                keywords:       Array.isArray(r.keywords)
                    ? (r.keywords as string[]).map(k => k.toLowerCase())
                    : [],
                confidence:     typeof r.confidence === 'number' ? Math.min(100, Math.max(0, r.confidence)) : 70,
            }));
    }

    private parseTechnologies(raw: RawConfig['technologies']): TechnologyRule[] {
        if (!Array.isArray(raw)) { return []; }
        return raw
            .filter(r => typeof r.name === 'string' && Array.isArray(r.keywords) && r.keywords.length > 0)
            .map(r => ({
                name:     r.name as string,
                keywords: (r.keywords as string[]).map(k => k.toLowerCase()),
            }));
    }

    private parseOperations(raw: RawConfig['operations']): OperationRule[] {
        if (!Array.isArray(raw)) { return []; }
        return raw
            .filter(r => typeof r.name === 'string' && Array.isArray(r.keywords) && r.keywords.length > 0)
            .map(r => ({
                name:     r.name as string,
                keywords: (r.keywords as string[]).map(k => k.toLowerCase()),
            }));
    }

    private parseSynonyms(raw: RawConfig['synonyms']): SynonymRule[] {
        if (!Array.isArray(raw)) { return []; }
        return raw
            .filter(r => typeof r.canonical === 'string' && Array.isArray(r.synonyms) && r.synonyms.length > 0)
            .map(r => ({
                canonical: (r.canonical as string).toLowerCase(),
                synonyms:  (r.synonyms as string[]).map(s => s.toLowerCase()),
            }));
    }

    private parseStopWords(raw: RawConfig['stopWords']): StopWordRule {
        if (!raw || !Array.isArray(raw.words) || raw.words.length === 0) {
            return { words: [] };
        }
        return { words: raw.words.map(w => w.toLowerCase()) };
    }

    private parseWeights(raw: RawConfig['confidenceWeights']): ConfidenceWeights {
        if (!raw) { return DEFAULT_WEIGHTS; }
        const w = {
            actionMatch:     typeof raw.actionMatch     === 'number' ? raw.actionMatch     : DEFAULT_WEIGHTS.actionMatch,
            domainMatch:     typeof raw.domainMatch     === 'number' ? raw.domainMatch     : DEFAULT_WEIGHTS.domainMatch,
            technologyMatch: typeof raw.technologyMatch === 'number' ? raw.technologyMatch : DEFAULT_WEIGHTS.technologyMatch,
            contextBonus:    typeof raw.contextBonus    === 'number' ? raw.contextBonus    : DEFAULT_WEIGHTS.contextBonus,
        };
        // Ensure weights sum to ≈1; if not, fall back to defaults silently
        const sum = w.actionMatch + w.domainMatch + w.technologyMatch + w.contextBonus;
        return (Math.abs(sum - 1) < 0.05) ? w : DEFAULT_WEIGHTS;
    }

    private buildDefaults(): IntentRuleConfiguration {
        return {
            intents:           DEFAULT_INTENTS,
            technologies:      DEFAULT_TECHNOLOGIES,
            operations:        DEFAULT_OPERATIONS,
            synonyms:          DEFAULT_SYNONYMS,
            stopWords:         DEFAULT_STOP_WORDS,
            confidenceWeights: DEFAULT_WEIGHTS,
        };
    }
}
