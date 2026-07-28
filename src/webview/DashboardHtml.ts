import { getDashboardCss } from './DashboardCss';
import { getDashboardScript } from './DashboardScript';

export function getDashboardHtml(webview: { cspSource: string }, nonce: string): string {
    const css    = getDashboardCss();
    const script = getDashboardScript();

    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="Content-Security-Policy"
        content="default-src 'none';
                 style-src ${webview.cspSource} 'unsafe-inline';
                 script-src 'nonce-${nonce}';" />
    <title>AI Context Optimizer — Dashboard</title>
    <style>${css}</style>
</head>
<body>

    <!-- Header -->
    <header class="header" role="banner">
        <div>
            <h1>AI Context Optimizer</h1>
            <p>Prompt optimization dashboard</p>
        </div>
        <button class="btn" id="btn-optimize" aria-label="Open prompt optimizer">&#9889; Optimize Prompt</button>
    </header>

    <!-- Onboarding Banner (RC3.3 – hidden by default, shown via JS on first run) -->
    <div id="onboarding-banner" class="onboarding-banner" style="display:none" role="complementary" aria-label="Getting started">
        <div class="onboarding-banner-body">
            <div class="onboarding-banner-title">&#128075; Getting Started</div>
            <div class="onboarding-banner-text">
                Run <strong>Generate Copilot Prompt</strong> from the command palette to automatically
                build your workspace index and generate an AI-ready context prompt &mdash; no manual setup needed.
            </div>
        </div>
        <button class="onboarding-banner-dismiss" id="btn-dismiss-banner" aria-label="Dismiss getting started banner">Dismiss</button>
    </div>

    <!-- Stats -->
    <section aria-label="Summary statistics">
    <div class="stats-grid" role="list">
        <div class="stat-card stat-card--original" role="listitem" aria-label="Original tokens">
            <div class="stat-label">Original Tokens</div>
            <div class="stat-value" id="stat-original" aria-live="polite">0</div>
        </div>
        <div class="stat-card stat-card--optimized" role="listitem" aria-label="Optimized tokens">
            <div class="stat-label">Optimized Tokens</div>
            <div class="stat-value" id="stat-optimized" aria-live="polite">0</div>
        </div>
        <div class="stat-card stat-card--saved" role="listitem" aria-label="Tokens saved">
            <div class="stat-label">Tokens Saved</div>
            <div class="stat-value" id="stat-saved" aria-live="polite">0</div>
        </div>
        <div class="stat-card stat-card--pct" role="listitem" aria-label="Average reduction percentage">
            <div class="stat-label">Avg Reduction</div>
            <div class="stat-value" id="stat-pct" aria-live="polite">0%</div>
        </div>
        <div class="stat-card stat-card--quality" role="listitem" aria-label="Average quality score">
            <div class="stat-label">Avg Quality</div>
            <div class="stat-value" id="stat-quality" aria-live="polite">0%</div>
        </div>
        <div class="stat-card stat-card--sensitive" role="listitem" aria-label="Total sensitive findings">
            <div class="stat-label">Sensitive Findings</div>
            <div class="stat-value" id="stat-sensitive" aria-live="polite">0</div>
        </div>
    </div>
    </section>

    <!-- Last Optimization -->
    <section id="last-opt-section" aria-label="Last optimization" style="display:none">
        <div class="section-header section-divider">
            <h2>Last Optimization</h2>
            <div class="section-actions">
                <span id="last-opt-timestamp" class="ws-timestamp"></span>
                <span id="last-opt-badge-reduction" class="last-opt-badge last-opt-badge--reduction"></span>
                <span id="last-opt-badge-quality" class="last-opt-badge last-opt-badge--quality"></span>
            </div>
        </div>
        <div class="last-opt-grid">
            <div class="last-opt-card">
                <div class="last-opt-card-header">
                    <span class="last-opt-card-label">Original Prompt</span>
                    <button class="btn-icon" id="btn-copy-original-last" aria-label="Copy original prompt">Copy</button>
                </div>
                <div class="last-opt-prompt" id="last-opt-original" aria-label="Original prompt text"></div>
            </div>
            <div class="last-opt-card">
                <div class="last-opt-card-header">
                    <span class="last-opt-card-label">Optimized Prompt</span>
                    <button class="btn-icon" id="btn-copy-optimized-last" aria-label="Copy optimized prompt">Copy</button>
                </div>
                <div class="last-opt-prompt" id="last-opt-optimized" aria-label="Optimized prompt text"></div>
            </div>
        </div>
        <div id="last-opt-rules" class="last-opt-rules"></div>
    </section>

    <!-- History -->
    <section aria-label="Prompt history">
    <div class="section-header section-divider">
        <h2>Prompt History</h2>
        <div class="section-actions">
            <input type="search" id="history-search" class="history-search"
                   placeholder="Search prompts…" aria-label="Search prompt history" />
            <button class="btn btn-secondary" id="btn-clear-history" aria-label="Clear all history">Clear</button>
        </div>
    </div>

    <div class="table-wrapper">
        <table>
            <thead>
                <tr>
                    <th>Time</th>
                    <th>Original Prompt</th>
                    <th class="right">Orig.&nbsp;Tokens</th>
                    <th class="right">Opt.&nbsp;Tokens</th>
                    <th class="right">Saved</th>
                    <th class="right">Reduction</th>
                    <th class="right">Qual.&nbsp;Before</th>
                    <th class="right">Qual.&nbsp;After</th>
                    <th class="right">Sensitive</th>
                    <th aria-label="Actions"></th>
                </tr>
            </thead>
            <tbody id="history-body"></tbody>
        </table>

        <div id="empty-state" class="empty-state" role="status">
            <div class="empty-icon" aria-hidden="true">&#10022;</div>
            <div>No optimizations yet.<br/>Run <strong>Optimize Prompt</strong> to get started.</div>
        </div>
    </div>
    </section>

    <!-- Top Suggestions -->
    <div class="section-header section-divider">
        <h2>Top Suggestions</h2>
    </div>
    <div class="ws-card" id="suggestions-section" style="margin-bottom:28px">
        <div class="ws-card-title">Most Frequent Quality Improvements</div>
        <div id="suggestions-body"></div>
    </div>

    <!-- Workspace Analysis -->
    <div class="section-header section-divider">
        <h2>Workspace</h2>
        <div class="section-actions">
            <span id="ws-timestamp" class="ws-timestamp"></span>
            <button class="btn btn-secondary" id="btn-analyze-workspace" aria-label="Analyze workspace">Analyze</button>
        </div>
    </div>

    <div id="ws-empty" class="empty-state">
        <div class="empty-icon">&#10697;</div>
        <div>No analysis yet. Click <strong>Analyze</strong> to scan your workspace.</div>
    </div>

    <div id="ws-results" style="display:none">
        <div class="stats-grid" style="margin-bottom:16px">
            <div class="stat-card stat-card--ws1">
                <div class="stat-label">Files</div>
                <div class="stat-value" id="ws-files">0</div>
            </div>
            <div class="stat-card stat-card--ws2">
                <div class="stat-label">Folders</div>
                <div class="stat-value" id="ws-folders">0</div>
            </div>
            <div class="stat-card stat-card--ws3">
                <div class="stat-label">Total Tokens</div>
                <div class="stat-value" id="ws-tokens">0</div>
            </div>
            <div class="stat-card stat-card--ws4">
                <div class="stat-label">Lines of Code</div>
                <div class="stat-value" id="ws-lines">0</div>
            </div>
        </div>

        <div class="ws-two-col">
            <div class="ws-card">
                <div class="ws-card-title">Languages</div>
                <div id="ws-languages"></div>
            </div>
            <div class="ws-card">
                <div class="ws-card-title">Largest Files</div>
                <div id="ws-largest-files"></div>
            </div>
        </div>
    </div>

    <hr class="section-divider" />

    <!-- ── Workspace Intelligence ───────────────────────────────────────── -->
    <section aria-label="Workspace Intelligence">
        <div class="section-header">
            <div>
                <h2 class="section-title">Workspace Intelligence</h2>
                <p class="section-subtitle">Symbol-level semantic index</p>
            </div>
            <div class="section-actions">
                <span id="idx-timestamp" class="ws-timestamp"></span>
                <button class="btn btn-secondary" id="btn-build-index" aria-label="Build semantic index">Build Index</button>
            </div>
        </div>

        <div id="idx-empty" class="empty-state">
            <div class="empty-icon" aria-hidden="true">&#9670;</div>
            <div>No index yet. Click <strong>Build Index</strong> to analyse the workspace.</div>
        </div>

        <div id="idx-indexing" class="idx-status" style="display:none">
            <span class="ctx-spinner" aria-hidden="true"></span>
            <span>Building semantic index&hellip;</span>
        </div>

        <div id="idx-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:16px">
                <div class="stat-card stat-card--idx1" role="listitem" aria-label="Files indexed">
                    <div class="stat-label">Files Indexed</div>
                    <div class="stat-value" id="idx-files" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--idx2" role="listitem" aria-label="Total classes">
                    <div class="stat-label">Classes</div>
                    <div class="stat-value" id="idx-classes" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--idx3" role="listitem" aria-label="Total interfaces">
                    <div class="stat-label">Interfaces</div>
                    <div class="stat-value" id="idx-interfaces" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--idx4" role="listitem" aria-label="Total functions">
                    <div class="stat-label">Functions</div>
                    <div class="stat-value" id="idx-functions" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--idx5" role="listitem" aria-label="Total methods">
                    <div class="stat-label">Methods</div>
                    <div class="stat-value" id="idx-methods" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--idx6" role="listitem" aria-label="Estimated tokens">
                    <div class="stat-label">Est. Tokens</div>
                    <div class="stat-value" id="idx-tokens" aria-live="polite">0</div>
                </div>
            </div>

            <div class="ws-two-col">
                <div class="ws-card">
                    <div class="ws-card-title">Languages</div>
                    <div id="idx-languages"></div>
                </div>
                <div class="ws-card">
                    <div class="ws-card-title">Largest File</div>
                    <div id="idx-largest"></div>
                </div>
            </div>
        </div>
    </section>

    <hr class="section-divider" />

    <!-- ── Dependency Graph ──────────────────────────────────────────────── -->
    <section aria-label="Dependency Graph">
        <div class="section-header">
            <div>
                <h2 class="section-title">Dependency Graph</h2>
                <p class="section-subtitle">Symbol-level relationships across the workspace</p>
            </div>
            <div class="section-actions">
                <span id="dep-timestamp" class="ws-timestamp"></span>
                <button class="btn btn-secondary" id="btn-build-dep-graph" aria-label="Build dependency graph">Build Graph</button>
            </div>
        </div>

        <div id="dep-empty" class="empty-state">
            <div class="empty-icon" aria-hidden="true">&#9671;</div>
            <div>No graph yet. Build the semantic index first, then click <strong>Build Graph</strong>.</div>
        </div>

        <div id="dep-building" class="idx-status" style="display:none">
            <span class="ctx-spinner" aria-hidden="true"></span>
            <span>Building dependency graph&hellip;</span>
        </div>

        <div id="dep-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:16px">
                <div class="stat-card stat-card--dep1" role="listitem" aria-label="Total nodes">
                    <div class="stat-label">Nodes</div>
                    <div class="stat-value" id="dep-nodes" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--dep2" role="listitem" aria-label="Total edges">
                    <div class="stat-label">Edges</div>
                    <div class="stat-value" id="dep-edges" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--dep3" role="listitem" aria-label="Average dependencies per node">
                    <div class="stat-label">Avg. Deps</div>
                    <div class="stat-value" id="dep-avg" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--dep4" role="listitem" aria-label="Configuration files">
                    <div class="stat-label">Config Files</div>
                    <div class="stat-value" id="dep-config" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--dep5" role="listitem" aria-label="Maximum graph depth">
                    <div class="stat-label">Graph Depth</div>
                    <div class="stat-value" id="dep-depth" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--dep6" role="listitem" aria-label="Detected cycles">
                    <div class="stat-label">Cycles</div>
                    <div class="stat-value" id="dep-cycles" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--dep7" role="listitem" aria-label="Isolated nodes">
                    <div class="stat-label">Isolated</div>
                    <div class="stat-value" id="dep-isolated" aria-live="polite">0</div>
                </div>
            </div>

            <div class="ws-card">
                <div class="ws-card-title">Most Connected Symbol</div>
                <div id="dep-connected"></div>
            </div>
        </div>
    </section>

    <hr class="section-divider" />

    <!-- ── Context Builder ─────────────────────────────────────────────── -->
    <section aria-label="Context Builder">
        <div class="section-header">
            <div>
                <h2 class="section-title">Context Builder</h2>
                <p class="section-subtitle">Identify files relevant to a natural-language prompt</p>
            </div>
        </div>

        <div class="ctx-input-row">
            <input type="text" id="ctx-prompt"
                   class="ctx-prompt-input"
                   placeholder='Describe your task — e.g. "Fix SignalR timeout"'
                   autocomplete="off" />
            <button id="btn-build-context" class="btn-primary btn-sm" aria-label="Build context from prompt">Build</button>
        </div>

        <div id="ctx-building" class="ctx-building" style="display:none">
            <span class="ctx-spinner"></span>Analysing workspace&hellip;
        </div>

        <div id="ctx-empty" class="ctx-empty-state">
            Enter a prompt above to identify the most relevant files for your AI assistant.
        </div>

        <div id="ctx-results" style="display:none">
            <div class="ctx-meta-bar">
                <span class="ctx-prompt-label" id="ctx-prompt-label"></span>
                <span class="ctx-badge" id="ctx-file-count"></span>
                <span class="ctx-badge" id="ctx-token-total"></span>
                <span class="ws-timestamp" id="ctx-timestamp"></span>
            </div>
            <div id="ctx-file-list" class="ctx-file-list"></div>
        </div>
    </section>

    <hr class="section-divider" />

    <!-- ── Context Assembly ────────────────────────────────────────────── -->
    <section aria-label="Context Assembly">
        <div class="section-header">
            <div>
                <h2 class="section-title">Context Assembly</h2>
                <p class="section-subtitle">Assemble an optimised, budgeted AI context package from the semantic index</p>
            </div>
            <span id="ctx-pkg-timestamp" class="ws-timestamp"></span>
        </div>

        <div class="ctx-input-row" id="ctx-pkg-input-row">
            <input type="text" id="ctx-pkg-prompt"
                   class="ctx-prompt-input"
                   placeholder='Describe your task — e.g. "Refactor auth service"'
                   autocomplete="off" />
            <select id="ctx-pkg-budget" class="ctx-budget-select" aria-label="Token budget">
                <option value="8000">8K tokens</option>
                <option value="16000" selected>16K tokens</option>
                <option value="32000">32K tokens</option>
                <option value="64000">64K tokens</option>
                <option value="128000">128K tokens</option>
            </select>
            <button id="btn-assemble-ctx" class="btn-primary btn-sm" aria-label="Assemble context package">Assemble</button>
        </div>

        <div id="ctx-pkg-building" class="ctx-building" style="display:none">
            <span class="ctx-spinner"></span>Assembling context package&hellip;
        </div>

        <div id="ctx-pkg-empty" class="ctx-empty-state">
            Enter a prompt and choose a token budget, then click <strong>Assemble</strong>.
        </div>

        <div id="ctx-pkg-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:16px">
                <div class="stat-card stat-card--pkg1" role="listitem" aria-label="Files selected">
                    <div class="stat-label">Files Selected</div>
                    <div class="stat-value" id="ctx-pkg-files" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--pkg2" role="listitem" aria-label="Files excluded">
                    <div class="stat-label">Excluded</div>
                    <div class="stat-value" id="ctx-pkg-excluded" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--pkg3" role="listitem" aria-label="Estimated tokens used">
                    <div class="stat-label">Tokens Used</div>
                    <div class="stat-value" id="ctx-pkg-tokens" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--pkg4" role="listitem" aria-label="Token budget usage percent">
                    <div class="stat-label">Budget Used</div>
                    <div class="stat-value" id="ctx-pkg-budget-pct" aria-live="polite">0%</div>
                </div>
                <div class="stat-card stat-card--pkg5" role="listitem" aria-label="Context quality score">
                    <div class="stat-label">Quality Score</div>
                    <div class="stat-value" id="ctx-pkg-quality" aria-live="polite">—</div>
                </div>
            </div>

            <div id="ctx-pkg-excluded-list" class="ws-card" style="display:none">
                <div class="ws-card-title">Top Excluded Files</div>
                <ul id="ctx-pkg-excluded-items" class="ctx-excluded-list"></ul>
            </div>
        </div>
    </section>

    <hr class="section-divider" />

    <!-- ── Candidate Pipeline ──────────────────────────────────────────── -->
    <section aria-label="Candidate Pipeline">
        <div class="section-header">
            <div>
                <h2 class="section-title">Candidate Pipeline</h2>
                <p class="section-subtitle">Multi-source file retrieval — feeds the relevance engine</p>
            </div>
            <span id="pipe-timestamp" class="ws-timestamp"></span>
        </div>

        <div class="ctx-input-row" id="pipe-input-row">
            <input type="text" id="pipe-prompt"
                   class="ctx-prompt-input"
                   placeholder='Describe your task — e.g. "Fix authentication service"'
                   autocomplete="off" />
            <button id="btn-run-pipeline" class="btn-primary btn-sm" aria-label="Run candidate pipeline">Run Pipeline</button>
        </div>

        <div id="pipe-running" class="ctx-building" style="display:none">
            <span class="ctx-spinner"></span>Running candidate providers&hellip;
        </div>

        <div id="pipe-empty" class="ctx-empty-state">
            Enter a prompt above to retrieve candidate files from all providers.
        </div>

        <div id="pipe-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:16px">
                <div class="stat-card stat-card--pipe1" role="listitem" aria-label="Providers executed">
                    <div class="stat-label">Providers</div>
                    <div class="stat-value" id="pipe-providers" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--pipe2" role="listitem" aria-label="Candidates retrieved before deduplication">
                    <div class="stat-label">Retrieved</div>
                    <div class="stat-value" id="pipe-retrieved" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--pipe3" role="listitem" aria-label="Merged candidates after deduplication">
                    <div class="stat-label">Merged</div>
                    <div class="stat-value" id="pipe-merged" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--pipe4" role="listitem" aria-label="Duplicate candidates removed">
                    <div class="stat-label">Duplicates</div>
                    <div class="stat-value" id="pipe-duplicates" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--pipe5" role="listitem" aria-label="Average retrieval confidence">
                    <div class="stat-label">Avg. Confidence</div>
                    <div class="stat-value" id="pipe-confidence" aria-live="polite">0%</div>
                </div>
            </div>

            <div id="pipe-per-provider" class="ws-card">
                <div class="ws-card-title">Per-Provider Counts</div>
                <div id="pipe-provider-breakdown"></div>
            </div>
        </div>
    </section>

    <section aria-label="AI Pipeline">
        <div class="section-header">
            <div>
                <h2 class="section-title">AI Pipeline</h2>
                <p class="section-subtitle">Full orchestration — keywords → candidates → ranking → context assembly</p>
            </div>
            <span id="ai-pipe-timestamp" class="ws-timestamp"></span>
        </div>

        <div class="ctx-input-row" id="ai-pipe-input-row">
            <input type="text" id="ai-pipe-prompt"
                   class="ctx-prompt-input"
                   placeholder='Describe your task — e.g. "Fix the authentication service"'
                   autocomplete="off" />
            <select id="ai-pipe-budget" class="ctx-budget-select" aria-label="Token budget">
                <option value="8000">8 K</option>
                <option value="16000" selected>16 K</option>
                <option value="32000">32 K</option>
                <option value="64000">64 K</option>
                <option value="128000">128 K</option>
            </select>
            <button id="btn-run-ai-pipeline" class="btn-primary btn-sm" aria-label="Run AI pipeline">Run AI Pipeline</button>
        </div>

        <div id="ai-pipe-running" class="ctx-building" style="display:none">
            <span class="ctx-spinner"></span>Running AI pipeline&hellip;
        </div>

        <div id="ai-pipe-empty" class="ctx-empty-state">
            Enter a prompt above to run the full AI relevance pipeline.
        </div>

        <div id="ai-pipe-results" style="display:none">
            <div class="stats-grid">
                <div class="stat-card stat-card--ai1" role="listitem" aria-label="Total execution time">
                    <div class="stat-label">Exec Time</div>
                    <div class="stat-value" id="ai-pipe-time" aria-live="polite">0ms</div>
                </div>
                <div class="stat-card stat-card--ai2" role="listitem" aria-label="Pipeline candidates">
                    <div class="stat-label">Candidates</div>
                    <div class="stat-value" id="ai-pipe-candidates" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--ai3" role="listitem" aria-label="Ranked candidates">
                    <div class="stat-label">Ranked</div>
                    <div class="stat-value" id="ai-pipe-ranked" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--ai4" role="listitem" aria-label="Context files included">
                    <div class="stat-label">Context Files</div>
                    <div class="stat-value" id="ai-pipe-files" aria-live="polite">0</div>
                </div>
                <div class="stat-card stat-card--ai5" role="listitem" aria-label="Estimated tokens">
                    <div class="stat-label">Est. Tokens</div>
                    <div class="stat-value" id="ai-pipe-tokens" aria-live="polite">0</div>
                </div>
            </div>

            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card cp-status-card" role="listitem">
                    <div class="ws-card-title">Clipboard Status</div>
                    <div id="prep-clipboard-status" class="ws-stat-value cp-status-pending">Pending</div>
                </div>
                <div class="ws-card cp-status-card" role="listitem">
                    <div class="ws-card-title">Clipboard Time</div>
                    <div id="prep-clipboard-time" class="ws-stat-value cp-status-pending">—</div>
                </div>
                <div class="ws-card cp-status-card" role="listitem">
                    <div class="ws-card-title">Detected Domain</div>
                    <div id="ai-pipe-domain" class="ws-stat-value">Unknown</div>
                </div>
                <div class="ws-card cp-status-card" role="listitem">
                    <div class="ws-card-title">Domain Confidence</div>
                    <div id="ai-pipe-domain-confidence" class="ws-stat-value">0%</div>
                </div>
            </div>

            <div class="ws-card" style="margin-bottom:10px">
                <div class="ws-card-title">Detected Technologies</div>
                <div id="ai-pipe-technologies" class="intent-chip-list"></div>
            </div>

            <div class="ws-card" style="margin-bottom:10px">
                <div class="ws-card-title">Top Ranking Factors</div>
                <div id="ai-pipe-factors" class="intent-chip-list"></div>
            </div>

            <div class="ws-card">
                <div class="ws-card-title">Ranking Reasons</div>
                <div id="ai-pipe-reasons" style="margin-top:8px"></div>
            </div>
        </div>
    </section>

    <section aria-label="Semantic Discovery">
        <div class="section-header">
            <div>
                <h2 class="section-title">Semantic Discovery</h2>
                <p class="section-subtitle">Broad pre-ranking candidate expansion from semantic signals</p>
            </div>
            <span id="sd-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="sd-empty" class="ctx-empty-state">
            Run the AI Pipeline to see semantic discovery results.
        </div>

        <div id="sd-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Discovery Time</div>
                    <div id="sd-time" class="ws-stat-value">0ms</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Candidates</div>
                    <div id="sd-candidates" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Expanded Keywords</div>
                    <div id="sd-expanded" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Vocabulary Matches</div>
                    <div id="sd-vocab" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Business Entity Matches</div>
                    <div id="sd-entity" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Folder Matches</div>
                    <div id="sd-folder" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Dependency Matches</div>
                    <div id="sd-dep" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Cross-layer Matches</div>
                    <div id="sd-cross" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Namespace Matches</div>
                    <div id="sd-namespace" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Technology Matches</div>
                    <div id="sd-technology" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Domain Matches</div>
                    <div id="sd-domain" class="ws-stat-value">0</div>
                </div>
            </div>

            <div class="ws-card">
                <div class="ws-card-title">Active Discovery Signals</div>
                <div id="sd-signals" class="intent-chip-list"></div>
            </div>
            <div class="ws-card" style="margin-top:10px">
                <div class="ws-card-title">Cross-layer Relationships</div>
                <div id="sd-cross-links" style="margin-top:8px"></div>
            </div>
        </div>
    </section>

    <section aria-label="Feature Understanding">
        <div class="section-header">
            <div>
                <h2 class="section-title">Feature Understanding</h2>
                <p class="section-subtitle">Detected user feature intent and business vocabulary expansion</p>
            </div>
            <span id="fu-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="fu-empty" class="ctx-empty-state">
            Run the AI Pipeline to see feature understanding results.
        </div>

        <div id="fu-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Detected Feature</div>
                    <div id="fu-feature" class="ws-stat-value">General</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Business Entity</div>
                    <div id="fu-entity" class="ws-stat-value">None</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Discovery Time</div>
                    <div id="fu-time" class="ws-stat-value">0ms</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Candidate Count</div>
                    <div id="fu-candidates" class="ws-stat-value">0</div>
                </div>
            </div>

            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card intent-chip-card" role="listitem">
                    <div class="ws-card-title">Technologies</div>
                    <div id="fu-technologies" class="intent-chip-list"></div>
                </div>
                <div class="ws-card intent-chip-card" role="listitem">
                    <div class="ws-card-title">Operations</div>
                    <div id="fu-operations" class="intent-chip-list"></div>
                </div>
                <div class="ws-card intent-chip-card" role="listitem">
                    <div class="ws-card-title">Business Vocabulary Matches</div>
                    <div id="fu-vocabulary" class="intent-chip-list"></div>
                </div>
            </div>

            <div class="ws-card" style="margin-bottom:10px">
                <div class="ws-card-title">Discovery Signals</div>
                <div id="fu-signals" class="intent-chip-list"></div>
            </div>

            <div class="ws-card">
                <div class="ws-card-title">Cross-layer Relationships</div>
                <div id="fu-cross-links" style="margin-top:8px"></div>
            </div>
        </div>
    </section>

    <section aria-label="Intent Analysis">
        <div class="section-header">
            <div>
                <h2 class="section-title">Intent Analysis</h2>
                <p class="section-subtitle">Rule-based semantic understanding of the prompt</p>
            </div>
            <span id="intent-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="intent-empty" class="ctx-empty-state">
            Run the AI Pipeline to see intent analysis results.
        </div>

        <div id="intent-results" style="display:none">
            <div class="intent-primary-row">
                <span class="intent-label">Primary Intent</span>
                <span id="intent-primary" class="intent-badge"></span>
                <span class="intent-label" style="margin-left:16px">Confidence</span>
                <span id="intent-confidence" class="intent-confidence-value">0%</span>
            </div>

            <div class="stats-grid" style="margin-top:12px;margin-bottom:16px">
                <div class="ws-card intent-chip-card" role="listitem">
                    <div class="ws-card-title">Technologies</div>
                    <div id="intent-technologies" class="intent-chip-list"></div>
                </div>
                <div class="ws-card intent-chip-card" role="listitem">
                    <div class="ws-card-title">Operations</div>
                    <div id="intent-operations" class="intent-chip-list"></div>
                </div>
                <div class="ws-card intent-chip-card" role="listitem">
                    <div class="ws-card-title">Keywords</div>
                    <div id="intent-keywords" class="intent-chip-list"></div>
                </div>
            </div>

            <div class="ws-card" style="margin-bottom:10px">
                <div class="ws-card-title">Entities Detected</div>
                <div id="intent-entities" class="intent-entity-list"></div>
            </div>

            <div class="ws-card" style="margin-bottom:10px">
                <div class="ws-card-title">Matched Rules</div>
                <div id="intent-matched-rules" class="intent-chip-list"></div>
            </div>

            <div id="intent-warnings-section" style="display:none" class="ws-card intent-warnings">
                <div class="ws-card-title">Warnings &amp; Recommendations</div>
                <ul id="intent-warnings-list" style="margin:6px 0 0 16px;padding:0"></ul>
            </div>
        </div>
    </section>

    <!-- RC3.4.2.3/RC3.4.2.4 – Entity-Aware Ranking ──────────────────── -->
    <section aria-label="Entity Analysis">
        <div class="section-header">
            <div>
                <h2 class="section-title">Entity Analysis</h2>
                <p class="section-subtitle">Named-entity matching &amp; ranking override results</p>
            </div>
            <span id="entity-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="entity-empty" class="ctx-empty-state">
            Run the AI Pipeline to see entity analysis results.
        </div>

        <div id="entity-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Exact Matches</div>
                    <div id="entity-exact-count" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Fuzzy Matches</div>
                    <div id="entity-fuzzy-count" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Not Found</div>
                    <div id="entity-notfound-count" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Analysis Time</div>
                    <div id="entity-time" class="ws-stat-value">0ms</div>
                </div>
            </div>

            <div id="entity-fallback-card" class="ws-card entity-fallback" style="display:none;margin-bottom:10px">
                <div class="ws-card-title">Fallback Active</div>
                <div id="entity-fallback-msg" style="margin-top:6px;font-size:12px;opacity:0.85"></div>
            </div>

            <div class="ws-card">
                <div class="ws-card-title">Entity Match Details</div>
                <div id="entity-list" style="margin-top:8px"></div>
            </div>
        </div>
    </section>

    <section aria-label="Explainability">
        <div class="section-header">
            <div>
                <h2 class="section-title">Explainability</h2>
                <p class="section-subtitle">Why each file was selected by the AI pipeline</p>
            </div>
            <span id="expl-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="expl-empty" class="ctx-empty-state">
            Run the AI Pipeline to see explainability results.
        </div>

        <div id="expl-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Top File</div>
                    <div id="expl-top-file" class="ws-stat-value" style="font-size:12px;word-break:break-all"></div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Confidence</div>
                    <div id="expl-confidence" class="ws-stat-value">—</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Files Explained</div>
                    <div id="expl-files" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Total Reasons</div>
                    <div id="expl-reasons" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Generation Time</div>
                    <div id="expl-time" class="ws-stat-value">0ms</div>
                </div>
            </div>

            <div class="ws-card" style="margin-bottom:10px">
                <div class="ws-card-title">Summary</div>
                <div id="expl-summary" style="margin-top:6px;font-size:12px;opacity:0.85"></div>
            </div>

            <div class="ws-card">
                <div class="ws-card-title">Top Reasons</div>
                <div id="expl-top-reasons"></div>
            </div>
        </div>
    </section>

    <section aria-label="Smart Context Generation">
        <div class="section-header">
            <div>
                <h2 class="section-title">Smart Context Generation</h2>
                <p class="section-subtitle">Compact AI-optimised summaries — fewer tokens, maximum signal</p>
            </div>
            <span id="sc-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="sc-empty" class="ctx-empty-state">
            Run the AI Pipeline to see smart context generation results.
        </div>

        <div id="sc-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Files Processed</div>
                    <div id="sc-files" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Methods</div>
                    <div id="sc-methods" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Dependencies</div>
                    <div id="sc-deps" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Config Items</div>
                    <div id="sc-config" class="ws-stat-value">0</div>
                </div>
            </div>

            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Tokens Before</div>
                    <div id="sc-tokens-before" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Tokens After</div>
                    <div id="sc-tokens-after" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Token Reduction</div>
                    <div id="sc-reduction" class="ws-stat-value sc-reduction-value">0%</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Generation Time</div>
                    <div id="sc-gen-time" class="ws-stat-value">0ms</div>
                </div>
            </div>

            <div class="ws-card sc-quality-card" style="margin-bottom:10px">
                <div class="sc-quality-header">
                    <div class="ws-card-title">Context Quality Score</div>
                    <span id="sc-quality-score" class="sc-quality-badge">—</span>
                </div>
                <div id="sc-quality-bar-wrap" class="sc-quality-bar-wrap">
                    <div id="sc-quality-bar" class="sc-quality-bar"></div>
                </div>
                <div id="sc-recommendations" class="sc-recommendations"></div>
            </div>
        </div>
    </section>

    <section aria-label="Pipeline Validation">
        <div class="section-header">
            <div>
                <h2 class="section-title">Pipeline Validation</h2>
                <p class="section-subtitle">Read-only diagnostics — every stage verified, nothing modified</p>
            </div>
            <span id="pv-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="pv-empty" class="ctx-empty-state">
            Run the AI Pipeline to see validation results.
        </div>

        <div id="pv-results" style="display:none">
            <div class="ws-card pv-health-card" style="margin-bottom:14px">
                <div class="pv-health-row">
                    <div>
                        <div class="ws-card-title">Pipeline Health</div>
                        <span id="pv-health-label" class="pv-health-badge">—</span>
                    </div>
                    <div id="pv-health-score" class="pv-health-score">—</div>
                </div>
                <div class="pv-bar-wrap">
                    <div id="pv-health-bar" class="pv-health-bar"></div>
                </div>
            </div>

            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Stages</div>
                    <div id="pv-stage-count" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">&#10003; Passed</div>
                    <div id="pv-success-count" class="ws-stat-value pv-success">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">&#9888; Warnings</div>
                    <div id="pv-warning-count" class="ws-stat-value pv-warning">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">&#10007; Errors</div>
                    <div id="pv-error-count" class="ws-stat-value pv-error">0</div>
                </div>
            </div>

            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Validation Time</div>
                    <div id="pv-total-ms" class="ws-stat-value">0ms</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Cache Hit Ratio</div>
                    <div id="pv-cache-ratio" class="ws-stat-value">0%</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Skipped</div>
                    <div id="pv-skipped-count" class="ws-stat-value">0</div>
                </div>
            </div>

            <div id="pv-issues-wrap" class="ws-card" style="margin-bottom:10px;display:none">
                <div class="ws-card-title" style="margin-bottom:6px">Issues</div>
                <ul id="pv-issues-list" class="pv-issues-list"></ul>
            </div>

            <div id="pv-recs-wrap" class="ws-card" style="display:none">
                <div class="ws-card-title" style="margin-bottom:6px">Recommendations</div>
                <ul id="pv-recs-list" class="pv-recs-list"></ul>
            </div>
        </div>
    </section>

    <section aria-label="GitHub Copilot Integration">
        <div class="section-header">
            <div>
                <h2 class="section-title">GitHub Copilot Integration</h2>
                <p class="section-subtitle">AI-ready prompts assembled from your workspace context</p>
            </div>
            <span id="cp-timestamp" class="ws-timestamp"></span>
        </div>

        <div id="cp-empty" class="ctx-empty-state">
            Run <strong>Generate Copilot Prompt</strong> to assemble a Copilot-ready prompt from your workspace.
        </div>

        <div id="cp-results" style="display:none">
            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Prompt Style</div>
                    <div id="cp-style" class="ws-stat-value cp-style-value">—</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Est. Tokens</div>
                    <div id="cp-tokens" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Characters</div>
                    <div id="cp-chars" class="ws-stat-value">0</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Sections</div>
                    <div id="cp-sections" class="ws-stat-value">0</div>
                </div>
            </div>

            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Token Reduction</div>
                    <div id="cp-reduction" class="ws-stat-value cp-reduction-value">0%</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Budget Used</div>
                    <div id="cp-budget" class="ws-stat-value">0%</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Generation Time</div>
                    <div id="cp-gen-time" class="ws-stat-value">0ms</div>
                </div>
                <div class="ws-card" role="listitem">
                    <div class="ws-card-title">Target</div>
                    <div id="cp-target" class="ws-stat-value">—</div>
                </div>
            </div>

            <div class="stats-grid" style="margin-bottom:14px">
                <div class="ws-card cp-status-card" role="listitem">
                    <div class="ws-card-title">Copy Status</div>
                    <div id="cp-copy-status" class="ws-stat-value cp-status-pending">Not copied</div>
                </div>
                <div class="ws-card cp-status-card" role="listitem">
                    <div class="ws-card-title">Export Status</div>
                    <div id="cp-export-status" class="ws-stat-value cp-status-pending">Not exported</div>
                </div>
            </div>
        </div>
    </section>

    <script nonce="${nonce}">${script}</script>
</body>
</html>`;
}
