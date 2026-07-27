import * as path from 'path';
import { FileContent } from '../models/FileContent';
import { DependencyMap } from '../models/IDependencyAnalyzerService';
import { IRelevanceScorerService } from '../models/IRelevanceScorerService';
import { ScoredFile } from '../models/ScoredFile';

// ── Stop words ────────────────────────────────────────────────────────────────

const STOP_WORDS = new Set([
    'a','an','the','and','or','but','in','on','at','to','for','of','with',
    'by','from','is','are','was','were','be','been','being','have','has',
    'had','do','does','did','will','would','could','should','may','might',
    'can','this','that','these','those','i','you','we','they','it','its',
    'my','your','our','their','how','why','what','when','where',
]);

// ── Special-file patterns ─────────────────────────────────────────────────────

const ENTRY_POINT_RE = /^(program|main|app|index|startup|bootstrap)\.[a-z]+$/;
const CONFIG_RE      = /^(appsettings|settings|config|configuration|\.env)/;
const BUILD_FILE_RE  = /^(package\.json|tsconfig\.json|\.csproj|\.sln|pom\.xml|build\.gradle)$/;

// ── Scorer ────────────────────────────────────────────────────────────────────

export class RelevanceScorerService implements IRelevanceScorerService {

    // ── Public API ────────────────────────────────────────────────────────────

    extractKeywords(prompt: string): string[] {
        // Split camelCase / PascalCase before tokenising
        const expanded = prompt
            .replace(/([a-z])([A-Z])/g,    '$1 $2')   // camelCase  → camel Case
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2'); // XMLParser → XML Parser

        const tokens = expanded.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

        const seen     = new Set<string>();
        const keywords: string[] = [];
        for (const t of tokens) {
            if (t.length >= 3 && !STOP_WORDS.has(t) && !seen.has(t)) {
                seen.add(t);
                keywords.push(t);
            }
        }
        return keywords;
    }

    score(prompt: string, files: FileContent[], graph: DependencyMap): ScoredFile[] {
        const keywords = this.extractKeywords(prompt);

        // Pre-compute dependent counts for the centrality bonus
        const dependentCounts = new Map<string, number>();
        for (const [abs, deps] of graph.dependents) {
            dependentCounts.set(abs, deps.size);
        }

        return files.map(f => this.scoreFile(f, keywords, graph, dependentCounts));
    }

    // ── Scoring logic ─────────────────────────────────────────────────────────

    private scoreFile(
        file: FileContent,
        keywords: string[],
        graph: DependencyMap,
        dependentCounts: Map<string, number>,
    ): ScoredFile {
        const reasons: string[] = [];
        let score = 0;

        const basename = path.basename(file.relativePath).toLowerCase();
        const stem     = path.basename(file.relativePath, path.extname(file.relativePath)).toLowerCase();
        const relParts = file.relativePath.toLowerCase().replace(/\\/g, '/').split('/');
        const dirParts = relParts.slice(0, -1);
        const content  = file.content.toLowerCase();

        if (keywords.length > 0) {
            // ── 1. Filename keyword match (0–40 pts) ─────────────────────────
            const stemHits = keywords.filter(kw => stem.includes(kw));
            if (stemHits.length > 0) {
                const pts = Math.min(40, Math.round((stemHits.length / keywords.length) * 40 + 8));
                score += pts;
                reasons.push(`Filename matches: ${stemHits.join(', ')} (+${pts})`);
            }

            // ── 2. Directory path match (0–20 pts) ───────────────────────────
            const pathHits = keywords.filter(
                kw => dirParts.some(p => p.includes(kw)) && !stem.includes(kw),
            );
            if (pathHits.length > 0) {
                const pts = Math.min(20, Math.round((pathHits.length / keywords.length) * 20));
                score += pts;
                reasons.push(`Path matches: ${pathHits.join(', ')} (+${pts})`);
            }

            // ── 3. Content keyword frequency (0–25 pts) ──────────────────────
            let rawContentScore = 0;
            const contentDetails: string[] = [];
            for (const kw of keywords) {
                const count = this.countOccurrences(content, kw);
                if (count > 0) {
                    rawContentScore += Math.min(5, 1 + Math.log2(count));
                    contentDetails.push(`"${kw}" ×${count}`);
                }
            }
            if (rawContentScore > 0) {
                const pts = Math.min(25, Math.round(rawContentScore * (25 / (keywords.length * 5))));
                score += pts;
                reasons.push(`Content: ${contentDetails.slice(0, 4).join(', ')} (+${pts})`);
            }
        }

        // ── 4. Entry-point / config bonus (0–10 pts) ─────────────────────────
        if (ENTRY_POINT_RE.test(basename)) {
            score += 8; reasons.push('Entry-point file (+8)');
        } else if (CONFIG_RE.test(basename)) {
            score += 6; reasons.push('Config file (+6)');
        } else if (BUILD_FILE_RE.test(basename)) {
            score += 4; reasons.push('Build file (+4)');
        }

        // ── 5. Dependency centrality bonus (0–10 pts) ────────────────────────
        const dc = dependentCounts.get(file.absolutePath) ?? 0;
        if (dc > 0) {
            const pts = Math.min(10, Math.round(Math.log2(dc + 1) * 4));
            score += pts;
            reasons.push(`Referenced by ${dc} file(s) (+${pts})`);
        }

        return {
            relativePath:   file.relativePath,
            absolutePath:   file.absolutePath,
            language:       file.language,
            sizeInBytes:    file.sizeInBytes,
            tokenCount:     0, // populated by ContextBuilderService
            relevanceScore: Math.min(100, score),
            scoreReasons:   reasons.length > 0 ? reasons : ['No direct keyword matches'],
            includedVia:    'direct',
        };
    }

    // ── Utilities ─────────────────────────────────────────────────────────────

    private countOccurrences(text: string, keyword: string): number {
        let count = 0;
        let pos   = 0;
        while ((pos = text.indexOf(keyword, pos)) !== -1) {
            count++;
            pos += keyword.length;
        }
        return count;
    }
}
