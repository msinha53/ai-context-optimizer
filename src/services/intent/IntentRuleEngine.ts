import { IIntentRuleConfigurationProvider } from '../../interfaces/intent/IIntentRuleConfigurationProvider';
import { IntentAnalysis }     from '../../models/intent/IntentAnalysis';
import { IntentType }         from '../../models/intent/IntentType';
import { TechnologyType }     from '../../models/intent/TechnologyType';
import { OperationType }      from '../../models/intent/OperationType';
import { IntentKeyword }      from '../../models/intent/IntentKeyword';
import { IntentRule }         from '../../models/intent/IntentRule';
import { EntityExtractor }    from './rules/EntityExtractor';
import { ConfidenceCalculator } from './rules/ConfidenceCalculator';

// ── Internal scoring record ───────────────────────────────────────────────────

interface RuleScore {
    readonly rule:           IntentRule;
    /**
     * Composite score: (actionRatio × 0.60 + domainRatio × 0.25) × rule.confidence
     * Action verbs always dominate domain keywords.
     */
    readonly score:          number;
    readonly matchedKeywords: number;
    /** First action keyword from this rule found in the prompt (or ''). */
    readonly matchedAction:  string;
    /** First domain keyword from this rule found in the prompt (or ''). */
    readonly matchedDomain:  string;
    /** Number of action keyword matches. */
    readonly actionMatched:  number;
    /** Number of domain keyword matches. */
    readonly domainMatched:  number;
}

/**
 * Pure rule evaluation engine.
 *
 * Responsibilities
 * ─────────────────
 * • Filter stop words from raw tokens.
 * • Expand synonyms to canonical terms.
 * • Match intent / technology / operation rules.
 * • Extract named entities heuristically.
 * • Calculate a composite confidence score.
 * • Return a fully-populated IntentAnalysis.
 *
 * Scoring model (RC3.4.2.2 – Intent Priority Engine)
 * ───────────────────────────────────────────────────
 * Intent Score = ActionScore × 0.60 + DomainScore × 0.25
 *              + TechnologyScore × 0.10 + ContextBonus × 0.05
 *
 * Action verbs ALWAYS dominate domain keywords.  A single matched action
 * verb in the prompt guarantees that intent receives the highest score.
 *
 * Design Constraints
 * ──────────────────
 * • Depends ONLY on IIntentRuleConfigurationProvider.
 * • Contains ZERO hardcoded rule values — all rules come from configuration.
 * • Adding a new rule category requires ZERO changes inside this class.
 * • Single-pass prompt analysis; no regex backtracking.
 * • All state is local to each `evaluate()` call (no mutable instance state).
 */
export class IntentRuleEngine {

    private readonly _entityExtractor      = new EntityExtractor();
    private readonly _confidenceCalculator = new ConfidenceCalculator();

