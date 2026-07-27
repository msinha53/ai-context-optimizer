import * as vscode from 'vscode';
import { ICommand }                     from '../models/ICommand';
import { IPromptValidationPipeline }    from '../models/IPromptValidationPipeline';
import { ISensitiveDataScannerService } from '../models/ISensitiveDataScannerService';
import { IDashboardStore }              from '../models/DashboardState';
import { SensitiveMatch, RiskLevel }   from '../models/SensitiveMatch';
import { ValidationReport }            from '../models/ValidationReport';
import { Constants }                   from '../utils/Constants';
import { ConfigManager }               from '../utils/ConfigManager';

export class OptimizePromptCommand implements ICommand {
    readonly commandId = Constants.Commands.OPTIMIZE_PROMPT;

    /** Cancels any pending auto-hide for the status bar. */
    private _hideTimer: ReturnType<typeof setTimeout> | undefined;

    constructor(
        private readonly pipeline:         IPromptValidationPipeline,
        private readonly sensitiveScanner: ISensitiveDataScannerService,
        private readonly dashboardStore:   IDashboardStore,
        private readonly logger:           { error(msg: string, err?: Error): void; info(msg: string): void },
        private readonly reportChannel:    vscode.OutputChannel,
        private readonly statusBar:        vscode.StatusBarItem,
    ) {}

    async execute(): Promise<void> {
        const text = await vscode.window.showInputBox({
            title:          'AI Context Optimizer — Optimize Prompt',
            prompt:         'Paste your prompt here',
            placeHolder:    'Type or paste the prompt to optimise…',
            ignoreFocusOut: true,
        });

        if (text === undefined) { return; }

        const trimmed = text.trim();
        if (!trimmed) {
            vscode.window.showWarningMessage('Please enter a prompt to optimise.');
            return;
        }

        const enableScanner = ConfigManager.enableSensitiveScanner();
        const autoMask      = ConfigManager.autoMaskSensitiveData();
        const showDashboard = ConfigManager.showDashboardAfterOptimization();

        // ── Step 1: Sensitive data pre-scan ───────────────────────────────────
        let applyMasking = false;
        let preScan: SensitiveMatch[];

        if (enableScanner) {
            const matches = this.sensitiveScanner.scan(trimmed);
            preScan = matches;
            if (matches.length > 0) {
                if (autoMask) {
                    applyMasking = true;
                } else {
                    const choice = await vscode.window.showWarningMessage(
                        this.buildSensitiveWarning(matches),
                        { modal: true },
                        'Mask & Continue',
                        'Continue Without Masking',
                    );
                    if (choice === undefined) { return; }
                    applyMasking = choice === 'Mask & Continue';
                }
            }
        } else {
            preScan = [];
        }

        // ── Step 2: Run the validation pipeline ───────────────────────────────
        let report: ValidationReport | undefined;
        try {
            report = await vscode.window.withProgress(
                { location: vscode.ProgressLocation.Notification, title: 'AI Context Optimizer: Analysing…', cancellable: false },
                () => this.pipeline.run(trimmed, applyMasking, preScan),
            );
        } catch (err) {
            this.logger.error(`OptimizePromptCommand: ${String(err)}`, err instanceof Error ? err : undefined);
            vscode.window.showErrorMessage(`Optimisation failed — ${String(err)}`);
            return;
        }

        // ── Step 3: Record + report ────────────────────────────────────────────
        this.dashboardStore.recordValidation(report);
        this.writeReport(report);
        this.updateStatusBar(report);

        // ── Step 4: Concise notification ──────────────────────────────────────
        const opt       = report.optimizationResult;
        const qualDelta = report.qualityAfter.score - report.qualityBefore.score;
        const qualStr   = `Q ${report.qualityBefore.score}%\u2192${report.qualityAfter.score}%${qualDelta > 0 ? ' (+' + qualDelta + ')' : ''}`;
        const tokStr    = `\u2193${opt.reductionPercentage}% tokens`;
        const sensStr   = report.sensitiveMatches.length > 0
            ? `  \u00b7  ${report.sensitiveMatches.length} finding(s)${report.wasMasked ? ' masked' : ''}`
            : '';

        const action = await vscode.window.showInformationMessage(
            `${tokStr}  \u00b7  ${qualStr}${sensStr}`,
            'View Report',
            'Open Dashboard',
        );
        if (action === 'View Report')    { this.reportChannel.show(true); }
        if (action === 'Open Dashboard') { vscode.commands.executeCommand(Constants.Commands.DASHBOARD); }

        if (showDashboard) { vscode.commands.executeCommand(Constants.Commands.DASHBOARD); }
    }

