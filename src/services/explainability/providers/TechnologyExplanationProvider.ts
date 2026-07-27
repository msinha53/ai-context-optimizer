import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';

/**
 * Emits TechnologyMatch reasons when a technology detected in the prompt
 * is reflected in the file's path, name, or symbols.
 */
export class TechnologyExplanationProvider implements IExplanationProvider {

    readonly providerId = 'TechnologyExplanationProvider';
    readonly category   = ExplanationCategory.Technology;

    /** Lowercase keyword fragments associated with each technology name. */
    private static readonly TECH_SIGNALS: Readonly<Record<string, string[]>> = {
        dotnet:     ['dotnet', 'csharp', 'aspnet', '.cs', '.csproj'],
        angular:    ['angular', 'component', 'module', 'directive', 'service'],
        react:      ['react', 'jsx', 'tsx', 'component', 'hook'],
        signalr:    ['signalr', 'hub', 'realtime'],
        kafka:      ['kafka', 'producer', 'consumer', 'topic'],
        postgresql: ['postgres', 'npgsql', 'psql'],
        azure:      ['azure', 'cosmos', 'blob', 'servicebus'],
        docker:     ['docker', 'dockerfile', 'compose'],
        kubernetes: ['kubernetes', 'k8s', 'kubectl', 'helm'],
        rest:       ['controller', 'endpoint', 'http', 'api'],
        graphql:    ['graphql', 'resolver', 'schema'],
        sql:        ['repository', 'migration', 'dbcontext', 'sql'],
        typescript: ['types', 'interfaces', '.ts'],
        javascript: ['nodejs', '.js', 'npm'],
        json:       ['.json', 'serializ', 'jsonconvert'],
        yaml:       ['.yaml', '.yml'],
    };

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const ia = context.intentAnalysis;
        if (!ia || ia.technologies.length === 0) { return []; }

        const reasons: ExplanationReason[] = [];
        const file      = candidate.candidate.file;
        const pathLower  = file.relativePath.toLowerCase();
        // Symbols from context package
        const ctxFile = context.contextPackage.sections
            .flatMap(s => s.files)
            .find(f => f.relativePath === file.relativePath);
        const symbolsStr = (ctxFile?.symbols ?? []).join(' ').toLowerCase();
        const searchable = pathLower + ' ' + symbolsStr;

        const emitted = new Set<string>();

        for (const tech of ia.technologies) {
            const techKey    = tech.toLowerCase();
            if (emitted.has(techKey)) { continue; }

            const signals = TechnologyExplanationProvider.TECH_SIGNALS[techKey] ?? [techKey];
            const matched = signals.find(sig => searchable.includes(sig));

            if (matched) {
                emitted.add(techKey);
                reasons.push({
                    category:   ExplanationCategory.Technology,
                    reasonType: ExplanationReasonType.TechnologyMatch,
                    reason:     `Technology: ${tech}`,
                    confidence: 82,
                    evidence:   `"${matched}" detected in ${file.fileName}`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.Technology],
                });
            }
        }

        return reasons;
    }
}