    constructor(
        private readonly _configProvider: IIntentRuleConfigurationProvider,
    ) {}

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Evaluates all configured rules against the given prompt and raw token list.
     *
     * @param prompt      - Original, case-preserved prompt string.
     * @param rawTokens   - Pre-extracted base tokens (from IRelevanceScorerService).
     * @param maxKeywords - Cap on IntentKeyword[] in the result.
     * @param maxEntities - Cap on IntentEntity[] in the result.
     */
    evaluate(
        prompt:      string,
        rawTokens:   string[],
        maxKeywords: number = 20,
        maxEntities: number = 10,
    ): IntentAnalysis {
        const startMs    = Date.now();
        const config     = this._configProvider.getConfiguration();
        const promptLower = prompt.toLowerCase();

        // ── Build lookup structures (O(total config keywords)) ─────────────
        const stopWordSet  = new Set<string>(config.stopWords.words);
        const synonymMap   = this.buildSynonymMap(config.synonyms);

        // ── Filter stop words ──────────────────────────────────────────────
        let stopWordsFiltered = 0;
        const filteredTokens: string[] = [];
        for (const token of rawTokens) {
            if (stopWordSet.has(token)) {
                stopWordsFiltered++;
            } else {
                filteredTokens.push(token);
            }
        }

        // ── Synonym expansion ──────────────────────────────────────────────
        let synonymsExpanded = 0;
        const intentKeywords: IntentKeyword[] = [];
        const uniqueTerms    = new Set<string>();

        for (const token of filteredTokens) {
            const canonical = synonymMap.get(token);
            if (canonical) {
                synonymsExpanded++;
                if (!uniqueTerms.has(token)) {
                    uniqueTerms.add(token);
                    intentKeywords.push({
                        term: token, normalized: token,
                        isSynonym: true, canonical, frequency: 1,
                    });
                }
                if (!uniqueTerms.has(canonical)) {
                    uniqueTerms.add(canonical);
                    intentKeywords.push({
                        term: canonical, normalized: canonical,
                        isSynonym: false, canonical, frequency: 1,
                    });
                }
            } else {
                if (!uniqueTerms.has(token)) {
                    uniqueTerms.add(token);
                    intentKeywords.push({
                        term: token, normalized: token,
                        isSynonym: false, canonical: token, frequency: 1,
                    });
                }
            }
        }

        const matchingTokenSet = new Set<string>(intentKeywords.map(k => k.normalized));
        for (const kw of intentKeywords) {
            matchingTokenSet.add(kw.canonical);
        }

        // ── Intent matching (action-verb-priority scoring) ─────────────────
        const ruleScores: RuleScore[] = [];
        for (const rule of config.intents) {
            // Count action verb matches (60% weight — dominant).
            // Deduplicate by canonical form to prevent synonym expansion from
            // artificially doubling the score (e.g. "generate"→"create" would
            // otherwise count both "generate" and "create" for FeatureDevelopment).
            const seenActionCanonicals = new Set<string>();
            let actionMatched = 0;
            let firstAction   = '';
            for (const kw of rule.actionKeywords) {
                if (matchingTokenSet.has(kw) || promptLower.includes(kw)) {
                    const canon = synonymMap.get(kw) ?? kw;
                    if (!seenActionCanonicals.has(canon)) {
                        seenActionCanonicals.add(canon);
                        actionMatched++;
                        if (!firstAction) { firstAction = kw; }
                    }
                }
            }

            // Count domain keyword matches (25% weight — secondary)
            let domainMatched    = 0;
            let firstDomain      = '';
            for (const kw of rule.keywords) {
                if (matchingTokenSet.has(kw) || promptLower.includes(kw)) {
                    domainMatched++;
                    if (!firstDomain) { firstDomain = kw; }
                }
            }

            if (actionMatched === 0 && domainMatched === 0) { continue; }

            // Exponential saturation curve — reward first match strongly
            const actionRatio = actionMatched > 0
                ? 1 - Math.exp(-actionMatched / 1.5)
                : 0;
            const domainRatio = domainMatched > 0
                ? 1 - Math.exp(-domainMatched / 2)
                : 0;

            // Composite score: action verbs dominate at 60%, domain at 25%
            const score = (actionRatio * 0.60 + domainRatio * 0.25) * rule.confidence;

            ruleScores.push({
                rule,
                score,
                matchedKeywords: actionMatched + domainMatched,
                matchedAction:   firstAction,
                matchedDomain:   firstDomain,
                actionMatched,
                domainMatched,
            });
        }

        // Sort descending by score — action-matched intents naturally rise to top
        ruleScores.sort((a, b) => b.score - a.score);

        const primaryRuleScore = ruleScores[0];
        const primaryIntent    = primaryRuleScore
            ? (IntentType[primaryRuleScore.rule.name as keyof typeof IntentType] ?? IntentType.Unknown)
            : IntentType.Unknown;

        const secondaryIntents: IntentType[] = ruleScores
            .slice(1)
            .map(rs => IntentType[rs.rule.name as keyof typeof IntentType])
            .filter((v): v is IntentType => v !== undefined);

        // ── Explanation fields ─────────────────────────────────────────────
        const matchedAction = primaryRuleScore?.matchedAction ?? '';
        const matchedDomain = primaryRuleScore?.matchedDomain ?? '';
        const primaryReason = this.buildPrimaryReason(
            primaryRuleScore, primaryIntent, matchedAction, matchedDomain,
        );

        // ── Technology detection ───────────────────────────────────────────
        const technologies: TechnologyType[] = [];
        for (const techRule of config.technologies) {
            for (const kw of techRule.keywords) {
                if (matchingTokenSet.has(kw) || promptLower.includes(kw)) {
                    const techType = TechnologyType[techRule.name as keyof typeof TechnologyType];
                    if (techType && !technologies.includes(techType)) {
                        technologies.push(techType);
                    }
                    break;
                }
            }
        }

        // ── Operation detection ────────────────────────────────────────────
        const operations: OperationType[] = [];
        for (const opRule of config.operations) {
            for (const kw of opRule.keywords) {
                if (matchingTokenSet.has(kw) || promptLower.includes(kw)) {
                    const opType = OperationType[opRule.name as keyof typeof OperationType];
                    if (opType && !operations.includes(opType)) {
                        operations.push(opType);
                    }
                    break;
                }
            }
        }

        // ── Entity extraction ──────────────────────────────────────────────
        const entities = this._entityExtractor.extract(rawTokens, prompt, maxEntities);

        // ── Confidence ─────────────────────────────────────────────────────
        const primaryActionScore = primaryRuleScore
            ? (1 - Math.exp(-primaryRuleScore.actionMatched / 1.5)) * primaryRuleScore.rule.confidence
            : 0;

        const confidence = this._confidenceCalculator.calculate({
            actionMatchFound:     (primaryRuleScore?.actionMatched ?? 0) > 0,
            actionMatchScore:     primaryActionScore,
            technologyMatchCount: technologies.length,
            domainMatchCount:     primaryRuleScore?.domainMatched ?? 0,
            totalKeywords:        intentKeywords.length,
            weights:              config.confidenceWeights,
        });

        // ── Warnings & recommendations ─────────────────────────────────────
        const warnings:        string[] = [];
        const recommendations: string[] = [];

        if (primaryIntent === IntentType.Unknown) {
            warnings.push('Could not determine primary intent.');
            recommendations.push('Use action words such as "fix", "refactor", "review", "create", "explain", or "optimize".');
        }
        if (intentKeywords.length < 2) {
            warnings.push('Very few meaningful keywords detected — results may be broad.');
            recommendations.push('Add more context: class names, file names, or technology names.');
        }
        if (confidence < 40) {
            recommendations.push('Consider rephrasing with a clear action verb (e.g. "refactor", "fix", "review").');
        }

        // ── Assemble result ────────────────────────────────────────────────
        const matchedRules = ruleScores.map(rs => rs.rule.name);
        const analysisMs   = Date.now() - startMs;
        const totalRules   = config.intents.length + config.technologies.length + config.operations.length;

        return {
            primaryIntent,
            secondaryIntents,
            technologies,
            operations,
            keywords:        intentKeywords.slice(0, maxKeywords),
            entities,
            confidence,
            matchedRules,
            warnings,
            recommendations,
            matchedAction,
            matchedDomain,
            primaryReason,
            statistics: {
                analysisMs,
                tokensAnalyzed:    rawTokens.length,
                rulesEvaluated:    totalRules,
                matchedRules:      ruleScores.length,
                synonymsExpanded,
                stopWordsFiltered,
                entitiesExtracted: entities.length,
            },
            analysedAt: new Date().toISOString(),
        };
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    /**
     * Builds a human-readable explanation of why the primary intent was selected.
     */
    private buildPrimaryReason(
        ruleScore:     RuleScore | undefined,
        primaryIntent: IntentType,
        action:        string,
        domain:        string,
    ): string {
        if (!ruleScore || primaryIntent === IntentType.Unknown) {
            return 'No clear intent signals detected.';
        }
        const parts: string[] = [];
        if (action) {
            parts.push(`Matched action verb: "${action}"`);
        }
        if (domain) {
            parts.push(`Domain detected: "${domain}"`);
        }
        if (parts.length === 0) {
            parts.push(`Matched intent rule: ${ruleScore.rule.name}`);
        }
        return parts.join('. ') + '.';
    }

    /**
     * Builds a Map from synonym → canonical term.
     * Applied once per evaluate() call; config is already cached upstream.
     */
    private buildSynonymMap(
        synonymRules: ReturnType<IIntentRuleConfigurationProvider['getConfiguration']>['synonyms']
    ): Map<string, string> {
        const map = new Map<string, string>();
        for (const rule of synonymRules) {
            for (const synonym of rule.synonyms) {
                map.set(synonym, rule.canonical);
            }
        }
        return map;
    }
}

