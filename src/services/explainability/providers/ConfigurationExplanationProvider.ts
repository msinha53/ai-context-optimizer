import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';

/** Configuration file extensions (lowercase). */
const CONFIG_EXTENSIONS = new Set([
    '.json', '.yaml', '.yml', '.xml', '.config', '.toml', '.env',
    '.ini', '.properties', '.csproj', '.sln', '.editorconfig',
]);

/**
 * Emits ConfigurationMatch reasons for files whose extension identifies them
 * as configuration artefacts.
 */
export class ConfigurationExplanationProvider implements IExplanationProvider {

    readonly providerId = 'ConfigurationExplanationProvider';
    readonly category   = ExplanationCategory.Configuration;

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const file = candidate.candidate.file;
        const ext  = file.relativePath.toLowerCase().lastIndexOf('.')
            !== -1
            ? '.' + file.relativePath.toLowerCase().split('.').pop()!
            : '';

        if (!CONFIG_EXTENSIONS.has(ext)) { return []; }

        // Check inclusion reason from context package for a stronger signal
        const contextFile = context.contextPackage.sections
            .flatMap(s => s.files)
            .find(f => f.relativePath === file.relativePath);

        const inclusionReason = contextFile?.inclusionReason ?? 'configuration';

        return [{
            category:   ExplanationCategory.Configuration,
            reasonType: ExplanationReasonType.ConfigurationMatch,
            reason:     `Configuration file (${ext})`,
            confidence: 85,
            evidence:   `${file.fileName} — section: ${inclusionReason}`,
            weight:     CATEGORY_WEIGHT[ExplanationCategory.Configuration],
        }];
    }
}
