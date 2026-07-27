import { ISensitiveDataScannerService }       from '../models/ISensitiveDataScannerService';
import { SensitiveMatch, SensitiveSeverity, RiskLevel } from '../models/SensitiveMatch';

interface PatternDef {
    type:            string;
    severity:        SensitiveSeverity;
    riskLevel:       RiskLevel;
    confidenceScore: number;
    /** Brief explanation of what the pattern matches. */
    reason:          string;
    pattern:         RegExp;
    description:     string;
    recommendation:  string;
    getMasked:       (match: string) => string;
}

const PATTERNS: PatternDef[] = [
    {
        type:            'AWS_ACCESS_KEY',
        severity:        'critical',
        riskLevel:       'critical',
        confidenceScore: 98,
        reason:          'Matches AWS Access Key ID format (AKIA prefix + 16 alphanumeric chars)',
        pattern:         /AKIA[0-9A-Z]{16}/g,
        description:     'AWS Access Key ID detected',
        recommendation:  'Remove the key and rotate it immediately in the AWS IAM console.',
        getMasked:       (m) => `AKIA${'*'.repeat(16)}`,
    },
    {
        type:            'GITHUB_PAT',
        severity:        'critical',
        riskLevel:       'critical',
        confidenceScore: 97,
        reason:          'Matches GitHub Personal Access Token format (ghp_/gho_/ghu_/ghs_/ghr_ prefix)',
        pattern:         /gh[pousr]_[A-Za-z0-9_]{36,}/g,
        description:     'GitHub Personal Access Token detected',
        recommendation:  'Revoke the token in GitHub Settings > Developer settings > Personal access tokens.',
        getMasked:       (m) => `${m.slice(0, 4)}${'*'.repeat(m.length - 4)}`,
    },
    {
        type:            'OPENAI_API_KEY',
        severity:        'critical',
        riskLevel:       'critical',
        confidenceScore: 85,
        reason:          'Matches OpenAI API key format (sk- prefix + 48 chars)',
        pattern:         /sk-[A-Za-z0-9]{48}/g,
        description:     'OpenAI API key detected',
        recommendation:  'Revoke the key in the OpenAI dashboard and generate a new one.',
        getMasked:       (m) => `sk-${'*'.repeat(m.length - 3)}`,
    },
    {
        type:            'AZURE_STORAGE_KEY',
        severity:        'critical',
        riskLevel:       'critical',
        confidenceScore: 96,
        reason:          'Matches Azure Storage Account key format (88-char Base64 string ending with ==)',
        pattern:         /[A-Za-z0-9+/]{86}==/g,
        description:     'Azure Storage Account key detected',
        recommendation:  'Regenerate the storage key in the Azure portal and update all references.',
        getMasked:       (_) => `${'*'.repeat(86)}==`,
    },
    {
        type:            'JWT_TOKEN',
        severity:        'high',
        riskLevel:       'high',
        confidenceScore: 90,
        reason:          'Matches JSON Web Token format (three Base64url segments separated by dots)',
        pattern:         /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
        description:     'JSON Web Token (JWT) detected',
        recommendation:  'Do not include live JWTs in prompts. Invalidate the session if necessary.',
        getMasked:       (m) => { const p = m.split('.'); return `${p[0]}.${'*'.repeat(p[1]?.length ?? 20)}.${'*'.repeat(p[2]?.length ?? 40)}`; },
    },
    {
        type:            'PRIVATE_KEY',
        severity:        'critical',
        riskLevel:       'critical',
        confidenceScore: 99,
        reason:          'Matches PEM-encoded private key header/footer',
        pattern:         /-----BEGIN (?:RSA |EC |DSA )?PRIVATE KEY-----/g,
        description:     'PEM private key detected',
        recommendation:  'Never include private key material in any prompt. Rotate the key immediately.',
        getMasked:       (_) => '-----BEGIN PRIVATE KEY-----[REDACTED]',
    },
    {
        type:            'CONNECTION_STRING',
        severity:        'high',
        riskLevel:       'high',
        confidenceScore: 80,
        reason:          'Matches SQL or Azure database connection string pattern',
        pattern:         /(?:Server|Data Source|Initial Catalog|AccountName|AccountKey)=[^;]{3,}/gi,
        description:     'Database connection string detected',
        recommendation:  'Replace credentials with environment variable references such as process.env.DB_CONNECTION.',
        getMasked:       (m) => { const eq = m.indexOf('='); return `${m.slice(0, eq + 1)}[REDACTED]`; },
    },
    {
        type:            'AZURE_OPENAI_KEY',
        severity:        'high',
        riskLevel:       'high',
        confidenceScore: 75,
        reason:          'Matches Azure cognitive/OpenAI subscription key format (32-char hex)',
        pattern:         /[0-9a-f]{32}(?:[0-9a-f]{0,8})/g,
        description:     'Possible Azure Cognitive Services / OpenAI key detected',
        recommendation:  'Rotate the key in the Azure portal and avoid hardcoding it.',
        getMasked:       (m) => `${'*'.repeat(16)}${m.slice(16)}`,
    },
    {
        type:            'GENERIC_API_KEY',
        severity:        'medium',
        riskLevel:       'medium',
        confidenceScore: 70,
        reason:          'Matches a common api_key/apikey assignment pattern in code or config',
        pattern:         /(?:api[_-]?key|apikey)\s*[=:]\s*['"]?[A-Za-z0-9_\-]{16,}['"]?/gi,
        description:     'Generic API key assignment detected',
        recommendation:  'Move API keys to environment variables or a secrets manager.',
        getMasked:       (m) => { const idx = m.search(/['"]?[A-Za-z0-9_\-]{16,}/i); return idx === -1 ? m : `${m.slice(0, idx)}[REDACTED]`; },
    },
    {
        type:            'HARDCODED_PASSWORD',
        severity:        'high',
        riskLevel:       'high',
        confidenceScore: 65,
        reason:          'Matches a common password= assignment pattern with a non-trivial value',
        pattern:         /(?:password|passwd|pwd)\s*[=:]\s*['"]?[^\s'"]{6,}['"]?/gi,
        description:     'Hardcoded password detected',
        recommendation:  'Use environment variables or a secrets manager instead of hardcoded passwords.',
        getMasked:       (m) => { const idx = m.search(/[=:]\s*/); return idx === -1 ? m : `${m.slice(0, idx + 1)} [REDACTED]`; },
    },
    {
        type:            'BEARER_TOKEN',
        severity:        'high',
        riskLevel:       'high',
        confidenceScore: 80,
        reason:          'Matches HTTP Authorization: Bearer header pattern',
        pattern:         /Bearer\s+[A-Za-z0-9\-._~+/]{20,}/g,
        description:     'Bearer token detected in Authorization header',
        recommendation:  'Invalidate the token and avoid including live credentials in prompts.',
        getMasked:       (m) => `Bearer ${'*'.repeat(m.length - 7)}`,
    },
];

export class SensitiveDataScannerService implements ISensitiveDataScannerService {
    scan(text: string): SensitiveMatch[] {
        const matches: SensitiveMatch[] = [];
        for (const def of PATTERNS) {
            def.pattern.lastIndex = 0;
            let m: RegExpExecArray | null;
            while ((m = def.pattern.exec(text)) !== null) {
                const matchedValue = m[0];
                matches.push({
                    type:            def.type,
                    severity:        def.severity,
                    riskLevel:       def.riskLevel,
                    confidenceScore: def.confidenceScore,
                    reason:          def.reason,
                    matchedValue,
                    maskedValue:     def.getMasked(matchedValue),
                    startPosition:   m.index,
                    endPosition:     m.index + matchedValue.length,
                    description:     def.description,
                    recommendation:  def.recommendation,
                });
            }
        }
        return matches.sort((a, b) => a.startPosition - b.startPosition);
    }

    mask(text: string, matches: SensitiveMatch[]): string {
        // Apply substitutions in reverse order to preserve index correctness
        const sorted = [...matches].sort((a, b) => b.startPosition - a.startPosition);
        let result = text;
        for (const m of sorted) {
            result = result.slice(0, m.startPosition) + m.maskedValue + result.slice(m.endPosition);
        }
        return result;
    }
}
