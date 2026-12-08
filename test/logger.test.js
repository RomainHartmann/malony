import test from 'node:test';
import assert from 'node:assert/strict';
import * as logger from '../utils/logger.js';

const capture = (fn) => {
    const original = process.stdout.write;
    let out = '';
    process.stdout.write = (chunk, ...rest) => {
        out += chunk;
        const cb = rest.find((r) => typeof r === 'function');
        if (cb) cb();
        return true;
    };
    try { fn(); } finally { process.stdout.write = original; }
    return out.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'), '');
};

test('each logger writes its text', () => {
    for (const name of ['client', 'site', 'node', 'db', 'info', 'cmd', 'action']) {
        const out = capture(() => logger[name](`hello-${name}`));
        assert.ok(out.includes(`hello-${name}`), name);
    }
});

test('error never throws', () => {
    for (const value of [new Error('x'), null, 42, { a: 1 }, 'plain', 'multi\nline']) {
        assert.doesNotThrow(() => capture(() => logger.error(value)));
    }
});
