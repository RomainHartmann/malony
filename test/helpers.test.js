import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PermissionFlagsBits, ApplicationCommandType } from 'discord.js';
import { createColors } from '../utils/ansi.js';
import { withinOneEdit } from '../utils/levenshtein.js';
import { parseFeed, isChannelId, fetchFeed } from '../utils/ytfeed.js';
import { loadEnv } from '../utils/env.js';
import { openDatabase } from '../utils/database.js';
import { toCommandData, buildCommandData, contextMenuName } from '../utils/commands.js';
import { resolveTarget, displayName, fetchMember, fetchMemberCount } from '../utils/members.js';

const distance = (a, b) => {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const cur = [i];
        for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = cur;
    }
    return prev[b.length];
};

test('ansi', () => {
    const on = createColors(true);
    const off = createColors(false);
    assert.equal(on.hex('#c39dfb')('x'), '\x1b[38;2;195;157;251mx\x1b[39m');
    assert.equal(on.bgHex('#ccc')('x'), '\x1b[48;2;204;204;204mx\x1b[49m');
    assert.equal(on.yellow(on.dim('x')), '\x1b[33m\x1b[2mx\x1b[22m\x1b[39m');
    assert.equal(off.bgHex('#000000')(off.bold(5)), '5');
});

test('withinOneEdit matches levenshtein <= 1', () => {
    const alphabet = "ab'é ";
    let positives = 0;
    for (let n = 0; n < 200000; n++) {
        const word = () => Array.from({ length: Math.floor(Math.random() * 6) }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
        const a = word(), b = word();
        const expected = distance(a, b) <= 1;
        if (expected) positives++;
        assert.equal(withinOneEdit(a, b), expected, `${JSON.stringify(a)} / ${JSON.stringify(b)}`);
    }
    assert.ok(positives > 1000);
    assert.equal(withinOneEdit('nike', 'nikee'), true);
    assert.equal(withinOneEdit('', ''), true);
    assert.equal(withinOneEdit('', 'ab'), false);
});

test('ytfeed', () => {
    assert.equal(parseFeed(null), null);
    assert.equal(parseFeed(''), null);
    assert.equal(parseFeed('<html><body>404</body></html>'), null);
    assert.deepEqual(parseFeed('<feed xmlns="x"></feed>'), []);
    const entry = (id, link) => `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>&lt;T&gt; https://evil.example</title>${link}</entry>`;
    const xml = `<?xml version="1.0"?><feed><link rel="alternate" href="https://www.youtube.com/channel/x"/>`
        + entry('aaaaaaaaaaa', '<link rel="alternate" href="https://www.youtube.com/watch?v=aaaaaaaaaaa"/>')
        + entry('bbbbbbbbbbb', '<link rel="alternate" href="https://www.youtube.com/shorts/bbbbbbbbbbb"/>')
        + entry('ccccccccccc', '<link rel="alternate" href="https://evil.example/watch?v=ccccccccccc"/>')
        + entry('ddddddddddd', '<link rel="alternate" href="https://www.youtube.com/watch?v=aaaaaaaaaaa"/>')
        + entry('too-short', '') + '<entry><yt:videoId>eeeeeeeeeee</yt:videoId>' + '</feed>';
    assert.deepEqual(parseFeed(xml), [
        { id: 'aaaaaaaaaaa', url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' },
        { id: 'bbbbbbbbbbb', url: 'https://www.youtube.com/shorts/bbbbbbbbbbb' },
        { id: 'ccccccccccc', url: 'https://www.youtube.com/watch?v=ccccccccccc' },
        { id: 'ddddddddddd', url: 'https://www.youtube.com/watch?v=ddddddddddd' }
    ]);
    assert.equal(isChannelId('UC_x5XG1OV2P6uZZ5FSM9Ttw'), true);
    assert.equal(isChannelId('UC_x5XG1OV2P6uZZ5FSM9Ttw/'), false);
    const started = Date.now();
    assert.deepEqual(parseFeed('<feed>' + '<entry>'.repeat(140000)), []);
    assert.deepEqual(parseFeed('<feed>' + '<entry><yt:videoId>'.repeat(50000) + '</entry>'), []);
    assert.ok(Date.now() - started < 1000);
    if (process.env.FEED_DIR) {
        for (const file of readdirSync(process.env.FEED_DIR).filter((f) => f.startsWith('feed-UC'))) {
            const text = readFileSync(path.join(process.env.FEED_DIR, file), 'utf8');
            const videos = parseFeed(text);
            assert.equal(videos.length, 15, file);
            const hrefs = [...text.matchAll(/<entry>[\s\S]*?<link rel="alternate" href="([^"]+)"/g)].map((m) => m[1]);
            assert.deepEqual(videos.map((v) => v.url), hrefs, file);
        }
    }
});

test('fetchFeed rejects invalid ids without any request', async () => {
    assert.equal(await fetchFeed('../../etc/passwd'), null);
});

test('env', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'malony-env-'));
    assert.equal(loadEnv(path.join(dir, '.env')), false);
    writeFileSync(path.join(dir, '.env'), 'MALONY_TEST_A=1\nMALONY_TEST_B="two words"\n');
    process.env.MALONY_TEST_A = 'kept';
    assert.equal(loadEnv(path.join(dir, '.env')), true);
    assert.equal(process.env.MALONY_TEST_A, 'kept');
    assert.equal(process.env.MALONY_TEST_B, 'two words');
});

