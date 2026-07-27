import { IContextExporter } from '../../../interfaces/context/IContextExporter';
import { ContextPackage }   from '../../../models/context/ContextPackage';
import { ContextSection }   from '../../../models/context/ContextSection';
import { ContextFile }      from '../../../models/context/ContextFile';

/**
 * Serialises a ContextPackage as a structured Markdown document.
 *
 * The output is a pure function of its input — same package always produces
 * the same Markdown.  No filesystem access is performed.
 */
export class MarkdownContextExporter implements IContextExporter {

    readonly format = 'markdown';

    export(pkg: ContextPackage): string {
        const lines: string[] = [];

        lines.push(`# AI Context Package`);
        lines.push('');
        lines.push(`**Prompt:** ${pkg.prompt}`);
        lines.push(`**Assembled:** ${pkg.assembledAt}  |  **Elapsed:** ${pkg.elapsedMs}ms`);
        if (pkg.indexVersion) {
            lines.push(`**Index Version:** ${pkg.indexVersion}`);
        }
        lines.push('');

        // Budget table
        lines.push('## Token Budget');
        lines.push('');
        lines.push('| Metric | Value |');
        lines.push('|--------|-------|');
        lines.push(`| Max Tokens | ${pkg.budget.maxTokens.toLocaleString()} |`);
        lines.push(`| Reserved (prompt) | ${pkg.budget.reservedForPrompt.toLocaleString()} |`);
        lines.push(`| Available | ${pkg.budget.availableTokens.toLocaleString()} |`);
        lines.push(`| **Used** | **${pkg.summary.estimatedTotalTokens.toLocaleString()}** |`);
        lines.push(`| Usage % | ${pkg.summary.tokenBudgetUsedPct}% |`);
        lines.push('');

        // File sections
        for (const section of pkg.sections) {
            lines.push(...this._renderSection(section));
        }

        // Summary table
        lines.push('---');
        lines.push('');
        lines.push('## Summary');
        lines.push('');
        lines.push('| Metric | Value |');
        lines.push('|--------|-------|');
        lines.push(`| Files Included | ${pkg.summary.totalFilesIncluded} |`);
        lines.push(`| Files Excluded | ${pkg.summary.totalFilesExcluded} |`);
        lines.push(`| Files Evaluated | ${pkg.summary.totalFilesEvaluated} |`);
        lines.push(`| Coverage | ${pkg.summary.coveragePct}% |`);
        lines.push(`| Dependency Coverage | ${pkg.summary.dependencyCoverage}% |`);
        lines.push('');

        if (pkg.summary.excludedFiles.length > 0) {
            lines.push('### Excluded Files (first 10)');
            lines.push('');
            for (const ef of pkg.summary.excludedFiles.slice(0, 10)) {
                lines.push(`- \`${ef.relativePath}\` — ${ef.reason}`);
            }
            lines.push('');
        }

        return lines.join('\n');
    }

    private _renderSection(section: ContextSection): string[] {
        const lines: string[] = [];
        lines.push(`## ${section.title}`);
        lines.push('');
        lines.push(`_${section.files.length} file(s) · ~${section.totalTokens.toLocaleString()} tokens_`);
        lines.push('');

        for (const file of section.files) {
            lines.push(...this._renderFile(file));
        }

        return lines;
    }

    private _renderFile(file: ContextFile): string[] {
        const lines: string[] = [];

        lines.push(`### \`${file.relativePath}\``);
        lines.push('');
        lines.push(
            `- **Language:** ${file.language}  |  **Lines:** ${file.lineCount}  |  ` +
            `**Tokens:** ~${file.estimatedTokens.toLocaleString()}  |  ` +
            `**Relevance:** ${file.relevanceScore}/100 (${file.confidence}% confidence)`
        );

        if (file.isSummarized && file.summary) {
            lines.push('');
            lines.push('> _File is summarised (exceeds token threshold)_');
            lines.push('');
            lines.push(`**Purpose:** ${file.summary.purpose}`);
            if (file.summary.classes.length > 0) {
                lines.push(`**Classes/Interfaces:** ${file.summary.classes.join(', ')}`);
            }
            if (file.summary.methods.length > 0) {
                lines.push(`**Methods:** ${file.summary.methods.join(', ')}`);
            }
        } else if (file.symbols.length > 0) {
            lines.push(`- **Symbols:** ${file.symbols.slice(0, 8).join(', ')}`);
        }

        lines.push('');

        return lines;
    }
}
