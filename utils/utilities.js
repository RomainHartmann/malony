import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { fetchFeed } from './ytfeed.js';

export const getYoutubeChannel = fetchFeed;

export async function dailyInterval(client, hour) {
    const now = new Date();
    const targetTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0, 0);
    if (now > targetTime) targetTime.setDate(targetTime.getDate() + 1);
    const inT = targetTime.getTime() - now.getTime();

    setTimeout(async function atHour() {
        try {
            const guilds = client.db.prepare("SELECT * FROM guilds WHERE rpsDaily IS NOT NULL;").all();
            for (const r of guilds.filter((r) => r.rpsDaily)) {
                try {
                    const channel = client.channels.cache.get(r?.rpsDaily);
                    if (!channel) {
                        client.db.prepare("UPDATE guilds SET rpsDaily = ? WHERE id = ?").run(null, r.id);
                        continue;
                    }
                    const db = client.autoReconnect.prepare("SELECT * FROM autoReconnect WHERE id = ?").get(r.id);
                    if (!db) continue;

                    const choices = { rock: "🪨", paper: "📰", scissors: "✂️" };

                    let users = [];
                    try { const v = JSON.parse(db.usersVotes); if (Array.isArray(v)) users = v; } catch { }
                    let score = { rock: 0, paper: 0, scissors: 0 };
                    try {
                        const s = JSON.parse(db.score);
                        if (s && typeof s === 'object' && typeof s.rock === 'number') score = s;
                    } catch { }

                    const keys = Object.keys(choices);
                    const userChoiceId = Object.keys(score).reduce((a, b) => score[a] > score[b] ? a : b);
                    const botEmoji = choices[keys[Math.floor(Math.random() * keys.length)]];
                    const userEmoji = choices[userChoiceId];

                    let lrBot = r.rpsLeaderboardBot;
                    let lrUser = r.rpsLeaderboardUser;
                    let result;

                    switch (true) {
                        case (botEmoji === "🪨" && userEmoji === "✂️") ||
                            (botEmoji === "✂️" && userEmoji === "📰") ||
                            (botEmoji === "📰" && userEmoji === "🪨"):
                            result = client.langs("rpsDaily", r.language).botWon.replace("{emoji}", botEmoji).replace("{users}", users.length).replace("{s}", users.length != 1 ? "s" : "");
                            lrBot++;
                            break;
                        case botEmoji === userEmoji:
                            result = client.langs("rpsDaily", r.language).draw.replace("{emoji}", botEmoji);
                            break;
                        default:
                            result = client.langs("rpsDaily", r.language).usersWon.replace("{emoji}", userEmoji).replace("{votes}", users.length).replace("{s}", users.length != 1 ? "s" : "");
                            lrUser++;
                    }

                    if (lrBot !== r.rpsLeaderboardBot) client.db.prepare("UPDATE guilds SET rpsLeaderboardBot = ? WHERE id = ?").run(lrBot, r.id);
                    else if (lrUser !== r.rpsLeaderboardUser) client.db.prepare("UPDATE guilds SET rpsLeaderboardUser = ? WHERE id = ?").run(lrUser, r.id);

                    try {
                        const msg = await channel.messages.fetch(db.message);
                        if (msg) await msg.edit({
                            content: `${client.langs("rpsDaily", r.language).botWins}: ${lrBot} | ${client.langs("rpsDaily", r.language).usersWins}: ${lrUser}`,
                            embeds: [
                                new EmbedBuilder()
                                    .setColor(client.config.color)
                                    .setAuthor({ name: client.langs("rpsDaily", r.language).title })
                                    .setTitle(result)
                                    .setFooter({ text: `${client.langs("rpsDaily", r.language).bot} : ${botEmoji}  •  ${client.langs("rpsDaily", r.language).users} : ${userEmoji}` })
                            ],
                            components: [
                                new ActionRowBuilder().addComponents(
                                    new ButtonBuilder().setCustomId('rockDaily').setEmoji("🪨").setLabel(score.rock.toString()).setStyle(ButtonStyle.Secondary).setDisabled(true),
                                    new ButtonBuilder().setCustomId('paperDaily').setEmoji("📰").setLabel(score.paper.toString()).setStyle(ButtonStyle.Secondary).setDisabled(true),
                                    new ButtonBuilder().setCustomId('scissorsDaily').setEmoji("✂️").setLabel(score.scissors.toString()).setStyle(ButtonStyle.Secondary).setDisabled(true)
                                )
                            ]
                        }).catch(() => { });
                    } catch { }
                    await rpsDaily(client, r, channel, hour);
                } catch { }
            }
        } finally {
            const nextNow = new Date();
            const nextTarget = new Date(nextNow.getFullYear(), nextNow.getMonth(), nextNow.getDate(), hour, 0, 0, 0);
            if (nextTarget.getTime() - nextNow.getTime() < 60000) nextTarget.setDate(nextTarget.getDate() + 1);
            const nextDelay = nextTarget.getTime() - nextNow.getTime();
            setTimeout(atHour, nextDelay);
        }
    }, inT);
}