    // ── Status bar ────────────────────────────────────────────────────────────

    private updateStatusBar(report: ValidationReport): void {
        const opt       = report.optimizationResult;
        const delta     = report.qualityAfter.score - report.qualityBefore.score;
        const sign      = delta > 0 ? '+' : '';
        const shield    = report.sensitiveMatches.length > 0
            ? (report.wasMasked ? '  $(shield) \u2713' : '  $(shield) \u26a0')
            : '';

        this.statusBar.text        = `$(check) AI Opt  \u2193${opt.reductionPercentage}%  Q${sign}${delta}${shield}`;
        this.statusBar.tooltip     = `Saved ${opt.reductionPercentage}% tokens \u00b7 Quality ${report.qualityBefore.score}% \u2192 ${report.qualityAfter.score}%`;
        this.statusBar.show();

        if (this._hideTimer !== undefined) { clearTimeout(this._hideTimer); }
        const ms = ConfigManager.statusBarDurationSeconds() * 1000;
        if (ms > 0) { this._hideTimer = setTimeout(() => this.statusBar.hide(), ms); }
    }

    // ── Sensitive data warning ─────────────────────────────────────────────────

    private buildSensitiveWarning(matches: SensitiveMatch[]): string {
        const ORDER: RiskLevel[] = ['critical', 'high', 'medium', 'low'];
        const grouped = new Map<RiskLevel, string[]>();
        for (const m of matches) {
            const list = grouped.get(m.riskLevel) ?? [];
            const label = m.type.replace(/_/g, ' ');
            if (!list.includes(label)) { list.push(label); }
            grouped.set(m.riskLevel, list);
        }
        const lines: string[] = [`${matches.length} sensitive finding(s) detected:`];
        for (const lvl of ORDER) {
            const types = grouped.get(lvl);
            if (types && types.length > 0) {
                lines.push(`  ${lvl.toUpperCase()}: ${types.join(', ')}`);
            }
        }
        return lines.join('\n');
    }

    // ── Optimization report ────────────────────────────────────────────────────

