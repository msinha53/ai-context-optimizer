import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { BusinessVocabularyProvider } from '../../../../services/semantic/BusinessVocabularyProvider';
import { MockLogger } from '../../../mocks/MockLogger';

suite('BusinessVocabularyProvider', () => {
    test('loads business rules and expands UNT term without hardcoded service logic', () => {
        const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aco-business-rules-'));
        const resourcesPath = path.join(tmpRoot, 'resources');
        fs.mkdirSync(resourcesPath, { recursive: true });

        const config = {
            vocabulary: [
                {
                    canonical: 'unt',
                    synonyms: ['untfile'],
                    expansions: ['upload', 'import', 'parser', 'file'],
                },
            ],
        };
        fs.writeFileSync(path.join(resourcesPath, 'business-rules.json'), JSON.stringify(config), 'utf8');

        const provider = new BusinessVocabularyProvider(resourcesPath, new MockLogger());
        const expanded = provider.expandKeywords(['unt']);

        assert.ok(expanded.expanded.includes('upload'));
        assert.ok(expanded.expanded.includes('parser'));
        assert.ok(expanded.matchedBusinessTerms.includes('unt'));
    });

    test('falls back safely when business-rules.json is missing', () => {
        const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aco-business-rules-missing-'));
        const provider = new BusinessVocabularyProvider(tmpRoot, new MockLogger());
        const expanded = provider.expandKeywords(['unt']);

        assert.deepStrictEqual(expanded.matchedBusinessTerms, []);
        assert.ok(expanded.expanded.includes('unt'));
    });
});
