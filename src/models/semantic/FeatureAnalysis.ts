import { IntentAnalysis } from '../intent/IntentAnalysis';

/**
 * Structured feature-understanding output produced before semantic discovery.
 */
export interface FeatureAnalysis {
    /** High-level implementation area (e.g. Upload, Authentication, Database). */
    readonly detectedFeature: string;
    /** Primary business/domain entity in the prompt (e.g. UNT, LAS). */
    readonly detectedBusinessEntity: string;
    /** Canonical vocabulary terms matched through rules expansion. */
    readonly businessVocabularyMatches: string[];
    /** Technologies carried from intent analysis and rule hints. */
    readonly detectedTechnologies: string[];
    /** Operations detected in the prompt (e.g. improve, optimize, refactor). */
    readonly detectedOperations: string[];
    /** Candidate feature labels matched by confidence order. */
    readonly candidateFeatures: string[];
    /** Optional intent snapshot used to derive this analysis. */
    readonly intentAnalysis: IntentAnalysis | null;
    /** Time spent in feature analysis. */
    readonly analysisMs: number;
    /** ISO timestamp for diagnostics/dashboard. */
    readonly analysedAt: string;
}
