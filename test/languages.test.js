import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import file from '../utils/languages.json' with { type: 'json' };
import { sourceFiles } from './helpers/sources.js';

const placeholders = (value) => new Set(JSON.stringify(value).match(/\{[^{}"\\]+\}/g) ?? []);

test('en and fr have the same shape and placeholders', () => {
    for (const [key, entry] of Object.entries(file)) {
        assert.ok(entry.en !== undefined && entry.fr !== undefined, key);
        assert.equal(typeof entry.en, typeof entry.fr, key);
        if (typeof entry.en === 'object') {
            assert.deepEqual(Object.keys(entry.en).sort(), Object.keys(entry.fr).sort(), key);
            for (const sub of Object.keys(entry.en)) assert.deepEqual(placeholders(entry.en[sub]), placeholders(entry.fr[sub]), `${key}.${sub}`);
        } else {
            assert.deepEqual(placeholders(entry.en), placeholders(entry.fr), key);
        }
    }
});

test('every langs() call uses an existing key', () => {
    let calls = 0;
    for (const { rel, text } of sourceFiles()) {
        for (const match of text.matchAll(/\.langs\(/g)) {
            calls++;
            const after = text.slice(match.index + match[0].length);
            const literal = after.match(/^\s*(["'])([^"']+)\1\s*,/);
            assert.ok(literal, `${rel}: langs() without a string literal key`);
            const key = literal[2];
            assert.ok(file[key], `${rel}: unknown key ${key}`);

            let depth = 1, i = 0;
            while (depth > 0 && i < after.length) {
                if (after[i] === '(') depth++;
                else if (after[i] === ')') depth--;
                i++;
            }
            const sub = after.slice(i).match(/^\??\.(\w+)/)?.[1];
            if (typeof file[key].en === 'object') {
                if (sub) {
                    assert.ok(sub in file[key].en && sub in file[key].fr, `${rel}: unknown key ${key}.${sub}`);
                }
            } else if (sub) {
                assert.equal(typeof String.prototype[sub], 'function', `${rel}: ${key} is a string, .${sub} is not a String method`);
            }
        }
    }
    assert.ok(calls > 100);
});

test('keys added by the migration', () => {
    for (const key of ['welcomeSetup', 'welcomeUnavailable']) assert.equal(typeof file[key].en, 'string', key);
    const expected = {
        blockLinks: ['automodDiscord', 'automodAll', 'needManageGuild', 'automodFailed', 'removeRuleByHand', 'exemptInfo'],
        modules: ['mentionNotAllowed'],
        ytNotifier: ['missingPermissions'],
        guessLogo: ['answer', 'wrong', 'tooLate', 'noLogo']
    };
    for (const [key, subs] of Object.entries(expected)) {
        for (const sub of subs) for (const lang of ['en', 'fr']) assert.equal(typeof file[key][lang][sub], 'string', `${key}.${lang}.${sub}`);
    }
    for (const lang of ['en', 'fr']) {
        assert.ok(file.blockLinks[lang].automodDiscord.length <= 150);
        assert.ok(file.blockLinks[lang].automodAll.length <= 150);
    }
    assert.ok(readFileSync(new URL('../utils/languages.json', import.meta.url), 'utf8').length > 0);
});
