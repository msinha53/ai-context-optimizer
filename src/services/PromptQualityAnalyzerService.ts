import { IPromptQualityAnalyzerService }                          from '../models/IPromptQualityAnalyzerService';
import { PromptQualityResult, ComplexityLevel, ScoreBreakdownItem } from '../models/PromptQualityResult';
import { PromptIssue, IssueSeverity }                              from '../models/PromptIssue';
import { PromptSuggestion }                                        from '../models/PromptSuggestion';

// ── Module-level constants (compiled once) ────────────────────────────────────

const STOP_WORDS = new Set([
    'the','a','an','is','in','of','to','and','or','for','with','that','this',
    'it','be','are','was','not','on','at','by','from','as','i','you','we',
    'my','your','our','he','she','they','have','has','had','do','does','did',
    'will','would','could','should','may','might','can','must','shall',
]);

const ACTION_VERBS = new Set([
    'fix','create','implement','refactor','explain','analyze','analyse','generate','build',
    'write','design','optimize','debug','test','review','improve','convert','add',
    'remove','update','show','list','find','compare','describe','modify','delete',
    'check','verify','migrate','integrate','configure','return','produce','summarize',
    'document','parse','format','validate','extend','override','mock','trace',
]);

const OUTPUT_KEYWORDS = [
    'return','output','result','show','display','should','expect','want','need',
    'generate','create','produce','give','provide','list','print','provide',
    'response','reply','answer','suggest','recommend','include','output',
];

const FORMAT_KEYWORDS = [
    'format','json','xml','markdown','bullet','list','table','example','step',
    'numbered','plain','html','yaml','csv','code block','section','heading',
    'paragraph','summary','outline','diagram',
];

const CONTEXT_KEYWORDS = [
    'file','function','class','method','variable','code','project','line','module',
    'component','service','type','interface','field','property','repository','endpoint',
    'route','controller','api','database','query','schema','model','entity','dto',
];

const TECHNICAL_KEYWORDS = [
    'code','function','class','method','api','fix','implement','debug','test','build',
    'deploy','refactor','component','service','module','bug','error','exception',
    'variable','repository','endpoint','query','schema','type','interface',
];

const FILLER_PHRASES = [
    'please help','can you help','can you please','help me with',
    'i need help with','could you please','would you mind',
    'i was wondering if you could','i would like you to','i want you to',
];

const PROGRAMMING_LANGUAGES = [
    'typescript','javascript','python','c#','csharp','java',' go ','golang',
    'rust','ruby','php','swift','kotlin','c++','cpp','sql','bash','powershell',
    'scala','dart','html','css','sass','less','react','angular','vue',
    '.net','asp.net','dotnet','node.js','nodejs','next.js','nuxt','svelte',
    'flutter','xamarin','blazor','f#','elixir','clojure','haskell','lua',
];

/** Quality-focus terms that indicate a well-scoped, specific prompt. */
const QUALITY_DOMAIN_TERMS = [
    'performance','security','scalability','reliability','maintainability',
    'error handling','edge case','test coverage','architecture','best practices',
    'optimization','validation','authentication','authorization','accessibility',
    'logging','monitoring','resilience','concurrency','thread safety',
    'memory leak','race condition','caching','latency','throughput',
    'solid principle','design pattern','clean code','separation of concern',
];

/** Detects bullet-list lines (-, *, •) or numbered lists. */
const BULLET_RE   = /^\s*[-*\u2022]\s+\S/m;
const NUMBERED_RE = /^\s*\d+[.)]\s+\S/m;

/** Role/persona declarations. */
const PERSONA_RE = /\b(you are|act as|as a|as an|pretend|your role)\b/i;

// ── Service ───────────────────────────────────────────────────────────────────

export class PromptQualityAnalyzerService implements IPromptQualityAnalyzerService {
    /** Single-entry cache: identical consecutive prompts skip re-analysis (Task 8). */
    private _cacheKey: string | undefined;
    private _cacheVal: PromptQualityResult | undefined;

