import { IntentAnalysis }     from '../intent/IntentAnalysis';
import { Candidate }           from '../candidates/Candidate';
import { ScoringResult }       from '../relevance/ScoringResult';
import { ContextPackage }      from '../context/ContextPackage';
import { ExplanationResult }   from '../explainability/ExplanationResult';
import { SmartContextResult }  from '../smartcontext/SmartContextResult';
import { PipelineStage }       from './PipelineStage';

/**
 * All inputs required by IPipelineValidationService.validate().
 *
 * Contains the phase outputs from the orchestrator and per-phase
 * timing data.  Never contains the full AIResponse to avoid circular
 * references (pipelineValidation is not yet populated when this is constructed).
 *
 * phaseTimings keys are PipelineStage enum values.
 */
export interface PipelineValidationRequest {
    readonly prompt:           string;
    readonly pipelineVersion:  string;
    /** ISO 8601 timestamp when the orchestrator run started. */
    readonly ranAt:            string;
    /**
     * Per-phase wall-clock timing in milliseconds.
     * Keys are PipelineStage values.
     * Missing keys are treated as 0 (phase not yet timed or skipped).
     */
    readonly phaseTimings:     Readonly<Record<string, number>>;
    // ── Phase 0: Intent Analysis ─────────────────────────────────────────────
    readonly intentAnalysis:   IntentAnalysis | null;
    // ── Phase 1: Keyword Extraction ─────────────────────────────────────────
    readonly keywords:         string[];
    // ── Phase 2: Candidate Generation ───────────────────────────────────────
    readonly candidates:       Candidate[];
    // ── Phase 3: Relevance Ranking ───────────────────────────────────────────
    readonly rankedCandidates: ScoringResult[];
    // ── Phase 4: Context Assembly ────────────────────────────────────────────
    readonly contextPackage:   ContextPackage;
    // ── Phase 5: Explainability ──────────────────────────────────────────────
    readonly explanationResult: ExplanationResult | null;
    // ── Phase 6: Smart Context Generation ───────────────────────────────────
    readonly smartContext:      SmartContextResult | null;
}
