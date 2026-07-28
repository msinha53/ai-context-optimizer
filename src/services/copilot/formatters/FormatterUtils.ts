import { CopilotPromptRequest } from '../../../models/copilot/CopilotPromptRequest';
import { CopilotPromptSection } from '../../../models/copilot/CopilotPromptSection';
import { BudgetMode, ContextBudgetStrategyResult } from '../../../models/context/ContextBudgetStrategyResult';
import { TargetScope } from '../../../models/context/TargetScope';

/** Estimates token count using the same formula as the rest of the pipeline. */
export function estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
}

/** Builds a CopilotPromptSection with automatic token estimation. */
export function makeSection(
    id:       string,
    title:    string,
    content:  string,
    priority: number,
    included: boolean = true,
): CopilotPromptSection {
    return { id, title, content, tokens: estimateTokens(content), priority, included };
}

/** Renders the user prompt section. */
export function buildUserPromptSection(request: CopilotPromptRequest): CopilotPromptSection {
    const content = `## Your Task\n\n${request.aiResponse.request.prompt}`;
    return makeSection('user-prompt', 'Your Task', content, 10);
}

/** Renders the intent summary section. */
export function buildIntentSection(
    request:  CopilotPromptRequest,
    maxKw:    number = 8,
): CopilotPromptSection {
    const ia = request.aiResponse.intentAnalysis;
    if (!ia) {
        return makeSection('intent-summary', 'Intent Summary', '## Intent Summary\n\n*Not available.*', 20, false);
    }

    const lines: string[] = ['## Intent Summary', ''];
    lines.push(`**Primary intent:** ${ia.primaryIntent} (${ia.confidence}% confidence)`);

    if (ia.secondaryIntents.length > 0) {
        lines.push(`**Secondary:** ${ia.secondaryIntents.slice(0, 3).join(', ')}`);
    }
    if (ia.keywords.length > 0) {
        const kws = ia.keywords.slice(0, maxKw).map(k => k.canonical).join(', ');
        lines.push(`**Keywords:** ${kws}`);
    }
    if (ia.matchedRules.length > 0) {
        lines.push(`**Matched rules:** ${ia.matchedRules.slice(0, 4).join(', ')}`);
    }

    return makeSection('intent-summary', 'Intent Summary', lines.join('\n'), 20);
}

/** Renders the technologies section. */
export function buildTechnologiesSection(
    request: CopilotPromptRequest,
    maxItems: number = 8,
): CopilotPromptSection {
    const ia = request.aiResponse.intentAnalysis;
    const techs = ia?.technologies ?? [];

    if (techs.length === 0) {
        return makeSection('top-technologies', 'Technologies', '## Technologies\n\n*None detected.*', 30, false);
    }

    const lines = ['## Technologies', ''];
    techs.slice(0, maxItems).forEach(t => lines.push(`- ${t}`));
    return makeSection('top-technologies', 'Technologies', lines.join('\n'), 30);
}

/** Renders the operations section. */
export function buildOperationsSection(
    request:  CopilotPromptRequest,
    maxItems: number = 8,
): CopilotPromptSection {
    const ia  = request.aiResponse.intentAnalysis;
    const ops = ia?.operations ?? [];

    if (ops.length === 0) {
        return makeSection('top-operations', 'Operations', '## Operations\n\n*None detected.*', 40, false);
    }

    const lines = ['## Operations', ''];
    ops.slice(0, maxItems).forEach(o => lines.push(`- ${o}`));
    return makeSection('top-operations', 'Operations', lines.join('\n'), 40);
}

/** Renders the selected files section. */
export function buildSelectedFilesSection(
    request:  CopilotPromptRequest,
    maxFiles: number = 10,
): CopilotPromptSection {
    const pkg   = request.aiResponse.contextPackage;
    const files = pkg.sections.flatMap(s => s.files);
    const shown = files.slice(0, maxFiles);

    if (shown.length === 0) {
        const content = [
            '## Selected Files',
            '',
            '*No sufficiently relevant files were selected from this workspace for the current prompt.*',
            '',
            'Try one of these to improve context quality:',
            '- Add specific target file/class/module names in your prompt.',
            '- Open the target application workspace (if you are currently in a tooling repo).',
            '- Run the prompt again after indexing the correct project files.',
        ].join('\n');
        return makeSection('selected-files', 'Selected Files', content, 50, true);
    }

    const total   = pkg.summary.estimatedTotalTokens;
    const lines   = [`## Selected Files (${shown.length}/${files.length} files, ~${total.toLocaleString()} tokens)`, ''];
    const roleMap = request.aiResponse.fileRoles;
    for (const f of shown) {
        const role = roleMap?.get(f.relativePath);
        const label = role !== undefined ? ` [${role}]` : (f.inclusionReason ? ` [${f.inclusionReason}]` : '');
        const tokenHint = f.isSummarized && f.originalEstimatedTokens > f.estimatedTokens
            ? ` (~${f.estimatedTokens} used, summary of ~${f.originalEstimatedTokens})`
            : (f.estimatedTokens > 0 ? ` (~${f.estimatedTokens})` : '');
        lines.push(`- \`${f.relativePath}\`${label}${tokenHint}`);
    }
    if (files.length > maxFiles) {
        lines.push(`- *…and ${files.length - maxFiles} more files*`);
    }

    return makeSection('selected-files', 'Selected Files', lines.join('\n'), 50);
}