    analyze(prompt: string): PromptQualityResult {
        if (this._cacheKey === prompt && this._cacheVal !== undefined) {
            return this._cacheVal;
        }
        const result     = this._run(prompt);
        this._cacheKey   = prompt;
        this._cacheVal   = result;
        return result;
    }

    private _run(prompt: string): PromptQualityResult {
        const lower     = prompt.toLowerCase();
        const words     = prompt.trim().split(/\s+/).filter(w => w.length > 0);
        const wordCount = words.length;
        const sentences = this.splitSentences(prompt);

        const issues:    PromptIssue[]        = [];
        const suggest:   PromptSuggestion[]   = [];
        const strengths: string[]             = [];
        const breakdown: ScoreBreakdownItem[] = [];
        let deductions = 0;
        let bonuses    = 0;

        // ── Pre-detect structure (used by multiple rules) ─────────────────────
        const hasStructure  = BULLET_RE.test(prompt) || NUMBERED_RE.test(prompt);
        const bulletCount   = (prompt.match(/^\s*[-*\u2022]\s+\S/gm) || []).length
                            + (prompt.match(/^\s*\d+[.)]\s+\S/gm) || []).length;

        // ── Rule 1: Prompt length ─────────────────────────────────────────────
        if (wordCount < 6) {
            this.penalise(20, 'Prompt Length',    `Very short (${wordCount} word(s))`,         deductions, breakdown, issues, 'TOO_SHORT', 'error',   'Prompt is too short', `Only ${wordCount} word(s). AI needs more context.`);
            deductions += 20;
            suggest.push({ title: 'Expand your prompt', description: 'Add task details, context, and expected output.', example: 'Instead of "fix this", write "Fix the null reference in UserService.GetById() when userId is 0."' });
        } else if (wordCount < 10) {
            deductions += 8;
            this.addIssue(issues, 'TOO_SHORT', 'warning', 'Prompt is too brief', `${wordCount} words is below the recommended minimum of 10.`);
            breakdown.push({ criterion: 'Prompt Length', points: -8, reason: `Brief (${wordCount} words)` });
        } else if (wordCount > 500) {
            deductions += 5;
            this.addIssue(issues, 'TOO_LONG', 'warning', 'Prompt may be too long', `${wordCount} words. Consider splitting into smaller focused prompts.`);
            breakdown.push({ criterion: 'Prompt Length', points: -5, reason: `Very long (${wordCount} words)` });
        } else {
            strengths.push('Adequate prompt length');
            breakdown.push({ criterion: 'Prompt Length', points: 0, reason: 'Good length' });
        }

        // ── Rule 2: Duplicate sentences ───────────────────────────────────────
        const seen = new Set<string>();
        let hasDupes = false;
        for (const s of sentences) {
            const key = s.toLowerCase().replace(/\s+/g, ' ').trim();
            if (key.length > 8 && seen.has(key)) { hasDupes = true; break; }
            seen.add(key);
        }
        if (hasDupes) {
            deductions += 10;
            this.addIssue(issues, 'DUPLICATE_INSTRUCTIONS', 'warning', 'Duplicate instructions detected', 'One or more sentences are repeated. Remove redundant instructions.');
            breakdown.push({ criterion: 'Duplicate Instructions', points: -10, reason: 'Repeated sentences waste tokens' });
        }

        // ── Rule 3: Missing context (technical prompts) ───────────────────────
        const isTechnical = TECHNICAL_KEYWORDS.some(kw => lower.includes(kw));
        const hasContext  = CONTEXT_KEYWORDS.some(kw => lower.includes(kw));
        if (isTechnical && !hasContext) {
            deductions += 8;
            this.addIssue(issues, 'MISSING_CONTEXT', 'warning', 'Missing specific context', 'No file names, functions, or classes referenced.');
            breakdown.push({ criterion: 'Specific Context', points: -8, reason: 'No code elements referenced' });
            suggest.push({ title: 'Reference specific code elements', description: 'Mention the file, class, or function.', example: 'In src/services/UserService.ts, findById() returns undefined when id is 0.' });
        } else if (hasContext) {
            strengths.push('Contains specific context');
            breakdown.push({ criterion: 'Specific Context', points: 0, reason: 'Code elements referenced' });
        }

