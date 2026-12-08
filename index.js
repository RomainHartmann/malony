import { Client, Collection } from 'discord.js';
import events from 'node:events';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import file from './utils/languages.json' with { type: 'json' };
import { loadEnv } from './utils/env.js';
import { openDatabase } from './utils/database.js';
import * as logs from './utils/logger.js';
import * as utils from './utils/utilities.js';
import * as notifier from './utils/notifier.js';
import extraevents from './utils/handlers/extraevents.js';
import loader from './utils/handlers/loader.js';

// .env is optional: in Docker the variables come from the container
loadEnv();

let config;
try {
    config = (await import(pathToFileURL(path.join(import.meta.dirname, 'config.js')).href)).default;
    if (!config) throw new Error('no default export');
} catch (e) {
    logs.error(`config.js could not be loaded (${String(e?.message ?? e).split('\n')[0]}). Copy config.example.js to config.js; in an older config.js replace "module.exports =" with "export default".`);
    process.exit(1);
}

const sql = openDatabase(path.join(import.meta.dirname, 'utils', 'db', 'db.sqlite'));
const autoReconnect = openDatabase(path.join(import.meta.dirname, 'utils', 'db', 'autoReconnect.sqlite'));

const client = new Client({
    failIfNotExists: false,
    // Guilds (1) + GuildVoiceStates (128) + GuildMessages (512), no privileged intents
    intents: 641,
    allowedMentions: {
        parse: ["users"],
        repliedUser: false
    }
});

client.commands = new Collection();
client.interactions = new Collection();
client.cooldowns = new Collection();
client.timeout = new Collection();
client.config = config;
client.ownerId = config.ownerId ?? config.RomainHartmannID ?? config.LeRominoID ?? null;
client.logs = logs;
client.utils = utils;
client.notifier = notifier;
client.data = {
    latestVideos: {}
};
client.subscriptions = [];
client.intervalId = null;

client.setMaxListeners(25);
events.defaultMaxListeners = 25;

const guildsTable = sql.prepare("SELECT count(*) FROM sqlite_master WHERE type='table' AND name = 'guilds';").get();
if (!guildsTable['count(*)']) {
    client.logs.db("Creating guilds table");
    sql.prepare("CREATE TABLE guilds (id TEXT PRIMARY KEY, name TEXT, language TEXT, commandsUsed INTEGER, tempchannel TEXT, levels TEXT, blockLinks TEXT, yn_ytChannel TEXT, yn_txtChannel TEXT, yn_roleId TEXT, welcomeChannel TEXT, rpsDaily TEXT, rpsLeaderboardUser INTEGER, rpsLeaderboardBot INTEGER, rpsPing TEXT);").run();
    sql.prepare("CREATE UNIQUE INDEX idx_guilds_id ON guilds (id);").run();
}
const membersTable = sql.prepare("SELECT count() FROM sqlite_master WHERE type='table' AND name = 'members';").get();
if (!membersTable['count()']) {
    client.logs.db("Creating members table");
    sql.prepare("CREATE TABLE members (id TEXT, username TEXT, guildId TEXT, guildName TEXT, usingLuckCommand INTEGER, levelLuckCommand INTEGER, messages INTEGER, PRIMARY KEY (id, guildId));").run();
}
const autoTempChannelsTable = sql.prepare("SELECT count(*) FROM sqlite_master WHERE type='table' AND name = 'autoTempChannels';").get();
if (!autoTempChannelsTable['count(*)']) {
    client.logs.db("Creating autoTempChannels table");
    sql.prepare("CREATE TABLE autoTempChannels (id TEXT);").run();
    sql.prepare("CREATE UNIQUE INDEX idx_autoTempChannels_id ON autoTempChannels (id);").run();
}
client.db = sql;

const autoReconnectTable = autoReconnect.prepare("SELECT count(*) FROM sqlite_master WHERE type='table' AND name = 'autoReconnect';").get();
if (!autoReconnectTable['count(*)']) {
    client.logs.db("Creating autoReconnect table");
    autoReconnect.prepare("CREATE TABLE autoReconnect (id TEXT PRIMARY KEY, time INTEGER, channel TEXT, message TEXT, score TEXT, usersVotes TEXT);").run();
    autoReconnect.prepare("CREATE UNIQUE INDEX idx_autoReconnect_id ON autoReconnect (id);").run();
}
client.autoReconnect = autoReconnect;

client.langs = (textId, lang) => {
    if (!textId) throw new Error(`-Translate- Missing textId`);
    else if (!file[textId]) throw new Error(`-Translate- TextId Not found:\ntextId: ${textId}`);
    else if (!lang) throw new Error(`-Translate- Missing language:\ntextId: ${textId}`);
    else if (!file[textId][lang]) throw new Error(`-Translate- Missing translation in json:\ntextId: ${textId}\nlanguage: ${lang}`);
    return file[textId][lang];
};

// docker stop sends SIGTERM: leave the gateway cleanly and close the databases
let closing = false;
const shutdown = async () => {
    if (closing) return;
    closing = true;
    await client.destroy().catch(() => { });
    await client.notifier.flush();
    try {
        sql.close();
        autoReconnect.close();
    } catch { }
    process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

try {
    extraevents(client);
    await loader(client);
    if (!process.env.TOKEN) throw new Error('TOKEN is missing: set it in the environment or in the .env file (see .env.example).');
    await client.login(process.env.TOKEN);
} catch (e) {
    client.logs.error(e);
    process.exit(1);
}