/** Renders the explainability summary section. */
export function buildExplainabilitySection(
    request:  CopilotPromptRequest,
    maxItems: number = 5,
): CopilotPromptSection {
    const er = request.aiResponse.explanationResult;
    if (!er || er.items.length === 0) {
        return makeSection('explainability-summary', 'Why These Files', '## Why These Files\n\n*Not available.*', 60, false);
    }

    const lines = [`## Why These Files (${er.statistics.filesExplained} explained)`, ''];
    for (const item of er.items.slice(0, maxItems)) {
        lines.push(`- \`${item.relativePath}\` (${item.confidence}%) — ${item.overallExplanation}`);
    }
    if (er.items.length > maxItems) {
        lines.push(`- *…and ${er.items.length - maxItems} more*`);
    }

    return makeSection('explainability-summary', 'Why These Files', lines.join('\n'), 60);
}

/** Renders the smart context section. */
export function buildSmartContextSection(
    request:  CopilotPromptRequest,
    maxFiles: number = 5,
): CopilotPromptSection {
    const sc = request.aiResponse.smartContext;
    if (!sc || sc.files.length === 0) {
        return makeSection('smart-context', 'Smart Context', '## Smart Context\n\n*Not available.*', 70, false);
    }

    const reductionPct = sc.summary.tokenReductionPct.toFixed(1);
    const lines = [
        `## Smart Context (${sc.statistics.filesProcessed} files · ${reductionPct}% token reduction)`,
        '',
    ];

    for (const file of sc.files.slice(0, maxFiles)) {
        lines.push(`### \`${file.relativePath}\``);
        for (const section of file.sections.slice(0, 3)) {
            lines.push(section.content);
        }
        lines.push('');
    }

    return makeSection('smart-context', 'Smart Context', lines.join('\n'), 70);
}

/** Renders the relevant dependencies section from smart context. */
export function buildDependenciesSection(
    request:  CopilotPromptRequest,
    maxDeps:  number = 10,
): CopilotPromptSection {
    const sc = request.aiResponse.smartContext;
    if (!sc) {
        return makeSection('relevant-dependencies', 'Dependencies', '## Relevant Dependencies\n\n*Not available.*', 80, false);
    }

    const depsShown: string[] = [];
    for (const file of sc.files) {
        for (const dep of file.sections.filter(s => s.generatorId === 'dependency').slice(0, 3)) {
            depsShown.push(`- \`${file.relativePath}\`: ${dep.content.trim().substring(0, 120)}`);
            if (depsShown.length >= maxDeps) { break; }
        }
        if (depsShown.length >= maxDeps) { break; }
    }

    if (depsShown.length === 0) {
        return makeSection('relevant-dependencies', 'Dependencies', '## Relevant Dependencies\n\n*None extracted.*', 80, false);
    }

    const lines = ['## Relevant Dependencies', '', ...depsShown];
    return makeSection('relevant-dependencies', 'Dependencies', lines.join('\n'), 80);
}

/** Renders the configuration summary section. */
export function buildConfigurationSection(request: CopilotPromptRequest): CopilotPromptSection {
    const pkg         = request.aiResponse.contextPackage;
    const configFiles = pkg.sections
        .filter(s => s.type === 'configuration')
        .flatMap(s => s.files);

    if (configFiles.length === 0) {
        return makeSection('configuration-summary', 'Configuration', '## Configuration\n\n*No configuration files in context.*', 90, false);
    }

    const lines = [`## Configuration (${configFiles.length} file(s))`, ''];
    configFiles.forEach(f => lines.push(`- \`${f.relativePath}\``));
    return makeSection('configuration-summary', 'Configuration', lines.join('\n'), 90);
}