        // ── Rule 4: Missing expected output ──────────────────────────────────
        const hasOutput = OUTPUT_KEYWORDS.some(kw => lower.includes(kw));
        if (!hasOutput && wordCount >= 5) {
            deductions += 12;
            this.addIssue(issues, 'MISSING_EXPECTED_OUTPUT', 'warning', 'Expected output not specified', 'Describe what you want the AI to produce.');
            breakdown.push({ criterion: 'Expected Output', points: -12, reason: 'No output specification' });
            suggest.push({ title: 'Specify expected output', description: 'Tell the AI exactly what to return.', example: 'Return a TypeScript function that… / Show me a list of…' });
        } else if (hasOutput) {
            strengths.push('Expected output described');
            breakdown.push({ criterion: 'Expected Output', points: 0, reason: 'Output described' });
        }

        // ── Rule 5: Missing programming language ─────────────────────────────
        const hasLanguage = PROGRAMMING_LANGUAGES.some(lang => lower.includes(lang));
        if (isTechnical && !hasLanguage) {
            deductions += 8;
            this.addIssue(issues, 'MISSING_LANGUAGE', 'info', 'Programming language not specified', 'Stating the language gives the AI better context for syntax and idioms.');
            breakdown.push({ criterion: 'Programming Language', points: -8, reason: 'Language not mentioned' });
            suggest.push({ title: 'Specify the programming language', description: 'Include the language name early.', example: 'In TypeScript, implement a generic retry function that…' });
        } else if (isTechnical && hasLanguage) {
            strengths.push('Programming language specified');
            breakdown.push({ criterion: 'Programming Language', points: 0, reason: 'Language stated' });
        }

        // ── Rule 6: Missing format (structured content counts as format) ──────
        const hasFormat = FORMAT_KEYWORDS.some(kw => lower.includes(kw)) || hasStructure;
        if (!hasFormat && wordCount >= 10) {
            deductions += 6;
            this.addIssue(issues, 'MISSING_FORMAT', 'info', 'No output format specified', 'Specifying a format (JSON, markdown, bullet list) improves consistency.');
            breakdown.push({ criterion: 'Output Format', points: -6, reason: 'Format not specified' });
        } else if (hasFormat) {
            strengths.push('Output format or structure specified');
            breakdown.push({ criterion: 'Output Format', points: 0, reason: 'Format specified' });
        }

        // ── Rule 7: Generic filler phrases ───────────────────────────────────
        const hasFillers = FILLER_PHRASES.some(p => lower.includes(p));
        if (hasFillers) {
            deductions += 8;
            this.addIssue(issues, 'GENERIC_WORDING', 'info', 'Filler phrases detected', 'Phrases like "please help me" waste tokens. Use direct imperative commands.');
            breakdown.push({ criterion: 'Wording Efficiency', points: -8, reason: 'Filler phrases present' });
        } else if (wordCount > 5) {
            strengths.push('Direct, filler-free wording');
            breakdown.push({ criterion: 'Wording Efficiency', points: 0, reason: 'No filler phrases' });
        }

        // ── Rule 8: Overused keywords ─────────────────────────────────────────
        const freq = new Map<string, number>();
        for (const w of words) {
            const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (clean.length > 3 && !STOP_WORDS.has(clean)) {
                freq.set(clean, (freq.get(clean) ?? 0) + 1);
            }
        }
        const overused = [...freq.entries()].filter(([, c]) => c > 3);
        if (overused.length > 0) {
            deductions += 5;
            const wl = overused.map(([w, c]) => `"${w}" (${c}x)`).join(', ');
            this.addIssue(issues, 'REPEATED_KEYWORDS', 'info', 'Overused keywords', `Words repeated >3 times: ${wl}.`);
            breakdown.push({ criterion: 'Keyword Variety', points: -5, reason: `Overused: ${wl}` });
        }

