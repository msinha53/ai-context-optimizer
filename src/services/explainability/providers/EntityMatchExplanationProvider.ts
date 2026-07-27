import { IExplanationProvider, ExplanationProviderContext } from '../../../interfaces/explainability/IExplanationProvider';
import { ExplanationCategory, CATEGORY_WEIGHT }            from '../../../models/explainability/ExplanationCategory';
import { ExplanationReason }                               from '../../../models/explainability/ExplanationReason';
import { ExplanationReasonType }                           from '../../../models/explainability/ExplanationReasonType';
import { ScoringResult }                                   from '../../../models/relevance/ScoringResult';

/**
 * Emits ExactEntityMatch / FuzzyEntityMatch reasons when a named entity
 * extracted from the prompt matches the candidate file's path or symbol.
 *
 * When an entity is NotFound, emits a FuzzyEntityMatch reason on closest-match
 * files to make it explicit that the file appeared via fallback ranking,
 * not because it was the intended target.
 *
 * RC3.4.2.3 / RC3.4.2.4 — Entity-Aware Relevance Ranking.
 */
export class EntityMatchExplanationProvider implements IExplanationProvider {

    readonly providerId = 'EntityMatchExplanationProvider';
    readonly category   = ExplanationCategory.EntityMatch;

    explain(candidate: ScoringResult, context: ExplanationProviderContext): ExplanationReason[] {
        const ia = context.intentAnalysis;
        if (!ia || ia.entities.length === 0) { return []; }

        const file      = candidate.candidate.file;
        const relPath   = file.relativePath.toLowerCase().replace(/\\/g, '/');
        const stemLower = relPath.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
        const reasons: ExplanationReason[] = [];

        // ── Use pre-computed EntityAnalysisResult when available (fast path) ─
        const ea = context.entityAnalysis;
        if (ea) {
            for (const m of ea.entities) {
                if (!m.relativePath) {
                    // NotFound — annotate any injected fallback files
                    const entityLower = m.entityValue.toLowerCase();
                    if (stemLower.includes(entityLower) || entityLower.includes(stemLower) ||
                        (m.closestMatch && stemLower.includes(m.closestMatch.toLowerCase()))) {
                        reasons.push({
                            category:   ExplanationCategory.EntityMatch,
                            reasonType: ExplanationReasonType.FuzzyEntityMatch,
                            reason:     `Closest match for missing entity "${m.entityValue}"`,
                            confidence: 45,
                            evidence:   `"${m.entityValue}" was not found. This file is the closest semantic match (fallback ranking).`,
                            weight:     CATEGORY_WEIGHT[ExplanationCategory.EntityMatch] - 10,
                        });
                    }
                    continue;
                }

                if (m.relativePath === file.relativePath) {
                    if (m.matchStatus === 'Exact') {
                        reasons.push({
                            category:   ExplanationCategory.EntityMatch,
                            reasonType: ExplanationReasonType.ExactEntityMatch,
                            reason:     `Exact entity match for "${m.entityValue}"`,
                            confidence: 98,
                            evidence:   `Entity "${m.entityValue}" (${m.entityType}) maps exactly to "${file.relativePath}"` +
                                        (m.symbolName ? ` — symbol \`${m.symbolName}\`` : ''),
                            weight:     CATEGORY_WEIGHT[ExplanationCategory.EntityMatch] + 5,
                        });
                    } else if (m.matchStatus === 'Fuzzy') {
                        reasons.push({
                            category:   ExplanationCategory.EntityMatch,
                            reasonType: ExplanationReasonType.FuzzyEntityMatch,
                            reason:     `Fuzzy entity match for "${m.entityValue}" (${m.similarity}% similarity)`,
                            confidence: m.similarity,
                            evidence:   `"${m.entityValue}" was not found exactly. Best match: "${m.closestMatch ?? file.fileName}" at ${m.similarity}% similarity.`,
                            weight:     CATEGORY_WEIGHT[ExplanationCategory.EntityMatch],
                        });
                    }
                }
            }
            return reasons;
        }

        // ── Fallback: simple string matching when no pre-computed analysis ────
        for (const entity of ia.entities) {
            const entityLower = entity.value.toLowerCase();

            if (stemLower === entityLower || relPath === entityLower) {
                reasons.push({
                    category:   ExplanationCategory.EntityMatch,
                    reasonType: ExplanationReasonType.ExactEntityMatch,
                    reason:     `File is an exact match for entity "${entity.value}"`,
                    confidence: 98,
                    evidence:   `Entity "${entity.value}" (${entity.type}) maps exactly to "${file.relativePath}"`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.EntityMatch] + 5,
                });
                continue;
            }

            if (stemLower.includes(entityLower) || entityLower.includes(stemLower)) {
                reasons.push({
                    category:   ExplanationCategory.EntityMatch,
                    reasonType: ExplanationReasonType.FuzzyEntityMatch,
                    reason:     `File partially matches entity "${entity.value}"`,
                    confidence: 75,
                    evidence:   `Entity "${entity.value}" (${entity.type}) partially matches file name "${file.fileName}"`,
                    weight:     CATEGORY_WEIGHT[ExplanationCategory.EntityMatch],
                });
            }
        }

        return reasons;
    }
}