export async function rpsDaily(client, guildDb, channel, hour) {

    client.logs.action(`${guildDb.name} - RPS Daily`);
    guildDb = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(guildDb.id);
    if (!guildDb) return false;

    const score = { rock: 0, paper: 0, scissors: 0 };
    let role = null;

    if (guildDb?.rpsPing) role = client.guilds.cache.get(guildDb.id)?.roles.cache.get(guildDb.rpsPing) ?? null;

    const mentionAllowedMentions = role
        ? (role.id === guildDb.id ? { parse: ['everyone'] } : { roles: [role.id] })
        : { parse: [] };

    const message = await channel.send({
        content: role ? `${role}` : ``,
        allowedMentions: mentionAllowedMentions,
        embeds: [
            new EmbedBuilder()
                .setColor(client.config.color)
                .setTitle(client.langs("rpsDaily", guildDb.language).title)
                .setDescription(client.langs("rpsDaily", guildDb.language).description)
                .setFooter({ text: client.langs("rps", guildDb.language).description })
        ],
        components: [
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('rockDaily').setEmoji("🪨").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('paperDaily').setEmoji("📰").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('scissorsDaily').setEmoji("✂️").setStyle(ButtonStyle.Secondary)
            )
        ]
    }).catch(() => null);

    if (!message) {
        client.logs.error(`${guildDb.name} - RPS Daily: could not send the message`);
        return false;
    }

    client.autoReconnect.prepare("INSERT OR REPLACE INTO autoReconnect (id, time, channel, message, score, usersVotes) VALUES (?, ?, ?, ?, ?, ?);").run(guildDb.id, Date.now(), channel.id, message.id, JSON.stringify(score), null);
    return true;
}

export function removeDuplicates(data, key = 1) {
    if (key === 1) return data.filter((value, index) => data.indexOf(value) === index);
    else {
        const seen = new Map();
        return data.filter(item => !seen.has(item.id) && seen.set(item.id, true));
    }
}

export function duration(client, language, duration, useMilli = false) {

    let remain = duration;
    const days = Math.floor(remain / (1000 * 60 * 60 * 24));
    remain = remain % (1000 * 60 * 60 * 24);
    const hours = Math.floor(remain / (1000 * 60 * 60));
    remain = remain % (1000 * 60 * 60);
    const minutes = Math.floor(remain / (1000 * 60));
    remain = remain % (1000 * 60);
    const seconds = Math.floor(remain / (1000));
    remain = remain % (1000);
    const milliseconds = remain;
    const time = { days, hours, minutes, seconds, milliseconds };

    let result;
    if (time.days) {
        let ret = time.days + ` ${client.langs("utils", language).day}`;
        if (time.days !== 1) ret += 's';
        result = `${result ? `${result}, ` : ""}${ret}`;
    }
    if (time.hours) {
        let ret = time.hours + ` ${client.langs("utils", language).hour}`;
        if (time.hours !== 1) ret += 's';
        result = `${result ? `${result}, ` : ""}${ret}`;
    }
    if (time.minutes) {
        let ret = time.minutes + ` ${client.langs("utils", language).minute}`;
        if (time.minutes !== 1) ret += 's';
        result = `${result ? `${result}, ` : ""}${ret}`;
    }
    if (time.seconds) {
        let ret = time.seconds + ` ${client.langs("utils", language).second}`;
        if (time.seconds !== 1) ret += 's';
        result = `${result ? `${result}, ` : ""}${ret}`;
    }
    if (useMilli && time.milliseconds) {
        result = `${result ? `${result}, ` : ""}${time.milliseconds} ms`;
    }

    if (!result || result.length === 0) {
        return client.langs("utils", language).now;
    } else return result.replace(result.split(" ")[0], `**${result.split(" ")[0]}**`);
}