        // ── Rule 9: Unclear objective ─────────────────────────────────────────
        const first8 = words.slice(0, 8).map(w => w.toLowerCase().replace(/[^a-z]/g, ''));
        const hasVerb = first8.some(w => ACTION_VERBS.has(w));
        if (!hasVerb && wordCount > 5) {
            deductions += 10;
            this.addIssue(issues, 'UNCLEAR_OBJECTIVE', 'warning', 'Unclear objective', 'Start with a clear action verb (Fix, Create, Explain, Refactor, Implement, Analyze…).');
            breakdown.push({ criterion: 'Clear Objective', points: -10, reason: 'No action verb found' });
            suggest.push({ title: 'Start with an action verb', description: 'The first word should communicate your intent.', example: '"Implement", "Fix", "Explain", "Create", "Refactor", "Analyze"' });
        } else if (hasVerb) {
            strengths.push('Clear directive verb');
            breakdown.push({ criterion: 'Clear Objective', points: 0, reason: 'Action verb present' });
        }

        // ── Rule 10: Very long sentences ──────────────────────────────────────
        const longSents = sentences.filter(s => s.split(/\s+/).length > 50);
        if (longSents.length > 0) {
            deductions += 5;
            this.addIssue(issues, 'LONG_SENTENCES', 'info', 'Very long sentences detected', `${longSents.length} sentence(s) exceed 50 words. Break them up.`);
            breakdown.push({ criterion: 'Sentence Length', points: -5, reason: `${longSents.length} sentence(s) over 50 words` });
        }

        // ── Bonus 1: Structured content (bullet/numbered list) ────────────────
        if (hasStructure) {
            const pts = bulletCount >= 3 ? 15 : 10;
            bonuses += pts;
            strengths.push('Well-structured with clear sections');
            breakdown.push({ criterion: 'Structured Content', points: pts, reason: `${bulletCount} structured point(s) detected` });
        }

        // ── Bonus 2: Quality-domain focus terms ───────────────────────────────
        const matched = QUALITY_DOMAIN_TERMS.filter(t => lower.includes(t));
        if (matched.length > 0) {
            const pts = Math.min(10, matched.length * 4);
            bonuses += pts;
            strengths.push('Targets specific quality dimensions');
            breakdown.push({ criterion: 'Quality Focus', points: pts, reason: `Focuses on: ${matched.slice(0, 3).join(', ')}` });
        }

        // ── Bonus 3: Role / persona ───────────────────────────────────────────
        if (PERSONA_RE.test(prompt)) {
            bonuses += 5;
            strengths.push('AI role explicitly defined');
            breakdown.push({ criterion: 'Role Definition', points: 5, reason: 'Persona or role specified' });
        }

        const score                    = Math.max(0, Math.min(100, 100 - deductions + bonuses));
        const complexity               = this.calcComplexity(wordCount);
        const estimatedAiUnderstanding = this.calcUnderstanding(score, complexity);

        return { score, scoreBreakdown: breakdown, issues, suggestions: suggest, strengths, complexity, estimatedAiUnderstanding };
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    /** Convenience: record a deduction in breakdown and add an issue. */
    private penalise(
        pts: number, criterion: string, reason: string,
        _deductions: number, breakdown: ScoreBreakdownItem[],
        issues: PromptIssue[], code: string, severity: IssueSeverity, message: string, detail: string,
    ): void {
        breakdown.push({ criterion, points: -pts, reason });
        this.addIssue(issues, code, severity, message, detail);
    }

    private addIssue(issues: PromptIssue[], code: string, severity: IssueSeverity, message: string, detail: string): void {
        issues.push({ code, severity, message, detail });
    }

    private splitSentences(text: string): string[] {
        return text.replace(/([.!?])\s+/g, '$1\n').split('\n').map(s => s.trim()).filter(s => s.length > 0);
    }

    private calcComplexity(wordCount: number): ComplexityLevel {
        if (wordCount < 20)  { return 'low'; }
        if (wordCount < 150) { return 'medium'; }
        return 'high';
    }

    private calcUnderstanding(score: number, complexity: ComplexityLevel): number {
        const adj = complexity === 'low' ? -8 : complexity === 'high' ? -3 : 0;
        return Math.min(100, Math.max(0, score + adj));
    }
}