test('database', () => {
    const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'malony-db-')), 'nested', 'test.sqlite');
    let db = openDatabase(file);
    db.prepare('CREATE TABLE t (id TEXT PRIMARY KEY, n INTEGER, s TEXT)').run();
    db.prepare('INSERT INTO t (id, n, s) VALUES (?, ?, ?)').run('1', 5, undefined);
    assert.equal(db.prepare('SELECT * FROM t WHERE id = ?').get('2'), undefined);
    const row = db.prepare('SELECT * FROM t WHERE id = ?').get('1');
    assert.deepEqual({ ...row }, { id: '1', n: 5, s: null });
    assert.equal(db.prepare('SELECT count(*) FROM t').get()['count(*)'], 1);
    assert.equal(db.prepare('SELECT * FROM t').all().length, 1);
    db.prepare('INSERT INTO t (id, n) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET n = excluded.n').run('1', 9);
    assert.equal(db.prepare('SELECT n FROM t').get().n, 9);
    db.close();
    db = openDatabase(file);
    assert.equal(db.pragma('journal_mode')[0].journal_mode, 'wal');
    assert.equal(db.pragma('synchronous')[0].synchronous, 2);
    db.close();
});

test('commands', () => {
    assert.equal(contextMenuName('userinfo'), 'Userinfo');
    const both = toCommandData({ name: 'avatar', description: 'd', type: ApplicationCommandType.User, options: [{ name: 'user', type: 6, description: 'x', required: false }], run() {}, category: 'General' });
    assert.deepEqual(both.map((c) => [c.name, c.type]), [['avatar', 1], ['Avatar', 2]]);
    assert.equal('description' in both[1], false);
    const admin = toCommandData({ name: 'x', description: 'd', memberPermissions: [{ name: 'a', perm: PermissionFlagsBits.ManageMessages }, { name: 'b', perm: PermissionFlagsBits.ManageChannels }] });
    assert.equal(admin[0].default_member_permissions, '8208');
    assert.deepEqual(admin[0].contexts, [0]);
    assert.doesNotThrow(() => JSON.stringify(buildCommandData([{ name: 'a', description: 'b' }, { name: 'h', description: 'x', hide: true }])));
    assert.equal(buildCommandData([{ name: 'a', description: 'b' }, { name: 'h', description: 'x', hide: true }]).length, 1);
});

test('members', async () => {
    const me = { id: '1' };
    const other = { id: '2' };
    const interaction = (user, member) => ({ user: me, member: 'ME', options: { getUser: () => user, getMember: () => member } });
    assert.deepEqual(resolveTarget(interaction(null, null)), { user: me, member: 'ME' });
    assert.deepEqual(resolveTarget(interaction(other, 'OTHER')), { user: other, member: 'OTHER' });
    assert.deepEqual(resolveTarget(interaction(other, null)), { user: other, member: null });
    const client = { users: { cache: new Map([['1', { username: 'cached' }]]), fetch: async (id) => { if (id === '3') return { username: 'fetched' }; throw new Error('x'); } } };
    assert.equal(await displayName(client, { id: '1', username: 'db' }), 'cached');
    assert.equal(await displayName(client, { id: '2', username: 'db' }), 'db');
    assert.equal(await displayName(client, { id: '3', username: null }), 'fetched');
    assert.equal(await displayName(client, { id: '4', username: null }), 'User');
    const guild = { memberCount: 5, fetch: async () => ({ approximateMemberCount: 7 }), members: { cache: new Map([['1', 'M']]), fetch: async () => { throw new Error('Unknown Member'); } } };
    assert.equal(await fetchMember(guild, '1'), 'M');
    assert.equal(await fetchMember(guild, '9'), null);
    assert.equal(await fetchMemberCount(guild), 7);
    assert.equal(await fetchMemberCount({ memberCount: 5, fetch: async () => { throw new Error('x'); } }), 5);
});
