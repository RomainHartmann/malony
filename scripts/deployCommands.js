import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REST, Routes } from 'discord.js';
import { buildCommandData } from '../utils/commands.js';
import { loadEnv } from '../utils/env.js';

const dry = process.argv.includes('--dry-run');
const root = path.join(import.meta.dirname, '..');

const files = (await readdir(path.join(root, 'interactions'))).filter((f) => f.endsWith('.js')).sort();

const commands = [];
for (const file of files) {
    const module = await import(pathToFileURL(path.join(root, 'interactions', file)).href);
    const cmd = module.default;
    if (!cmd || typeof cmd.name !== 'string' || cmd.name !== file.slice(0, -3)) {
        process.stderr.write(`deployCommands: ${file}: default export must be an object with name equal to the file name\n`);
        process.exit(1);
    }
    commands.push(cmd);
}

const body = buildCommandData(commands);

if (!body.length) {
    process.stderr.write('deployCommands: no commands to register\n');
    process.exit(1);
}

// Validate: unique names per type
const seen = new Map();
for (const payload of body) {
    const key = `${payload.type}:${payload.name}`;
    if (seen.has(key)) {
        process.stderr.write(`deployCommands: duplicate command name "${payload.name}" of type ${payload.type}\n`);
        process.exit(1);
    }
    seen.set(key, true);
}

if (dry) {
    console.log(JSON.stringify(body, null, 2));
    console.log(`\n${body.length} command payload(s) — dry run, nothing sent`);
    process.exit(0);
}

loadEnv();
if (!process.env.TOKEN) {
    process.stderr.write('deployCommands: TOKEN is not set\n');
    process.exit(1);
}

const rest = new REST().setToken(process.env.TOKEN);
try {
    const app = await rest.get(Routes.currentApplication());
    const data = await rest.put(Routes.applicationCommands(app.id), { body });
    console.log(`Registered ${data.length} command(s) globally`);
} catch (e) {
    process.stderr.write(`deployCommands: ${e.message}\n`);
    process.exit(1);
}
