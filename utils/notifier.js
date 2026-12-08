import { writeFile, readFile } from 'node:fs/promises';
import { PermissionFlagsBits } from 'discord.js';
import { fetchFeed, parseFeed, isChannelId } from './ytfeed.js';

let saveChain = Promise.resolve();
let checking = false;

async function loadData(client) {
    const dataFile = client.config.youtubeNotifier?.dataFile;
    if (!dataFile) {
        client.data = { latestVideos: {} };
        client.logs.info('YT Notifier: no dataFile configured, state kept in memory only');
        return;
    }
    try {
        const txt = await readFile(dataFile, 'utf-8');
        const parsed = JSON.parse(txt);
        if (parsed && typeof parsed === 'object' && parsed.latestVideos && typeof parsed.latestVideos === 'object' && !Array.isArray(parsed.latestVideos)) {
            client.data = parsed;
        } else {
            client.data = { latestVideos: {} };
        }
    } catch {
        client.data = { latestVideos: {} };
    }
}

function saveData(client) {
    const dataFile = client.config.youtubeNotifier?.dataFile;
    if (!dataFile) return;
    const txt = JSON.stringify(client.data);
    saveChain = saveChain.then(() => writeFile(dataFile, txt).catch((e) => client.logs.error(e)));
}

async function doCheck(client) {
    if (checking) return;
    checking = true;
    try {
        const channelIds = client.db.prepare("SELECT DISTINCT yn_ytChannel FROM guilds WHERE yn_ytChannel IS NOT NULL").all().map((r) => r.yn_ytChannel);
        for (const channelId of channelIds) {
            try {
                const xml = await fetchFeed(channelId);
                if (xml === null) continue;
                const videos = parseFeed(xml);
                if (videos === null || videos.length === 0) continue;

                const prevId = client.data.latestVideos[channelId];
                if (prevId === undefined) {
                    client.data.latestVideos[channelId] = videos[0].id;
                    saveData(client);
                    continue;
                }

                const idx = videos.findIndex((v) => v.id === prevId);
                let toAnnounce;
                if (idx === -1 || prevId === null) {
                    toAnnounce = [videos[0]];
                } else {
                    toAnnounce = videos.slice(0, idx);
                }

                if (toAnnounce.length === 0) continue;

                client.data.latestVideos[channelId] = videos[0].id;
                saveData(client);

                const rows = client.db.prepare("SELECT * FROM guilds WHERE yn_ytChannel = ?").all(channelId);
                for (const g of rows) {
                    try {
                        const guild = client.guilds.cache.get(g.id);
                        if (!guild) continue;
                        const channel = guild.channels.cache.get(g.yn_txtChannel);
                        if (!channel?.isSendable() || !channel.permissionsFor(guild.members.me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) continue;
                        const role = g.yn_roleId ? guild.roles.cache.get(g.yn_roleId) : null;
                        const allowedMentions = role
                            ? (role.id === g.id ? { parse: ['everyone'] } : { roles: [role.id] })
                            : { parse: [] };
                        for (const video of [...toAnnounce].reverse()) {
                            const content = role ? `${role} ${video.url}` : video.url;
                            channel.send({ content, allowedMentions }).catch((e) => client.logs.error(`YT Notifier (${guild.name}): ${e.message}`));
                        }
                    } catch { }
                }
            } catch (e) {
                client.logs.error(`YT Notifier channel ${channelId}: ${e.message}`);
            }
        }
    } finally {
        checking = false;
    }
}

export const isActive = (client) => client.intervalId !== null;

export function start(client) {
    if (isActive(client)) return;
    client.intervalId = setInterval(() => doCheck(client).catch(() => { }), client.config.youtubeNotifier?.interval ?? 300000);
    loadData(client).then(() => doCheck(client).catch(() => { })).catch(() => { });
}

export function stop(client) {
    if (!isActive(client)) return;
    clearInterval(client.intervalId);
    client.intervalId = null;
}

export function subscribe(client, idOrIds) {
    try {
        const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
        for (const id of ids) {
            if (isChannelId(id) && !client.subscriptions.includes(id)) client.subscriptions.push(id);
        }
    } catch { }
}

export function unsubscribe(client, idOrIds) {
    try {
        const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
        for (const id of ids) {
            const idx = client.subscriptions.indexOf(id);
            if (idx !== -1) {
                client.subscriptions.splice(idx, 1);
                delete client.data.latestVideos[id];
                saveData(client);
            }
        }
    } catch { }
}

export const flush = () => saveChain;
