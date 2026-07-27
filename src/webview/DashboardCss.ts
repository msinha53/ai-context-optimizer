export function getDashboardCss(): string {
    return /* css */ `
/* ── Reset & base ──────────────────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; }

body {
    font-family: var(--vscode-font-family);
    font-size:   var(--vscode-font-size, 13px);
    color:       var(--vscode-foreground);
    background:  var(--vscode-editor-background);
    margin: 0;
    padding: 20px 24px 48px;
}

/* ── Header ─────────────────────────────────────────────────────────────────── */
.header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 24px;
}
.header h1 {
    font-size: 1.25rem;
    font-weight: 600;
    margin: 0 0 4px;
}
.header p {
    font-size: 0.82rem;
    color: var(--vscode-descriptionForeground);
    margin: 0;
}

/* ── Buttons ─────────────────────────────────────────────────────────────────── */
.btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 14px;
    border: none;
    border-radius: 3px;
    font-size: 0.82rem;
    font-family: var(--vscode-font-family);
    cursor: pointer;
    background: var(--vscode-button-background);
    color:      var(--vscode-button-foreground);
    white-space: nowrap;
    transition: background 0.15s;
}
.btn:hover  { background: var(--vscode-button-hoverBackground); }
.btn:focus  { outline: 1px solid var(--vscode-focusBorder); outline-offset: 2px; }

.btn-secondary {
    background: var(--vscode-button-secondaryBackground,
                    var(--vscode-editorWidget-background));
    color:      var(--vscode-button-secondaryForeground,
                    var(--vscode-foreground));
    border: 1px solid var(--vscode-editorWidget-border);
}
.btn-secondary:hover {
    background: var(--vscode-button-secondaryHoverBackground,
                    var(--vscode-list-hoverBackground));
}

.btn-icon {
    padding: 2px 9px;
    font-size: 0.78rem;
    font-family: var(--vscode-font-family);
    background: transparent;
    color:  var(--vscode-textLink-foreground);
    border: 1px solid var(--vscode-editorWidget-border);
    border-radius: 3px;
    cursor: pointer;
    transition: background 0.12s;
}
.btn-icon:hover { background: var(--vscode-list-hoverBackground); }

/* ── Stats grid ──────────────────────────────────────────────────────────────── */
.stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
    gap: 12px;
    margin-bottom: 28px;
}

.stat-card {
    position: relative;
    overflow: hidden;
    background: var(--vscode-editorWidget-background);
    border: 1px solid var(--vscode-editorWidget-border);
    border-radius: 6px;
    padding: 14px 16px 16px;
}
/* Accent bar */
.stat-card::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 3px;
}
.stat-card--original::before  { background: var(--vscode-charts-blue,   #569cd6); }
.stat-card--optimized::before { background: var(--vscode-charts-green,  #4ec9b0); }
.stat-card--saved::before     { background: var(--vscode-charts-yellow, #dcdcaa); }
.stat-card--pct::before       { background: var(--vscode-charts-purple, #c586c0); }
.stat-card--quality::before   { background: var(--vscode-charts-green,  #4ec9b0); }
.stat-card--sensitive::before { background: #f44747; }

.stat-label {
    font-size: 0.70rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--vscode-descriptionForeground);
    margin-bottom: 8px;
}
.stat-value {
    font-size: 1.8rem;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
}
.stat-card--pct .stat-value      { color: var(--vscode-charts-purple, #c586c0); }
.stat-card--saved .stat-value    { color: var(--vscode-charts-green, #4ec9b0); }
.stat-card--quality .stat-value  { color: var(--vscode-charts-green, #4ec9b0); }
.stat-card--sensitive .stat-value { color: #f44747; }

/* ── Quality score colours ───────────────────────────────────────────────────── */
.qual-high { color: var(--vscode-charts-green,  #4ec9b0); font-weight: 600; }
.qual-mid  { color: var(--vscode-charts-yellow, #dcdcaa); font-weight: 600; }
.qual-low  { color: #f44747; font-weight: 600; }
.sensitive-warn { color: #f44747; font-weight: 600; }

/* ── Suggestion rows (Top Suggestions section) ───────────────────────────────── */
.suggestion-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 0;
    border-bottom: 1px solid var(--vscode-editorWidget-border);
    font-size: 0.85rem;
}
.suggestion-row:last-child { border-bottom: none; }
.suggestion-title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.suggestion-count {
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    border-radius: 10px;
    padding: 1px 8px;
    font-size: 0.75rem;
    margin-left: 8px;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
}
.empty-state-inline {
    color: var(--vscode-descriptionForeground);
    font-size: 0.85rem;
    padding: 8px 0;
    margin: 0;
}

/* ── Section header ──────────────────────────────────────────────────────────── */
.section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
}
.section-header h2 {
    font-size: 0.95rem;
    font-weight: 600;
    margin: 0;
}

/* ── Table ───────────────────────────────────────────────────────────────────── */
.table-wrapper {
    border: 1px solid var(--vscode-editorWidget-border);
    border-radius: 6px;
    overflow: hidden;
}

table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.83rem;
}

thead th {
    background: var(--vscode-editorWidget-background);
    color: var(--vscode-descriptionForeground);
    font-weight: 500;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 8px 12px;
    text-align: left;
    border-bottom: 1px solid var(--vscode-editorWidget-border);
    white-space: nowrap;
}
thead th.right { text-align: right; }

tbody tr {
    border-bottom: 1px solid var(--vscode-editorWidget-border);
    transition: background 0.1s;
}
tbody tr:last-child { border-bottom: none; }
tbody tr:hover { background: var(--vscode-list-hoverBackground); }

td {
    padding: 7px 12px;
    vertical-align: middle;
}

.col-time {
    white-space: nowrap;
    color: var(--vscode-descriptionForeground);
    font-size: 0.78rem;
    width: 56px;
}
.col-prompt {
    max-width: 240px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.col-num {
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    width: 80px;
}
.col-actions {
    text-align: right;
    white-space: nowrap;
    width: 56px;
}

.saved { color: var(--vscode-charts-green,  #4ec9b0); font-weight: 600; }
.pct   { color: var(--vscode-charts-purple, #c586c0); font-weight: 600; }

/* ── Row enter animation ─────────────────────────────────────────────────────── */
@keyframes rowEnter {
    from { opacity: 0; background: var(--vscode-list-hoverBackground); }
    to   { opacity: 1; background: transparent; }
}
.row-enter { animation: rowEnter 0.45s ease-out; }

/* ── Empty state ─────────────────────────────────────────────────────────────── */
.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 44px 20px;
    color: var(--vscode-descriptionForeground);
    gap: 10px;
    font-size: 0.88rem;
    text-align: center;
}
.empty-icon { font-size: 2rem; opacity: 0.35; }

/* ── Responsive ──────────────────────────────────────────────────────────────── */
@media (max-width: 520px) {
    .stats-grid { grid-template-columns: repeat(2, 1fr); }
}

@media (max-width: 380px) {
    .stats-grid { grid-template-columns: 1fr; }
}

/* Card layout for narrow panels (table → stacked cards) */
@media (max-width: 480px) {
    thead { display: none; }

    tbody tr {
        display: block;
        padding: 10px 12px;
        border-bottom: 1px solid var(--vscode-editorWidget-border);
    }

    td {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        padding: 3px 0;
        max-width: 100%;
        width: 100%;
    }

    td::before {
        content: attr(data-label);
        font-size: 0.70rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--vscode-descriptionForeground);
        margin-right: 8px;
        flex-shrink: 0;
    }

    .col-prompt { white-space: normal; }
    .col-num    { text-align: left; }
    .col-actions { justify-content: flex-end; }
    .col-time   { width: auto; }
}

/* ── Workspace section ───────────────────────────────────────────────────────── */
.section-divider { margin-top: 36px; }

.section-actions {
    display: flex;
    align-items: center;
    gap: 8px;
}

.ws-timestamp {
    font-size: 0.72rem;
    color: var(--vscode-descriptionForeground);
    white-space: nowrap;
}

/* Workspace stat card accents */
.stat-card--ws1::before { background: var(--vscode-charts-blue,   #569cd6); }
.stat-card--ws2::before { background: var(--vscode-charts-orange, #ce9178); }
.stat-card--ws3::before { background: var(--vscode-charts-green,  #4ec9b0); }
.stat-card--ws4::before { background: var(--vscode-charts-yellow, #dcdcaa); }

/* Two-column panel for languages + largest files */
.ws-two-col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 4px;
}

.ws-card {
    background: var(--vscode-editorWidget-background);
    border: 1px solid var(--vscode-editorWidget-border);
    border-radius: 6px;
    padding: 14px 16px;
}

.ws-card-title {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--vscode-descriptionForeground);
    margin-bottom: 12px;
}

/* Language bar rows */
.lang-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
}
.lang-row:last-child { margin-bottom: 0; }

.lang-name {
    font-size: 0.80rem;
    width: 86px;
    flex-shrink: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.lang-bar-track {
    flex: 1;
    height: 5px;
    background: var(--vscode-editorWidget-border);
    border-radius: 3px;
    overflow: hidden;
}

.lang-bar {
    height: 100%;
    background: var(--vscode-charts-blue, #569cd6);
    border-radius: 3px;
    transition: width 0.3s ease;
}

.lang-count {
    font-size: 0.75rem;
    color: var(--vscode-descriptionForeground);
    width: 32px;
    text-align: right;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
}

/* Largest file rows */
.file-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 0;
    border-bottom: 1px solid var(--vscode-editorWidget-border);
    font-size: 0.82rem;
}
.file-row:last-child { border-bottom: none; }

.file-path {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--vscode-editor-font-family);
    font-size: 0.77rem;
}

.file-size {
    color: var(--vscode-descriptionForeground);
    white-space: nowrap;
    font-size: 0.77rem;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
}

@media (max-width: 480px) {
    .ws-two-col { grid-template-columns: 1fr; }
}

/* ── Context Builder ─────────────────────────────────────────────────────── */

.ctx-input-row {
    display: flex;
    gap: 8px;
    margin: 12px 0 10px;
}

.ctx-prompt-input {
    flex: 1;
    padding: 6px 10px;
    border: 1px solid var(--vscode-input-border, #454545);
    border-radius: 4px;
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    font-size: 0.92rem;
    outline: none;
}
.ctx-prompt-input:focus {
    border-color: var(--vscode-focusBorder);
}

.btn-sm {
    padding: 5px 14px;
    font-size: 0.85rem;
}

.ctx-building {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 0;
    color: var(--vscode-descriptionForeground);
    font-size: 0.88rem;
}

.ctx-spinner {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 2px solid var(--vscode-descriptionForeground);
    border-top-color: var(--vscode-button-background);
    border-radius: 50%;
    animation: ctx-spin 0.8s linear infinite;
    flex-shrink: 0;
}
@keyframes ctx-spin { to { transform: rotate(360deg); } }

.ctx-empty-state {
    padding: 14px 0;
    color: var(--vscode-descriptionForeground);
    font-size: 0.88rem;
}

.ctx-meta-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    font-size: 0.85rem;
}

.ctx-prompt-label {
    flex: 1 1 auto;
    font-style: italic;
    color: var(--vscode-foreground);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ctx-badge {
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    border-radius: 10px;
    padding: 1px 8px;
    font-size: 0.78rem;
    white-space: nowrap;
}

.ctx-file-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.ctx-file-card {
    background: var(--vscode-editor-background);
    border: 1px solid var(--vscode-panel-border, #333);
    border-radius: 5px;
    overflow: hidden;
}

.ctx-file-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    flex-wrap: wrap;
}

.ctx-score-wrap {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
}

.ctx-score-track {
    width: 54px;
    height: 6px;
    background: var(--vscode-panel-border, #3a3a3a);
    border-radius: 3px;
    overflow: hidden;
}

.ctx-score-fill {
    height: 100%;
    border-radius: 3px;
    background: var(--vscode-button-background, #0e639c);
    transition: width 0.3s ease;
}

.ctx-score-fill--high   { background: #3fb950; }
.ctx-score-fill--medium { background: #d29922; }
.ctx-score-fill--low    { background: #8b949e; }

.ctx-score-num {
    font-size: 0.75rem;
    color: var(--vscode-descriptionForeground);
    font-variant-numeric: tabular-nums;
    min-width: 22px;
}

.ctx-file-path {
    flex: 1 1 auto;
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 0.82rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ctx-lang-badge {
    font-size: 0.72rem;
    padding: 1px 6px;
    border-radius: 8px;
    background: var(--vscode-panel-border, #3a3a3a);
    color: var(--vscode-descriptionForeground);
    white-space: nowrap;
    flex-shrink: 0;
}

.ctx-token-count {
    font-size: 0.77rem;
    color: var(--vscode-descriptionForeground);
    white-space: nowrap;
    flex-shrink: 0;
}

.ctx-inclusion {
    font-size: 0.72rem;
    padding: 1px 6px;
    border-radius: 8px;
    white-space: nowrap;
    flex-shrink: 0;
}
.ctx-inclusion--direct     { background: #1f4e2e; color: #3fb950; }
.ctx-inclusion--dependency { background: #2d3b1f; color: #a5c261; }
.ctx-inclusion--transitive { background: #2c2c2c; color: #8b949e; }

.ctx-reasons {
    border-top: 1px solid var(--vscode-panel-border, #333);
    padding: 4px 10px 6px;
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

.ctx-reason-pill {
    font-size: 0.72rem;
    color: var(--vscode-descriptionForeground);
    background: var(--vscode-panel-border, #2a2a2a);
    border-radius: 4px;
    padding: 1px 6px;
}

@media (max-width: 480px) {
    .ctx-input-row { flex-direction: column; }
    .ctx-file-header { flex-wrap: wrap; }
}

/* ── Last Optimization section ──────────────────────────────────────────── */

.last-opt-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 8px;
}

.last-opt-card {
    background: var(--vscode-editorWidget-background);
    border: 1px solid var(--vscode-editorWidget-border);
    border-radius: 6px;
    overflow: hidden;
}

.last-opt-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px 6px;
    border-bottom: 1px solid var(--vscode-editorWidget-border);
    background: var(--vscode-editor-background);
}

.last-opt-card-label {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--vscode-descriptionForeground);
    font-weight: 500;
}

.last-opt-prompt {
    padding: 10px 12px;
    font-size: 0.83rem;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 140px;
    overflow-y: auto;
    color: var(--vscode-foreground);
}

.last-opt-badge {
    font-size: 0.75rem;
    padding: 2px 8px;
    border-radius: 10px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}
.last-opt-badge--reduction {
    background: rgba(78, 201, 176, 0.15);
    color: var(--vscode-charts-green, #4ec9b0);
    border: 1px solid rgba(78, 201, 176, 0.3);
}
.last-opt-badge--quality {
    background: rgba(197, 134, 192, 0.15);
    color: var(--vscode-charts-purple, #c586c0);
    border: 1px solid rgba(197, 134, 192, 0.3);
}

.last-opt-rules {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 4px 0 12px;
}

.last-opt-rule-pill {
    font-size: 0.75rem;
    padding: 2px 8px;
    border-radius: 4px;
    background: var(--vscode-editorWidget-background);
    border: 1px solid var(--vscode-editorWidget-border);
    color: var(--vscode-descriptionForeground);
}
.last-opt-rule-pill::before { content: '\u2713  '; }

@media (max-width: 600px) {
    .last-opt-grid { grid-template-columns: 1fr; }
}

/* ── History search ───────────────────────────────────────────────────────── */

.history-search {
    padding: 4px 8px;
    border: 1px solid var(--vscode-input-border, #454545);
    border-radius: 3px;
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    font-size: 0.82rem;
    font-family: var(--vscode-font-family);
    width: 160px;
    outline: none;
}
.history-search:focus {
    border-color: var(--vscode-focusBorder);
    width: 200px;
    transition: width 0.15s ease;
}
.history-search::placeholder { color: var(--vscode-input-placeholderForeground); }

/* ── Workspace Intelligence stat card accents ───────────────────────────── */
.stat-card--idx1::before { background: var(--vscode-charts-blue,   #569cd6); }
.stat-card--idx2::before { background: var(--vscode-charts-green,  #4ec9b0); }
.stat-card--idx3::before { background: var(--vscode-charts-purple, #c586c0); }
.stat-card--idx4::before { background: var(--vscode-charts-yellow, #dcdcaa); }
.stat-card--idx5::before { background: var(--vscode-charts-orange, #ce9178); }
.stat-card--idx6::before { background: var(--vscode-charts-blue,   #569cd6); }

/* Index-build progress row */
.idx-status {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 0;
    color: var(--vscode-descriptionForeground);
    font-size: 0.88rem;
}

/* ── Dependency Graph stat card accents ─────────────────────────────────── */
.stat-card--dep1::before { background: var(--vscode-charts-red,    #f14c4c); }
.stat-card--dep2::before { background: var(--vscode-charts-orange, #ce9178); }
.stat-card--dep3::before { background: var(--vscode-charts-yellow, #dcdcaa); }
.stat-card--dep4::before { background: var(--vscode-charts-green,  #4ec9b0); }
.stat-card--dep5::before { background: var(--vscode-charts-blue,   #569cd6); }
.stat-card--dep6::before { background: var(--vscode-charts-red,    #f14c4c); }
.stat-card--dep7::before { background: var(--vscode-charts-purple, #c586c0); }

/* Most-connected symbol row */
.dep-connected-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    font-size: 0.83rem;
    padding: 6px 0;
}
.dep-connected-label {
    font-weight: 600;
    flex-shrink: 0;
}
.dep-connected-meta {
    color: var(--vscode-descriptionForeground);
    font-size: 0.78rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.dep-connected-badge {
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    border-radius: 10px;
    padding: 1px 8px;
    font-size: 0.75rem;
    white-space: nowrap;
    flex-shrink: 0;
}

/* ── Context Assembly ──────────────────────────────────────────────────────── */
.stat-card--pkg1::before { background: var(--vscode-charts-green,  #4ec9b0); }
.stat-card--pkg2::before { background: var(--vscode-charts-red,    #f14c4c); }
.stat-card--pkg3::before { background: var(--vscode-charts-blue,   #569cd6); }
.stat-card--pkg4::before { background: var(--vscode-charts-yellow, #dcdcaa); }
.stat-card--pkg5::before { background: var(--vscode-charts-purple, #c586c0); }

.ctx-budget-select {
    padding: 5px 8px;
    border: 1px solid var(--vscode-input-border, #454545);
    border-radius: 4px;
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    font-size: 0.88rem;
    outline: none;
    cursor: pointer;
}
.ctx-budget-select:focus {
    border-color: var(--vscode-focusBorder);
}

.ctx-excluded-list {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
    font-size: 0.83rem;
}
.ctx-excluded-list li {
    display: flex;
    justify-content: space-between;
    padding: 4px 0;
    border-bottom: 1px solid var(--vscode-widget-border, #454545);
    gap: 12px;
    color: var(--vscode-foreground);
}
.ctx-excluded-list li:last-child {
    border-bottom: none;
}
.ctx-excluded-reason {
    color: var(--vscode-descriptionForeground);
    font-size: 0.78rem;
    flex-shrink: 0;
}

/* ── Candidate Pipeline ────────────────────────────────────────────────────── */
.stat-card--pipe1::before { background: var(--vscode-charts-blue,   #569cd6); }
.stat-card--pipe2::before { background: var(--vscode-charts-green,  #4ec9b0); }
.stat-card--pipe3::before { background: var(--vscode-charts-yellow, #dcdcaa); }
.stat-card--pipe4::before { background: var(--vscode-charts-red,    #f14c4c); }
.stat-card--pipe5::before { background: var(--vscode-charts-purple, #c586c0); }

.pipe-provider-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 4px 0;
    border-bottom: 1px solid var(--vscode-widget-border, #454545);
    font-size: 0.83rem;
}
.pipe-provider-row:last-child { border-bottom: none; }
.pipe-provider-name {
    color: var(--vscode-foreground);
    font-weight: 500;
}
.pipe-provider-count {
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    border-radius: 10px;
    padding: 1px 8px;
    font-size: 0.75rem;
    flex-shrink: 0;
}

/* ── AI Pipeline ─────────────────────────────────────────────────────────── */
.stat-card--ai1::before { background: var(--vscode-charts-blue,    #569cd6); }
.stat-card--ai2::before { background: var(--vscode-charts-green,   #4ec9b0); }
.stat-card--ai3::before { background: var(--vscode-charts-yellow,  #dcdcaa); }
.stat-card--ai4::before { background: var(--vscode-charts-orange,  #ce9178); }
.stat-card--ai5::before { background: var(--vscode-charts-purple,  #c586c0); }

/* ── Intent Analysis ────────────────────────────────────────────────────── */
.intent-primary-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding: 10px 0 4px;
}
.intent-label {
    font-size: 0.78rem;
    color: var(--vscode-descriptionForeground);
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}
.intent-badge {
    display: inline-block;
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    border-radius: 4px;
    padding: 2px 10px;
    font-size: 0.85rem;
    font-weight: 600;
    letter-spacing: 0.02em;
}
.intent-confidence-value {
    font-size: 1rem;
    font-weight: 700;
    color: var(--vscode-charts-green, #4ec9b0);
}
.intent-chip-card {
    min-width: 0;
}
.intent-chip-list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;
    min-height: 22px;
}
.intent-chip {
    display: inline-block;
    background: var(--vscode-editor-inactiveSelectionBackground, #3a3d41);
    color: var(--vscode-foreground);
    border: 1px solid var(--vscode-widget-border, #454545);
    border-radius: 12px;
    padding: 1px 10px;
    font-size: 0.75rem;
}
.intent-chip--synonym {
    border-style: dashed;
    opacity: 0.85;
}
.intent-entity-list {
    margin-top: 4px;
    display: flex;
    flex-direction: column;
    gap: 3px;
}
.intent-entity-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.82rem;
}
.intent-entity-type {
    font-size: 0.7rem;
    color: var(--vscode-descriptionForeground);
    background: var(--vscode-editor-inactiveSelectionBackground, #3a3d41);
    border-radius: 3px;
    padding: 0 6px;
    flex-shrink: 0;
}
.intent-warnings {
    border-left: 3px solid var(--vscode-charts-yellow, #dcdcaa);
}
.intent-warnings .ws-card-title {
    color: var(--vscode-charts-yellow, #dcdcaa);
}
/* ── Entity Analysis (RC3.4.2.3) ──────────────────────────────────────────── */
.entity-fallback {
    border-left: 3px solid var(--vscode-charts-orange, #ce9178);
}
.entity-fallback .ws-card-title {
    color: var(--vscode-charts-orange, #ce9178);
}
.entity-match-row {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 5px 0;
    border-bottom: 1px solid var(--vscode-widget-border, #454545);
    font-size: 12px;
    flex-wrap: wrap;
}
.entity-match-row:last-child {
    border-bottom: none;
}
.entity-badge {
    display: inline-block;
    border-radius: 3px;
    padding: 1px 7px;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    flex-shrink: 0;
}
.entity-badge-exact {
    background: var(--vscode-charts-green, #4ec9b0);
    color: #1e1e1e;
}
.entity-badge-fuzzy {
    background: var(--vscode-charts-yellow, #dcdcaa);
    color: #1e1e1e;
}
.entity-badge-notfound {
    background: var(--vscode-charts-red, #f44747);
    color: #fff;
}
.entity-match-value {
    font-weight: 600;
    flex-shrink: 0;
}
.entity-match-type {
    opacity: 0.6;
    font-style: italic;
}
.entity-match-path {
    opacity: 0.8;
    word-break: break-all;
}
.entity-match-sim {
    margin-left: auto;
    opacity: 0.6;
    white-space: nowrap;
}
.entity-strategy-badge {
    display: inline-block;
    border-radius: 3px;
    padding: 1px 6px;
    font-size: 10px;
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    margin-left: 4px;
    opacity: 0.85;
}
.entity-score-row {
    width: 100%;
    font-size: 10px;
    opacity: 0.55;
    margin-top: 3px;
    padding-top: 3px;
    border-top: 1px solid var(--vscode-widget-border, #454545);
}
/* ── Smart Context Generation ──────────────────────────────────────────────── */
.sc-reduction-value {
    color: var(--vscode-charts-green, #4ec9b0);
    font-weight: 700;
}
.sc-quality-card {
    padding-bottom: 10px;
}
.sc-quality-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
}
.sc-quality-badge {
    display: inline-block;
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    border-radius: 4px;
    padding: 2px 12px;
    font-size: 1rem;
    font-weight: 700;
}
.sc-quality-bar-wrap {
    margin-top: 8px;
    height: 6px;
    background: var(--vscode-editor-inactiveSelectionBackground, #3a3d41);
    border-radius: 3px;
    overflow: hidden;
}
.sc-quality-bar {
    height: 100%;
    background: var(--vscode-charts-green, #4ec9b0);
    border-radius: 3px;
    transition: width 0.4s ease;
    width: 0%;
}
.sc-recommendations {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.sc-recommendation-row {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 0.78rem;
    color: var(--vscode-descriptionForeground);
}
.sc-recommendation-row::before {
    content: '›';
    color: var(--vscode-charts-yellow, #dcdcaa);
    flex-shrink: 0;
    font-weight: 700;
}
/* ── Explainability ──────────────────────────────────────────────────────── */
.expl-reason-row {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 0;
    border-bottom: 1px solid var(--vscode-widget-border, #454545);
}
.expl-reason-row:last-child {
    border-bottom: none;
}
.expl-reason-header {
    display: flex;
    align-items: center;
    gap: 8px;
}
.expl-reason-category {
    display: inline-block;
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
    border-radius: 3px;
    padding: 1px 8px;
    font-size: 0.7rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    flex-shrink: 0;
}
.expl-confidence {
    font-size: 0.75rem;
    color: var(--vscode-charts-green, #4ec9b0);
    font-weight: 600;
}
.expl-reason-text {
    font-size: 0.82rem;
    color: var(--vscode-foreground);
    flex: 1;
}
.expl-evidence {
    font-size: 0.75rem;
    color: var(--vscode-descriptionForeground);
    font-style: italic;
    margin-left: 4px;
}
/* ── Pipeline Validation ─────────────────────────────────────────────────── */
.pv-health-card {
    padding: 12px 14px;
}
.pv-health-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
}
.pv-health-score {
    font-size: 2rem;
    font-weight: 700;
    color: var(--vscode-foreground);
}
.pv-health-badge {
    display: inline-block;
    padding: 2px 10px;
    border-radius: 12px;
    font-size: 0.8rem;
    font-weight: 600;
    background: var(--vscode-badge-background, #4d4d4d);
    color: var(--vscode-badge-foreground, #fff);
}
.pv-health-badge.pv-excellent { background: var(--vscode-testing-iconPassed, #4caf50); color: #fff; }
.pv-health-badge.pv-good      { background: var(--vscode-charts-green, #5fb3a1); color: #fff; }
.pv-health-badge.pv-fair      { background: var(--vscode-charts-yellow, #dcdcaa); color: #1e1e1e; }
.pv-health-badge.pv-poor      { background: var(--vscode-charts-orange, #d7ba7d); color: #1e1e1e; }
.pv-health-badge.pv-critical  { background: var(--vscode-testing-iconFailed, #f44747); color: #fff; }
.pv-bar-wrap {
    height: 6px;
    background: var(--vscode-widget-border, #454545);
    border-radius: 3px;
    overflow: hidden;
}
.pv-health-bar {
    height: 100%;
    border-radius: 3px;
    background: var(--vscode-charts-green, #5fb3a1);
    transition: width 0.3s ease;
}
.pv-success { color: var(--vscode-testing-iconPassed, #4caf50); }
.pv-warning { color: var(--vscode-charts-yellow, #dcdcaa); }
.pv-error   { color: var(--vscode-testing-iconFailed, #f44747); }
.pv-issues-list,
.pv-recs-list {
    margin: 0;
    padding: 0 0 0 4px;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.pv-issue-row {
    font-size: 0.82rem;
    display: flex;
    gap: 6px;
    align-items: baseline;
}
.pv-issue-severity {
    font-weight: 700;
    font-size: 0.72rem;
    min-width: 54px;
    text-transform: uppercase;
}
.pv-issue-severity.sev-error   { color: var(--vscode-testing-iconFailed, #f44747); }
.pv-issue-severity.sev-warning { color: var(--vscode-charts-yellow, #dcdcaa); }
.pv-issue-severity.sev-info    { color: var(--vscode-descriptionForeground); }
.pv-issue-stage {
    font-size: 0.72rem;
    color: var(--vscode-descriptionForeground);
    font-style: italic;
    min-width: 110px;
}
.pv-rec-row {
    font-size: 0.82rem;
    display: flex;
    gap: 6px;
    align-items: baseline;
}
.pv-rec-priority {
    font-size: 0.72rem;
    font-weight: 600;
    min-width: 50px;
    text-transform: uppercase;
}
.pv-rec-priority.pri-high   { color: var(--vscode-testing-iconFailed, #f44747); }
.pv-rec-priority.pri-medium { color: var(--vscode-charts-yellow, #dcdcaa); }
.pv-rec-priority.pri-low    { color: var(--vscode-descriptionForeground); }
/* ── GitHub Copilot Integration ─────────────────────────────────────────── */
.cp-style-value {
    font-size: 1rem;
    font-weight: 600;
    color: var(--vscode-charts-blue, #4fc3f7);
}
.cp-reduction-value {
    color: var(--vscode-charts-green, #4ec9b0);
    font-weight: 700;
}
.cp-status-card {
    padding: 8px 12px;
}
.cp-status-pending {
    color: var(--vscode-descriptionForeground);
    font-style: italic;
}
.cp-status-done {
    color: var(--vscode-testing-iconPassed, #4caf50);
    font-weight: 600;
}
.cp-status-failed {
    color: var(--vscode-testing-iconFailed, #f44747);
    font-weight: 600;
}
/* ── Onboarding Banner (RC3.3) ──────────────────────────────────────────── */
.onboarding-banner {
    background: var(--vscode-editorInfo-background, rgba(79, 195, 247, 0.1));
    border: 1px solid var(--vscode-charts-blue, #4fc3f7);
    border-radius: 6px;
    padding: 12px 16px;
    margin: 12px 20px;
    display: flex;
    align-items: flex-start;
    gap: 12px;
}
.onboarding-banner-body {
    flex: 1;
}
.onboarding-banner-title {
    font-weight: 700;
    font-size: 0.95rem;
    margin-bottom: 4px;
    color: var(--vscode-charts-blue, #4fc3f7);
}
.onboarding-banner-text {
    font-size: 0.875rem;
    color: var(--vscode-foreground);
    opacity: 0.9;
}
.onboarding-banner-dismiss {
    background: transparent;
    border: 1px solid var(--vscode-charts-blue, #4fc3f7);
    color: var(--vscode-charts-blue, #4fc3f7);
    border-radius: 4px;
    padding: 4px 10px;
    cursor: pointer;
    font-size: 0.8rem;
    white-space: nowrap;
    flex-shrink: 0;
}
.onboarding-banner-dismiss:hover {
    background: var(--vscode-charts-blue, #4fc3f7);
    color: var(--vscode-editor-background, #1e1e1e);
}
`;
}