/**
 * Renders the entity analysis section (RC3.4.2.4).
 *
 * • When entities were found (Exact or Fuzzy): summarises which files were
 *   selected specifically because they match the named entities in the prompt.
 * • When entities were NOT found: explains the fallback strategy and lists
 *   the semantically-closest files that were used instead.
 *
 * Priority 25 — sits just after Intent Summary so Copilot sees entity
 * context before the selected files list.
 */
export function buildEntityAnalysisSection(request: CopilotPromptRequest): CopilotPromptSection {
    const ea = request.aiResponse.entityAnalysis;
    if (!ea || ea.entities.length === 0) {
        return makeSection('entity-analysis', 'Entity Analysis', '## Entity Analysis\n\n*No named entities detected in this prompt.*', 25, false);
    }

    const lines: string[] = ['## Entity Analysis', ''];

    for (const m of ea.entities) {
        lines.push(`### \`${m.entityValue}\` (${m.entityType})`);

        if (m.matchStatus === 'Exact') {
            lines.push(`**Status:** Exact Match`);
            lines.push(`**File:** \`${m.relativePath}\`` + (m.symbolName ? ` — symbol \`${m.symbolName}\`` : ''));
            lines.push(`**Reason:** ${m.symbolName ? 'Exact class/interface/symbol found in the workspace.' : 'Exact file name match.'}`);
            lines.push(`**Ranking Score:** ${m.boostScore}/100`);
        } else if (m.matchStatus === 'Fuzzy') {
            lines.push(`**Status:** Fuzzy Match (${m.similarity}% similarity)`);
            lines.push(`**Closest File:** \`${m.relativePath}\`` + (m.symbolName ? ` — symbol \`${m.symbolName}\`` : ''));
            lines.push(`**Reason:** No exact match found. Using the most semantically similar file (${m.closestMatch}).`);
            lines.push(`**Ranking Score:** ${m.boostScore}/100`);
        } else {
            lines.push(`**Status:** Not Found`);
            if (m.closestMatch) {
                lines.push(`**Closest Match:** ${m.closestMatch}`);
                lines.push(`**Reason:** \`${m.entityValue}\` does not exist in this workspace. Showing the closest semantically related files instead.`);
            } else {
                lines.push(`**Reason:** \`${m.entityValue}\` was not found and no closely related files could be identified.`);
            }
        }

        lines.push('');
    }

    if (ea.fallbackMessage) {
        lines.push(`> **Note:** ${ea.fallbackMessage}`);
        lines.push('');
    }

    const summary: string[] = [];
    if (ea.exactMatchCount > 0)  { summary.push(`${ea.exactMatchCount} exact`); }
    if (ea.fuzzyMatchCount > 0)  { summary.push(`${ea.fuzzyMatchCount} fuzzy`); }
    if (ea.notFoundCount > 0)    { summary.push(`${ea.notFoundCount} not found`); }
    if (summary.length > 0) {
        lines.push(`*Entity summary: ${summary.join(', ')}. Analysis completed in ${ea.analysisMs}ms.*`);
    }

    return makeSection('entity-analysis', 'Entity Analysis', lines.join('\n'), 25);
}

// ── Sprint 3.6 additions ──────────────────────────────────────────────────────

/**
 * Renders the Target Entity section (Part 2 of Sprint 3.6).
 *
 * Sits immediately after the Intent Summary (priority 22) so that Copilot
 * receives a clear statement of the user's specific target before seeing the
 * file list.
 *
 * Three variants are rendered:
 *  - Single entity  → "## Target Entity" with full details
 *  - Multiple entities → "## Target Entities" list
 *  - No entity detected → "## Target" with scope = General Task
 */