    private writeReport(report: ValidationReport): void {
        const opt  = report.optimizationResult;
        const SEP  = '\u2500'.repeat(44);
        const TOP  = '\u2550'.repeat(44);
        const pad  = (s: string | number, w = 8) => String(s).padStart(w);
        const sign = (n: number) => n > 0 ? '+' + n : String(n);

        this.reportChannel.clear();

        // ── Header ──────────────────────────────────────────────────────────
        this.reportChannel.appendLine(TOP);
        this.reportChannel.appendLine('  AI Context Optimizer \u2014 Optimization Report');
        this.reportChannel.appendLine(TOP);
        this.reportChannel.appendLine(`  ${new Date(report.timestamp).toLocaleString()}`);
        this.reportChannel.appendLine('');

        // ── Token reduction ─────────────────────────────────────────────────
        this.reportChannel.appendLine('  TOKEN REDUCTION');
        this.reportChannel.appendLine(SEP);
        this.reportChannel.appendLine(`  Original Tokens  :${pad(opt.originalTokenCount.toLocaleString())}`);
        this.reportChannel.appendLine(`  Optimized Tokens :${pad(opt.optimizedTokenCount.toLocaleString())}`);
        this.reportChannel.appendLine(`  Saved            :${pad(Math.max(0, opt.originalTokenCount - opt.optimizedTokenCount).toLocaleString())} (${opt.reductionPercentage}%)`);
        this.reportChannel.appendLine('');

        // ── Quality analysis ────────────────────────────────────────────────
        this.reportChannel.appendLine('  QUALITY ANALYSIS');
        this.reportChannel.appendLine(SEP);
        this.reportChannel.appendLine(`  Before           :${pad(report.qualityBefore.score + '%')}`);
        this.reportChannel.appendLine(`  After            :${pad(report.qualityAfter.score + '%')}`);
        const imp = report.qualityAfter.score - report.qualityBefore.score;
        this.reportChannel.appendLine(`  Improvement      :${pad(sign(imp) + '%')}`);
        this.reportChannel.appendLine(`  AI Understanding :${pad(report.qualityAfter.estimatedAiUnderstanding + '%')}`);
        this.reportChannel.appendLine('');

        // ── Sensitive data ──────────────────────────────────────────────────
        this.reportChannel.appendLine('  SENSITIVE DATA');
        this.reportChannel.appendLine(SEP);
        this.reportChannel.appendLine(`  Findings         :${pad(report.sensitiveMatches.length)}`);
        this.reportChannel.appendLine(`  Masked           :${report.wasMasked ? '     Yes' : '      No'}`);
        if (report.sensitiveMatches.length > 0) {
            this.reportChannel.appendLine('');
            for (const m of report.sensitiveMatches) {
                this.reportChannel.appendLine(`    [\u26a0 ${m.riskLevel.toUpperCase()}] ${m.type.replace(/_/g, ' ')}  (confidence: ${m.confidenceScore}%)`);
                this.reportChannel.appendLine(`       ${m.reason}`);
                this.reportChannel.appendLine(`       \u2192 ${m.recommendation}`);
            }
        }
        this.reportChannel.appendLine('');

        // ── Optimization rules applied ──────────────────────────────────────
        this.reportChannel.appendLine('  OPTIMIZATIONS APPLIED');
        this.reportChannel.appendLine(SEP);
        if (opt.suggestions.length === 0) {
            this.reportChannel.appendLine('  (no rules triggered — prompt was already clean)');
        } else {
            for (const r of opt.suggestions) {
                this.reportChannel.appendLine(`  \u2713 ${r}`);
            }
        }
        this.reportChannel.appendLine('');

        // ── Quality score breakdown ─────────────────────────────────────────
        this.reportChannel.appendLine('  QUALITY SCORE BREAKDOWN (after)');
        this.reportChannel.appendLine(SEP);
        const nonZero = report.qualityAfter.scoreBreakdown.filter(b => b.points !== 0);
        const zero    = report.qualityAfter.scoreBreakdown.filter(b => b.points === 0);
        for (const b of nonZero) {
            const pts  = b.points > 0 ? `+${b.points}` : String(b.points);
            const col  = b.points < 0 ? '  \u2212 ' : '  + ';
            this.reportChannel.appendLine(`${col}${pad(pts, 4)}  ${b.criterion.padEnd(24)}  ${b.reason}`);
        }
        if (zero.length > 0) {
            this.reportChannel.appendLine(`       --- strengths (no deduction) ---`);
            for (const b of zero) {
                this.reportChannel.appendLine(`       \u2713  ${b.criterion.padEnd(24)}  ${b.reason}`);
            }
        }
        this.reportChannel.appendLine('');

        // ── Issues (before) ─────────────────────────────────────────────────
        if (report.qualityBefore.issues.length > 0) {
            this.reportChannel.appendLine('  ISSUES BEFORE OPTIMIZATION');
            this.reportChannel.appendLine(SEP);
            for (const issue of report.qualityBefore.issues) {
                this.reportChannel.appendLine(`  [${issue.severity.toUpperCase()}] ${issue.message}`);
                this.reportChannel.appendLine(`         ${issue.detail}`);
            }
            this.reportChannel.appendLine('');
        }

        // ── Remaining suggestions ────────────────────────────────────────────
        if (report.qualityAfter.suggestions.length > 0) {
            this.reportChannel.appendLine('  REMAINING SUGGESTIONS');
            this.reportChannel.appendLine(SEP);
            for (const s of report.qualityAfter.suggestions) {
                this.reportChannel.appendLine(`  \u2022 ${s.title}`);
                this.reportChannel.appendLine(`    ${s.description}`);
                if (s.example) {
                    this.reportChannel.appendLine(`    Example: ${s.example}`);
                }
            }
            this.reportChannel.appendLine('');
        }

        // ── Strengths (after) ────────────────────────────────────────────────
        if (report.qualityAfter.strengths.length > 0) {
            this.reportChannel.appendLine('  STRENGTHS AFTER OPTIMIZATION');
            this.reportChannel.appendLine(SEP);
            for (const s of report.qualityAfter.strengths) {
                this.reportChannel.appendLine(`  \u2713 ${s}`);
            }
            this.reportChannel.appendLine('');
        }

        this.reportChannel.appendLine(TOP);
    }

    register(context: vscode.ExtensionContext): vscode.Disposable {
        const disposable = vscode.commands.registerCommand(this.commandId, () => this.execute());
        context.subscriptions.push(disposable);
        return disposable;
    }
}
