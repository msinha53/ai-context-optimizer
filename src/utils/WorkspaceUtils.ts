import * as path from 'path';
import { SCANNER_EXCLUDE_GLOB as _SCANNER_EXCLUDE_GLOB } from './WorkspaceExclusions';

/**
 * Glob pattern for directories excluded from all workspace scans.
 * Derived from the canonical exclusion set in WorkspaceExclusions.ts.
 */
export const EXCLUDE_GLOB = _SCANNER_EXCLUDE_GLOB;

/** Maximum files to enumerate in one scan pass; prevents freezing on huge monorepos. */
export const MAX_SCAN_FILES = 5_000;

/** Maximum bytes read per file; larger files contribute only metadata. */
export const MAX_READ_BYTES = 256 * 1_024; // 256 KB

/** Number of files processed concurrently within each I/O batch. */
export const BATCH_SIZE = 25;

/**
 * File extensions whose bytes must never be decoded as UTF-8 text.
 * Using leading-dot keys so callers can use `path.extname()` directly.
 */
export const BINARY_EXTENSIONS = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.ico', '.svg', '.webp', '.tiff',
    '.exe', '.dll', '.so',  '.dylib', '.o',  '.a',   '.lib', '.pdb',
    '.zip', '.tar', '.gz',  '.bz2',   '.rar', '.7z',  '.xz',
    '.pdf', '.doc', '.docx', '.xls',  '.xlsx', '.ppt', '.pptx',
    '.ttf', '.otf', '.woff', '.woff2', '.eot',
    '.mp3', '.mp4', '.wav', '.ogg', '.avi', '.mov', '.webm',
    '.db',  '.sqlite', '.lock', '.map', '.wasm', '.bin',
]);

/**
 * Maps file extensions to canonical language identifiers.
 * Used by both WorkspaceAnalyzerService and ContextBuilderService.
 */
export const LANGUAGE_MAP: Readonly<Record<string, string>> = {
    // TypeScript
    '.ts':  'typescript', '.tsx': 'typescript', '.mts': 'typescript', '.cts': 'typescript',
    // JavaScript
    '.js':  'javascript', '.jsx': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript',
    // Python
    '.py':  'python',     '.pyi': 'python',
    // C# / .NET
    '.cs':  'csharp',     '.csx': 'csharp',
    // Java / JVM
    '.java': 'java',      '.kt':  'kotlin',  '.kts':   'kotlin',
    '.scala':'scala',     '.groovy': 'groovy',
    // Go / Rust
    '.go':  'go',         '.rs':  'rust',
    // C / C++
    '.c':   'c',  '.h':  'c',    '.cpp': 'cpp', '.cxx': 'cpp',
    '.cc':  'cpp', '.hpp': 'cpp', '.hxx': 'cpp',
    // Web
    '.html':'html', '.htm': 'html',
    '.css': 'css',  '.scss':'css',  '.sass':'css', '.less':'css',
    // Data / Config
    '.json':'json',  '.jsonc':'json',
    '.yaml':'yaml',  '.yml': 'yaml',
    '.toml':'toml',  '.xml': 'xml',  '.ini':'ini',
    // Documentation
    '.md':  'markdown', '.mdx':'markdown', '.rst':'rst', '.txt':'text',
    // Shell / Scripting
    '.sh':  'shell', '.bash':'shell', '.zsh':'shell', '.fish':'shell',
    '.ps1': 'powershell', '.bat':'batch', '.cmd':'batch',
    // Other languages
    '.rb':  'ruby',   '.php':'php',   '.swift':'swift',  '.dart':'dart',
    '.r':   'r',      '.lua':'lua',   '.sql': 'sql',
    '.ex':  'elixir', '.exs':'elixir',
    '.hs':  'haskell', '.fs':'fsharp', '.fsx':'fsharp',
    '.clj': 'clojure', '.cljs':'clojurescript',
    '.proto':'protobuf', '.graphql':'graphql',
};

/** Returns the canonical language identifier for a file path. */
export function getLanguage(filePath: string): string {
    return LANGUAGE_MAP[path.extname(filePath).toLowerCase()] ?? 'plaintext';
}

/** Normalises Windows back-slashes to forward-slashes. */
export function normalizePath(p: string): string {
    return p.replace(/\\/g, '/');
}

/** Returns a workspace-relative path with forward-slashes. */
export function getRelativePath(absolutePath: string, workspaceRoot: string): string {
    return path.relative(workspaceRoot, absolutePath).replace(/\\/g, '/');
}
