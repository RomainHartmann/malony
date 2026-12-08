import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Events } from 'discord.js';

const root = path.join(import.meta.dirname, '..');
const jsFiles = (dir) => readdirSync(path.join(root, dir)).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f));
const load = (file) => import(pathToFileURL(path.join(root, file)).href);
const eventNames = new Set(Object.values(Events));

const checkPermissions = (list, file) => {
    if (list === undefined) return;
    assert.ok(Array.isArray(list), file);
    for (const entry of list) {
        assert.equal(typeof entry.name, 'string', file);
        assert.equal(typeof entry.perm, 'bigint', file);
    }
};

test('interactions', async () => {
    for (const file of jsFiles('interactions')) {
        const cmd = (await load(file)).default;
        assert.equal(typeof cmd, 'object', file);
        assert.equal(cmd.name, path.basename(file, '.js'), file);
        assert.match(cmd.name, /^[a-z0-9_-]+$/, file);
        assert.equal(typeof cmd.run, 'function', file);
        assert.ok(cmd.type !== undefined || (typeof cmd.description === 'string' && cmd.description.length >= 1 && cmd.description.length <= 100), file);
        checkPermissions(cmd.botPermissions, file);
        checkPermissions(cmd.memberPermissions, file);
    }
});

test('prefix commands', async () => {
    for (const file of jsFiles('commands')) {
        const cmd = (await load(file)).default;
        assert.equal(typeof cmd.name, 'string', file);
        assert.equal(typeof cmd.run, 'function', file);
        checkPermissions(cmd.botPermissions, file);
    }
});

test('events', async () => {
    for (const file of jsFiles('events')) {
        const mod = await load(file);
        assert.equal(typeof mod.default, 'function', file);
        assert.ok(eventNames.has(path.basename(file, '.js')), `${file} is not a discord.js event`);
    }
    assert.equal(existsSync(path.join(root, 'events/ready.js')), false);
    assert.equal(existsSync(path.join(root, 'events/guildMemberAdd.js')), false);
    assert.equal((await load('events/clientReady.js')).once, true);
});

test('utils load and expose their API', async () => {
    for (const file of [...jsFiles('utils'), ...jsFiles('utils/handlers')]) await load(file);

    const utilities = await load('utils/utilities.js');
    for (const name of ['duration', 'removeDuplicates', 'getYoutubeChannel', 'rpsDaily', 'dailyInterval']) assert.equal(typeof utilities[name], 'function', name);
    assert.equal('playLogo' in utilities, false);

    const notifier = await load('utils/notifier.js');
    for (const name of ['isActive', 'start', 'stop', 'subscribe', 'unsubscribe', 'flush']) assert.equal(typeof notifier[name], 'function', name);

    const automod = await load('utils/automod.js');
    for (const name of ['findBlockLinksRule', 'enableBlockLinks', 'disableBlockLinks', 'migrateBlockLinks']) assert.equal(typeof automod[name], 'function', name);
    assert.equal(automod.BLOCK_LINKS_RULE_NAME, 'Malony - Block links');

    const luck = await load('utils/luck.js');
    assert.equal(typeof luck.ensureLuckRoles, 'function');
    assert.equal(luck.LUCK_TIERS.length, 3);

    assert.equal(typeof (await load('utils/guesslogo.js')).playLogo, 'function');
    assert.equal((await load('interactions/rpsdaily.js')).hour, 22);
});

test('notifier subscribe / unsubscribe never throw', async () => {
    const notifier = await load('utils/notifier.js');
    const { fakeClient } = await import('./helpers/fakeClient.js');
    const client = fakeClient({ config: { youtubeNotifier: {} } });
    notifier.subscribe(client, ['UC_x5XG1OV2P6uZZ5FSM9Ttw', 'bad', 'UC_x5XG1OV2P6uZZ5FSM9Ttw']);
    assert.deepEqual(client.subscriptions, ['UC_x5XG1OV2P6uZZ5FSM9Ttw']);
    client.data.latestVideos.UC_x5XG1OV2P6uZZ5FSM9Ttw = 'x';
    notifier.unsubscribe(client, 'UC_x5XG1OV2P6uZZ5FSM9Ttw');
    notifier.unsubscribe(client, 'unknown');
    assert.deepEqual(client.subscriptions, []);
    assert.deepEqual(client.data.latestVideos, {});
    assert.equal(notifier.isActive(client), false);
    notifier.stop(client);
    await notifier.flush();
});
