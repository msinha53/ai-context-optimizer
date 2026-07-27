import { ISmartContextGenerator, SmartContextGeneratorContext } from '../../../interfaces/smartcontext/ISmartContextGenerator';
import { ContextFile }         from '../../../models/context/ContextFile';
import { ScoringResult }       from '../../../models/relevance/ScoringResult';
import { SmartContextSection } from '../../../models/smartcontext/SmartContextSection';

/** File extensions that identify configuration artefacts. */
const CONFIG_EXTENSIONS = new Set([
    '.json', '.yaml', '.yml', '.xml', '.env', '.config',
    '.toml', '.ini', '.properties', '.csproj', '.sln', '.editorconfig',
]);

/** Patterns that suggest a value or key should be masked. */
const SECRET_PATTERN = /password|secret|apikey|api_key|token|credential|connectionstring|conn_str|private/i;

/**
 * Produces a Configuration section for configuration files.
 *
 * Generates: configuration keys, environment variables, settings entries.
 * Masks secret-looking values before they reach the dashboard or AI prompt.
 *
 * Only fires for files whose extension or inclusionReason indicate configuration.
 */
export class ConfigurationGenerator implements ISmartContextGenerator {

    readonly generatorId = 'ConfigurationGenerator';
    readonly priority    = 80;

    generate(
        contextFile:   ContextFile,
        scoringResult: ScoringResult | null,
        context:       SmartContextGeneratorContext,
    ): SmartContextSection | null {
        const ext = contextFile.fileName.includes('.')
            ? '.' + contextFile.fileName.split('.').pop()!.toLowerCase()
            : '';
        const isConfig = CONFIG_EXTENSIONS.has(ext) ||
                         contextFile.inclusionReason === 'configuration';

        if (!isConfig) { return null; }

        // Infer source from extension
        const source = this.inferSource(ext);

        // Build config entries from symbols (keys/settings detected during indexing)
        const configItems = contextFile.symbols.slice(0, 10).map(sym => {
            const isMasked = SECRET_PATTERN.test(sym);
            return isMasked ? `  • ${sym} = [MASKED]` : `  • ${sym}`;
        });

        const headerCount = configItems.length > 0
            ? `${configItems.length} items`
            : `${contextFile.symbolCount} symbol(s) detected`;

        const lines = [
            `Config (${contextFile.fileName}) [${source}] — ${headerCount}:`,
            ...configItems,
        ];

        const content = lines.join('\n');
        return {
            generatorId: this.generatorId,
            title:       'Configuration',
            content,
            tokens:      Math.ceil(content.length / 4),
            priority:    this.priority,
            itemCount:   configItems.length,
        };
    }

    private inferSource(ext: string): string {
        const map: Record<string, string> = {
            '.json': 'json', '.yaml': 'yaml', '.yml': 'yaml',
            '.xml': 'xml', '.env': 'env', '.toml': 'toml',
            '.ini': 'ini', '.properties': 'properties',
            '.csproj': 'msbuild', '.sln': 'msbuild',
        };
        return map[ext] ?? 'config';
    }
}
