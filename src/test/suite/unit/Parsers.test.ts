import * as assert from 'assert';
import { TypeScriptParser } from '../../../services/indexing/parsers/TypeScriptParser';
import { CSharpParser }     from '../../../services/indexing/parsers/CSharpParser';
import { JsonParser }       from '../../../services/indexing/parsers/JsonParser';
import { MarkdownParser }   from '../../../services/indexing/parsers/MarkdownParser';
import { YamlParser }       from '../../../services/indexing/parsers/YamlParser';

// ── TypeScriptParser ──────────────────────────────────────────────────────────

suite('TypeScriptParser', () => {
    const parser = new TypeScriptParser();

    test('extracts class declarations', () => {
        const code = `export class AuthService { }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'class' && s.name === 'AuthService'),
            'Expected class "AuthService" in symbols');
    });

    test('extracts abstract class', () => {
        const code = `abstract class BaseService { }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'class' && s.name === 'BaseService'));
    });

    test('extracts interface declarations', () => {
        const code = `export interface ITokenCounter { count(text: string): number; }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'interface' && s.name === 'ITokenCounter'));
    });

    test('extracts enum declarations', () => {
        const code = `export enum TokenBudget { Budget8K = 8000, Budget16K = 16000 }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'enum' && s.name === 'TokenBudget'));
    });

    test('extracts const enum', () => {
        const code = `export const enum PipelineStage { IntentAnalysis = 'IntentAnalysis' }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'enum' && s.name === 'PipelineStage'));
    });

    test('extracts type alias', () => {
        const code = `type SymbolKind = 'class' | 'interface' | 'method';`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'type' && s.name === 'SymbolKind'));
    });

    test('extracts named function declarations', () => {
        const code = `export function buildIndex(files: string[]): void {}`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'function' && s.name === 'buildIndex'));
    });

    test('extracts arrow function constants', () => {
        const code = `const computeScore = (a: number) => a * 2;`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'arrowFunction' && s.name === 'computeScore'));
    });

    test('extracts SCREAMING_CASE constants', () => {
        const code = `const MAX_FILE_SIZE = 256 * 1024;`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'constant' && s.name === 'MAX_FILE_SIZE'));
    });

    test('extracts methods with public modifier (regression: Methods=0 fix)', () => {
        const code = [
            'class WorkspaceIndexerService {',
            '    public async buildIndex(): Promise<void> {}',
            '    private extractSymbols(content: string): string[] { return []; }',
            '    protected static buildKey(path: string): string { return path; }',
            '}',
        ].join('\n');
        const symbols = parser.parse(code);
        const methods = symbols.filter(s => s.kind === 'method');
        assert.ok(methods.some(s => s.name === 'buildIndex'),    'expected buildIndex method');
        assert.ok(methods.some(s => s.name === 'extractSymbols'), 'expected extractSymbols method');
        assert.ok(methods.some(s => s.name === 'buildKey'),       'expected buildKey method');
    });

    test('extracts methods with multiple modifiers', () => {
        const code = [
            'class Svc {',
            '    public static async computeResult(x: number): Promise<number> { return x; }',
            '    private readonly _value = 0;',
            '}',
        ].join('\n');
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'method' && s.name === 'computeResult'));
    });

    test('does not extract bare functions as methods', () => {
        const code = `function topLevel(): void {}`;
        const symbols = parser.parse(code);
        assert.ok(!symbols.some(s => s.kind === 'method' && s.name === 'topLevel'),
            'top-level function should NOT be a method');
        assert.ok(symbols.some(s => s.kind === 'function' && s.name === 'topLevel'));
    });

    test('extracts import paths', () => {
        const code = `import { ILogger } from '../../models/ILogger';`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'import' && s.name.includes('ILogger')));
    });

    test('deduplicates symbols with the same name and kind', () => {
        const code = [
            'class Foo { }',
            'class Foo { }',  // duplicate
        ].join('\n');
        const symbols = parser.parse(code);
        assert.strictEqual(symbols.filter(s => s.kind === 'class' && s.name === 'Foo').length, 1);
    });

    test('returns empty array for empty content', () => {
        assert.deepStrictEqual(parser.parse(''), []);
    });

    test('does not include TypeScript keywords as symbols', () => {
        const code = `const x = new class {}; if(true) {}`;
        const symbols = parser.parse(code);
        assert.ok(!symbols.some(s => s.name === 'if' || s.name === 'true' || s.name === 'class'));
    });

    test('token estimation: symbol count reflects real file complexity', () => {
        const code = [
            'export class ComplexService {',
            '    public async execute(): Promise<void> {}',
            '    private validate(x: string): boolean { return !!x; }',
            '    readonly name = "test";',
            '}',
            'export interface IComplexService { execute(): Promise<void>; }',
            'export type ServiceConfig = { timeout: number };',
        ].join('\n');
        const symbols = parser.parse(code);
        // Should find class, methods, interface, type
        assert.ok(symbols.length >= 4, `expected >=4 symbols, got ${symbols.length}`);
    });
});

// ── CSharpParser ──────────────────────────────────────────────────────────────

suite('CSharpParser', () => {
    const parser = new CSharpParser();

    test('extracts class declarations', () => {
        const code = `public class AuthController { }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'class' && s.name === 'AuthController'));
    });

    test('extracts interface declarations', () => {
        const code = `public interface IUserRepository { Task<User> GetByIdAsync(int id); }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'interface' && s.name === 'IUserRepository'));
    });

    test('extracts enum declarations', () => {
        const code = `public enum UserStatus { Active, Inactive, Banned }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'enum' && s.name === 'UserStatus'));
    });

    test('extracts struct and record', () => {
        const code = `public struct Point { } public record UserDto { }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'struct' && s.name === 'Point'));
        assert.ok(symbols.some(s => s.kind === 'record' && s.name === 'UserDto'));
    });

    test('extracts namespace', () => {
        const code = `namespace MyApp.Services { }`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'namespace' && s.name.includes('MyApp')));
    });

    test('extracts using directives', () => {
        const code = `using System.Collections.Generic;`;
        const symbols = parser.parse(code);
        assert.ok(symbols.some(s => s.kind === 'using'));
    });

    test('extracts method declarations with access modifiers', () => {
        const code = [
            'public class UserService {',
            '    public async Task<User> GetUserAsync(int id) { return null; }',
            '    private void ValidateEmail(string email) { }',
            '    protected override string ToString() { return ""; }',
            '}',
        ].join('\n');
        const symbols = parser.parse(code);
        const methods = symbols.filter(s => s.kind === 'method');
        assert.ok(methods.length >= 2, `expected >=2 methods, got ${methods.length}`);
    });

    test('returns empty array for empty content', () => {
        assert.deepStrictEqual(parser.parse(''), []);
    });

    test('does not include C# keywords as symbols', () => {
        const code = `if (null) { var x = true; }`;
        const symbols = parser.parse(code);
        assert.ok(!symbols.some(s => s.name === 'null' || s.name === 'true' || s.name === 'var'));
    });
});

// ── JsonParser ────────────────────────────────────────────────────────────────

suite('JsonParser', () => {
    const parser = new JsonParser();

    test('extracts top-level keys from an object', () => {
        const json = JSON.stringify({ name: 'test', version: '1.0.0', scripts: {} });
        const symbols = parser.parse(json);
        assert.ok(symbols.some(s => s.name === 'name'    && s.kind === 'topLevelKey'));
        assert.ok(symbols.some(s => s.name === 'version' && s.kind === 'topLevelKey'));
        assert.ok(symbols.some(s => s.name === 'scripts' && s.kind === 'topLevelKey'));
    });

    test('returns empty array for JSON arrays', () => {
        assert.deepStrictEqual(parser.parse('[1,2,3]'), []);
    });

    test('returns empty array for null', () => {
        assert.deepStrictEqual(parser.parse('null'), []);
    });

    test('returns empty array for malformed JSON', () => {
        assert.deepStrictEqual(parser.parse('{ invalid json }'), []);
    });

    test('returns empty array for empty content', () => {
        assert.deepStrictEqual(parser.parse(''), []);
    });

    test('extracts keys from nested objects (top-level only)', () => {
        const json = JSON.stringify({ compilerOptions: { strict: true, module: 'Node16' } });
        const symbols = parser.parse(json);
        assert.strictEqual(symbols.length, 1);
        assert.strictEqual(symbols[0].name, 'compilerOptions');
    });
});

// ── MarkdownParser ────────────────────────────────────────────────────────────

suite('MarkdownParser', () => {
    const parser = new MarkdownParser();

    test('extracts heading symbols', () => {
        const md = [
            '# Project Overview',
            '',
            '## Installation',
            '',
            '### Configuration',
        ].join('\n');
        const symbols = parser.parse(md);
        assert.ok(symbols.some(s => s.kind === 'heading' && s.name.includes('Project Overview')));
        assert.ok(symbols.some(s => s.kind === 'heading' && s.name.includes('Installation')));
        assert.ok(symbols.some(s => s.kind === 'heading' && s.name.includes('Configuration')));
    });

    test('returns empty array for content with no headings', () => {
        const md = 'Just some text\nNo headings here.';
        const symbols = parser.parse(md);
        assert.deepStrictEqual(symbols, []);
    });

    test('returns empty array for empty content', () => {
        assert.deepStrictEqual(parser.parse(''), []);
    });
});

// ── YamlParser ────────────────────────────────────────────────────────────────

suite('YamlParser', () => {
    const parser = new YamlParser();

    test('extracts top-level keys from YAML', () => {
        const yaml = [
            'name: my-app',
            'version: 1.0.0',
            'services:',
            '  web:',
            '    image: nginx',
        ].join('\n');
        const symbols = parser.parse(yaml);
        assert.ok(symbols.some(s => s.name === 'name'    || s.name.includes('name')));
        assert.ok(symbols.some(s => s.name === 'version' || s.name.includes('version')));
    });

    test('returns empty array for empty content', () => {
        assert.deepStrictEqual(parser.parse(''), []);
    });
});
