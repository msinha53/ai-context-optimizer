import { IRelevanceScorer }  from '../../../interfaces/relevance/IRelevanceScorer';
import { ScoringCategory }   from '../../../models/relevance/ScoringCategory';
import { RelevanceContext }  from '../../../models/relevance/RelevanceContext';
import { RelevanceCandidate } from '../../../models/relevance/RelevanceCandidate';

// ── Pattern sets ─────────────────────────────────────────────────────────────

/** Entry-point file stems (language-agnostic). */
const ENTRY_POINT_RE = /^(program|main|app|index|startup|bootstrap|application)$/;

/** Configuration file name prefixes/patterns. */
const CONFIG_RE = /^(appsettings|settings|config|configuration|\.env|env)/;

/** Well-known build and project file names. */
const BUILD_FILES = new Set([
    'package.json', 'tsconfig.json', 'tsconfig.build.json', 'webpack.config.js',
    'vite.config.ts', 'jest.config.js', 'jest.config.ts', 'rollup.config.js',
    '.eslintrc.json', '.eslintrc.js', 'babel.config.js', 'babel.config.json',
    '.babelrc', 'nuget.config', 'global.json', 'launch.json', 'tasks.json',
    'settings.json', '.editorconfig', '.prettierrc', 'dockerfile', 'docker-compose.yml',
]);

/** File extensions that always indicate configuration content. */
const CONFIG_EXTENSIONS = new Set(['.json', '.yaml', '.yml', '.toml', '.ini', '.env', '.cfg', '.conf']);

// ── Scorer ───────────────────────────────────────────────────────────────────

/**
 * Scores files that are structurally important configuration or entry-point
 * files, independent of the query keywords.
 *
 * Score tiers:
 *   100 — recognised configuration file (appsettings, .env, …)
 *    80 — entry-point file (program, main, app, index, …)
 *    60 — well-known build / project file (package.json, tsconfig.json, …)
 *    40 — any file with a configuration extension (.json, .yaml, …)
 *     0 — none of the above
 *
 * The low default weight (5%) prevents these files from dominating results
 * for queries that are not configuration-related.
 */
export class ConfigurationScorer implements IRelevanceScorer {

    getName(): string { return 'ConfigurationScorer'; }

    getCategory(): ScoringCategory { return ScoringCategory.Configuration; }

    calculateScore(context: RelevanceContext, candidate: RelevanceCandidate): number {
        const name = candidate.file.fileName.toLowerCase();
        const ext  = candidate.file.extension.toLowerCase();
        const cfg  = context.domainRules.configurationRules;

        // Remove leading dot from extension for stem extraction
        const stemRaw = name.lastIndexOf('.') >= 0 ? name.slice(0, name.lastIndexOf('.')) : name;
        const isConfigLike =
            CONFIG_RE.test(stemRaw) ||
            ENTRY_POINT_RE.test(stemRaw) ||
            BUILD_FILES.has(name) ||
            CONFIG_EXTENSIONS.has(ext) ||
            cfg.configFileNames.includes(name) ||
            cfg.configExtensions.includes(ext);

        if (context.isConfigurationRequest) {
            return isConfigLike ? 100 : 35;
        }

        return isConfigLike ? 0 : 100;
    }

    describeContribution(context: RelevanceContext, candidate: RelevanceCandidate): string | null {
        const fileName = candidate.file.fileName.toLowerCase();
        const ext = candidate.file.extension.toLowerCase();
        const cfg = context.domainRules.configurationRules;
        const isConfigLike =
            cfg.configFileNames.includes(fileName) ||
            cfg.configExtensions.includes(ext) ||
            fileName === 'package.json' ||
            fileName === 'tsconfig.json' ||
            fileName === 'settings.json' ||
            fileName === 'launch.json';

        if (context.isConfigurationRequest && isConfigLike) {
            return `Configuration intent: explicit boost for ${candidate.file.fileName}`;
        }
        if (!context.isConfigurationRequest && !isConfigLike) {
            return 'Configuration penalty: non-config source file favored';
        }
        return null;
    }
}
