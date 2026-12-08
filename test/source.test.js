import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import config from '../config.example.js';
import logos from '../utils/logos.json' with { type: 'json' };
import { root, sourceFiles } from './helpers/sources.js';

const FORBIDDEN = ['require(', 'module.exports', '__dirname', '__filename', 'process.cwd()', 'ephemeral:', 'fetchReply', 'dynamic:', 'parentID', '_subcommand', 'fetchAllMembers'];
const FORBIDDEN_IMPORTS = ['better-sqlite3', 'chalk', 'dayjs', 'dotenv', 'fast-levenshtein', 'xml2js', 'moment', 'ms', 'node:https'];

test('no legacy code in the sources', () => {
    for (const { rel, text } of sourceFiles()) {
        const code = text.split('\n').filter((line) => !/^\s*\/\//.test(line)).join('\n');
        for (const word of FORBIDDEN) {
            if (rel === 'index.js' && word === 'module.exports') continue;
            assert.equal(code.includes(word), false, `${rel} contains ${word}`);
        }
        for (const name of FORBIDDEN_IMPORTS) {
            const pattern = new RegExp(`(from|import\\()\\s*['"]${name.replace(/[.-]/g, '\\$&')}['"]`);
            assert.equal(pattern.test(code), false, `${rel} imports ${name}`);
        }
    }
});

test('intents and package manifest', () => {
    assert.ok(readFileSync(path.join(root, 'index.js'), 'utf8').includes('intents: 641,'));
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.type, 'module');
    assert.deepEqual(Object.keys(pkg.dependencies), ['discord.js']);
    assert.match(pkg.packageManager, /^pnpm@\d+\.\d+\.\d+$/);
    assert.match(readFileSync(path.join(root, 'pnpm-workspace.yaml'), 'utf8'), /^\s+undici: /m);
    assert.ok(existsSync(path.join(root, 'pnpm-lock.yaml')));
    assert.equal(existsSync(path.join(root, 'package-lock.json')), false);
});

test('config.example.js has every key', () => {
    for (const key of ['prefix', 'defaultLanguage', 'color', 'redcolor', 'greencolor', 'youtubeNotifier', 'channelsOwner', 'ownerId', 'supportServer', 'devServerId']) {
        assert.ok(key in config, key);
    }
});

test('logos.json', () => {
    assert.ok(Array.isArray(logos));
    const keys = logos.map((entry) => {
        assert.equal(Object.keys(entry).length, 1);
        return Object.keys(entry)[0];
    });
    assert.equal(new Set(keys).size, keys.length);
    for (const key of keys) assert.equal(new URL(key).protocol, 'https:', key);
    assert.equal(keys.some((k) => k.includes('clearbit')), false);
    assert.equal(keys.some((k) => k.includes('peakpx.com') || k.includes('electricnews.fr')), false);
});