export function buildTargetEntitySection(request: CopilotPromptRequest): CopilotPromptSection {
    const strategy = request.aiResponse.contextBudgetStrategy;
    const sep      = '------------------------------------------------';

    if (!strategy) {
        return makeSection('target-entity', 'Target', `## Target\n\n${sep}\n\nWorkspace\n\nScope:\nGeneral Task\n\n${sep}`, 22, false);
    }

    // ── Single entity ──────────────────────────────────────────────────────
    if (strategy.mode === BudgetMode.SingleEntity && strategy.entityName) {
        const scope = _scopeLabel(strategy.targetScope);
        const lines = [
            '## Target Entity',
            '',
            sep,
            '',
            `Name:\n${strategy.entityName}`,
            '',
            `Type:\n${strategy.entityType ?? 'Symbol'}`,
            '',
            `Primary File:\n${strategy.primaryFile ?? '(unknown)'}`,
            '',
            `Confidence:\n${strategy.entityConfidence}%`,
            '',
            `Match:\n${strategy.matchType}`,
            '',
            `Scope:\n${scope}`,
            '',
            sep,
        ];
        return makeSection('target-entity', 'Target Entity', lines.join('\n'), 22);
    }

    // ── Multiple entities ──────────────────────────────────────────────────
    if (strategy.mode === BudgetMode.MultiEntity && strategy.entityNames.length > 0) {
        const nameList = strategy.entityNames.join('\n');
        const lines = [
            '## Target Entities',
            '',
            sep,
            '',
            nameList,
            '',
            `Scope:\n${_scopeLabel(strategy.targetScope)}`,
            '',
            sep,
        ];
        return makeSection('target-entity', 'Target Entities', lines.join('\n'), 22);
    }

    // ── No entity / broad task ─────────────────────────────────────────────
    const lines = [
        '## Target',
        '',
        sep,
        '',
        'Workspace',
        '',
        `Scope:\nGeneral Task`,
        '',
        sep,
    ];
    return makeSection('target-entity', 'Target', lines.join('\n'), 22);
}

/**
 * Renders the Context Strategy footer section (Part 6 of Sprint 3.6).
 *
 * Priority 110 — sits after all other sections so it reads as a summary
 * footer at the bottom of the prompt.
 */
export function buildContextStrategyFooterSection(request: CopilotPromptRequest): CopilotPromptSection {
    const strategy = request.aiResponse.contextBudgetStrategy;
    const pkg      = request.aiResponse.contextPackage;
    const sep      = '------------------------------------------------';

    if (!strategy) {
        return makeSection('context-strategy-footer', 'Context Strategy', '', 110, false);
    }

    const tokenBudget  = strategy.maxTokens > 0 ? strategy.maxTokens : request.aiResponse.request.tokenBudget;
    const actualTokens = pkg.summary.estimatedTotalTokens;
    const savedPct     = tokenBudget > 0
        ? Math.max(0, Math.round(((tokenBudget - actualTokens) / tokenBudget) * 100))
        : 0;

    const lines = [
        sep,
        '',
        'Context Strategy',
        'Adaptive Budget',
        '',
        `Scope`,
        _scopeLabel(strategy.targetScope),
        '',
        `Selection`,
        strategy.mode === BudgetMode.SingleEntity ? 'Dependency Guided' : 'Relevance Ranked',
        '',
        `Entity Confidence`,
        strategy.entityConfidence > 0 ? `${strategy.entityConfidence}%` : 'N/A',
        '',
        `Budget`,
        `${tokenBudget.toLocaleString()} tokens`,
        '',
        `Actual`,
        `${actualTokens.toLocaleString()} tokens`,
        '',
        `Reduction`,
        `${savedPct}%`,
        '',
        sep,
    ];

    return makeSection('context-strategy-footer', 'Context Strategy', lines.join('\n'), 110);
}

/** Converts a TargetScope enum value to a human-readable label. */
function _scopeLabel(scope: TargetScope): string {
    switch (scope) {
        case TargetScope.SingleFile:      return 'Single File';
        case TargetScope.SingleClass:     return 'Single Class';
        case TargetScope.Module:          return 'Module';
        case TargetScope.MultiComponent:  return 'Multi Component';
        case TargetScope.Workspace:       return 'Workspace';
        default:                          return String(scope);
    }
}

/**
 * Renders the Dependency Chain section (RC3.6.1).
 *
 * Priority 24 — sits after Target Entity (22) and before Entity Analysis (25).
 * Only rendered for SingleClass scope when the chain is available.
 */
export function buildDependencyChainSection(request: CopilotPromptRequest): CopilotPromptSection {
    const strategy = request.aiResponse.contextBudgetStrategy;
    const chain    = request.aiResponse.dependencyChain;
    const sep      = '------------------------------------------------';

    const isApplicable =
        strategy?.targetScope === TargetScope.SingleClass &&
        chain?.isAvailable &&
        chain.nodes.length > 0;

    if (!isApplicable) {
        return makeSection('dependency-chain', 'Dependency Chain', '', 24, false);
    }

    const lines: string[] = ['## Dependency Chain', '', sep, ''];
    const count = chain!.nodes.length;
    for (let i = 0; i < count; i++) {
        const node   = chain!.nodes[i];
        const prefix = i < count - 1 ? '├──' : '└──';
        lines.push(`${prefix} \`${node.relativePath}\` [${node.role}]`);
    }
    lines.push('', sep);

    return makeSection('dependency-chain', 'Dependency Chain', lines.join('\n'), 24);
}

