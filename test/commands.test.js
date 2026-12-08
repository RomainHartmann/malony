import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ApplicationCommandOptionType, ApplicationCommandType, PermissionFlagsBits } from 'discord.js';
import { buildCommandData } from '../utils/commands.js';

const dir = path.join(import.meta.dirname, '..', 'interactions');
const commands = await Promise.all(readdirSync(dir).filter((f) => f.endsWith('.js')).map(async (f) => (await import(pathToFileURL(path.join(dir, f)).href)).default));
const data = buildCommandData(commands);
const NAME = /^[-_a-z0-9]{1,32}$/;
const SUB = new Set([ApplicationCommandOptionType.Subcommand, ApplicationCommandOptionType.SubcommandGroup]);

const textSize = (node) => {
    let size = (node.name?.length ?? 0) + (node.description?.length ?? 0);
    for (const c of node.choices ?? []) size += String(c.name).length + String(c.value).length;
    for (const o of node.options ?? []) size += textSize(o);
    return size;
};

const checkOptions = (options, where) => {
    assert.ok(options.length <= 25, where);
    const subs = options.filter((o) => SUB.has(o.type));
    assert.ok(subs.length === 0 || subs.length === options.length, `${where}: subcommands mixed with options`);
    let optionalSeen = false;
    for (const o of options) {
        assert.match(o.name, NAME, where);
        assert.ok(o.description?.length >= 1 && o.description.length <= 100, `${where}.${o.name}`);
        if (o.required) assert.equal(optionalSeen, false, `${where}.${o.name}: required after optional`);
        else if (!SUB.has(o.type)) optionalSeen = true;
        assert.ok((o.choices ?? []).length <= 25, `${where}.${o.name}`);
        if (o.options) checkOptions(o.options, `${where}.${o.name}`);
    }
};

test('payloads are valid', () => {
    assert.doesNotThrow(() => JSON.stringify(data));
    for (const type of [ApplicationCommandType.ChatInput, ApplicationCommandType.User]) {
        const names = data.filter((c) => c.type === type).map((c) => c.name);
        assert.equal(new Set(names).size, names.length, `duplicate names for type ${type}`);
    }
    for (const cmd of data) {
        assert.deepEqual(cmd.contexts, [0], cmd.name);
        assert.deepEqual(cmd.integration_types, [0], cmd.name);
        assert.ok(cmd.default_member_permissions === null || /^\d+$/.test(cmd.default_member_permissions), cmd.name);
        if (cmd.type !== ApplicationCommandType.ChatInput) continue;
        assert.match(cmd.name, NAME);
        assert.ok(cmd.description.length >= 1 && cmd.description.length <= 100, cmd.name);
        checkOptions(cmd.options, cmd.name);
        assert.ok(textSize(cmd) < 8000, cmd.name);
    }
});

test('context menus and permissions', () => {
    const user = data.filter((c) => c.type === ApplicationCommandType.User).map((c) => c.name).sort();
    assert.deepEqual(user, ['Avatar', 'Userinfo']);
    const blocklinks = data.find((c) => c.name === 'blocklinks');
    assert.equal(blocklinks.default_member_permissions, PermissionFlagsBits.ManageGuild.toString());
    assert.equal(data.filter((c) => c.type === ApplicationCommandType.ChatInput).length, commands.length);
});
