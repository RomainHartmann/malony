import { EmbedBuilder, MessageType, PermissionFlagsBits, Collection } from 'discord.js';

async function sendWelcome(client, message) {
    if (client.config.welcomeMessages === false) return;
    if (message.author.bot) return;
    const guildData = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(message.guild.id);
    if (!guildData?.welcomeChannel) return;
    const channel = message.guild.channels.cache.get(guildData.welcomeChannel);
    if (!channel || !channel.permissionsFor(message.guild.members.me)?.has(PermissionFlagsBits.SendMessages)) return;
    const language = guildData.language || client.config.defaultLanguage;
    channel.send({
        embeds: [
            new EmbedBuilder()
                .setColor(client.config.color)
                .setAuthor({ name: message.author.username, iconURL: message.author.displayAvatarURL({ size: 1024 }) })
                .setThumbnail(message.author.displayAvatarURL({ size: 1024 }))
                .setDescription(client.langs("welcome", language).replace("{member}", () => `${message.author}`))
                .setFooter({ text: `ID: ${message.author.id}` })
                .setTimestamp()
        ]
    }).catch(() => { });
    client.logs.action(`(${message.guild.name}) - Welcome sent for ${message.author.username}`);
}

export default async (client, message) => {
    let language = client.config.defaultLanguage;

        if (!message.inGuild() || message.guild.available === false || message.webhookId) return;

        if (message.type === MessageType.UserJoin) return sendWelcome(client, message);

        if (message.author.bot || message.system) return;

        let guildData = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(message.guild.id);
        if (!guildData) {
            client.db.prepare("INSERT OR REPLACE INTO guilds (id, name, language, commandsUsed, tempchannel, levels, blockLinks, yn_ytChannel, yn_txtChannel, yn_roleId, welcomeChannel, rpsDaily, rpsLeaderboardUser, rpsLeaderboardBot, rpsPing) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);").run(message.guild.id, message.guild.name, client.config.defaultLanguage, 0, null, null, null, null, null, null, null, null, 0, 0, null);
            guildData = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(message.guild.id);
        }
        if (guildData?.language) language = guildData.language;

        if (guildData.levels) {
            if (!client.timeout.get("antispam")) client.timeout.set("antispam", new Collection());
            const antispam = client.timeout.get("antispam");
            const data = antispam.get(`${message.author.id}:${message.guild.id}`) || 0;
            if (data === 0) {
                setTimeout(async () => {
                    if (!message.author?.id) return;
                    let data2 = antispam.get(`${message.author.id}:${message.guild.id}`);
                    if (data2 > 7) data2 = 2;
                    const memberData = client.db.prepare("SELECT * FROM members WHERE guildId = ? AND id = ?").get(message.guild.id, message.author.id);
                    if (!memberData) client.db.prepare("INSERT OR REPLACE INTO members (id, username, guildId, guildName, usingLuckCommand, levelLuckCommand, messages) VALUES (?, ?, ?, ?, ?, ?, ?);").run(message.author.id, message.author.username, message.guild.id, message.guild.name, 0, 0, data2);
                    else client.db.prepare("UPDATE members SET messages = ?, username = ?, guildName = ? WHERE guildId = ? AND id = ?").run(memberData.messages + data2, message.author.username, message.guild.name, message.guild.id, message.author.id);
                    antispam.delete(`${message.author.id}:${message.guild.id}`);
                }, 10000);
            }
            antispam.set(`${message.author.id}:${message.guild.id}`, data + 1);
        }

        const mentionPrefix = new RegExp(`^<@!?${client.user.id}>`);
        let prefix;
        if (mentionPrefix.test(message.content)) {
            prefix = message.content.match(mentionPrefix)[0];
        } else if (message.content.startsWith(client.config.prefix)) {
            prefix = client.config.prefix;
        } else {
            return;
        }

        const args = message.content.slice(prefix.length).trim().split(/ +/g);
        const cmdName = args.shift().toLowerCase();

        if (!message.guild.members.me.permissionsIn(message.channel).has(PermissionFlagsBits.SendMessages)) return;
        else if (!message.guild.members.me.permissionsIn(message.channel).has(PermissionFlagsBits.UseExternalEmojis)) return message.channel.send(client.langs("permissions", language).bot.replace("{perm}", "use external emojis")).catch(() => { });
        else if (!message.guild.members.me.permissionsIn(message.channel).has(PermissionFlagsBits.EmbedLinks)) return message.channel.send(client.langs("permissions", language).bot.replace("{perm}", "embed links")).catch(() => { });
        else if (!message.guild.members.me.permissionsIn(message.channel).has(PermissionFlagsBits.AddReactions)) return message.channel.send(client.langs("permissions", language).bot.replace("{perm}", "add reactions")).catch(() => { });

        const cmd = client.commands.get(cmdName);

        if (!cmdName && mentionPrefix.test(message.content.match(mentionPrefix)?.[0])) {
            const helpCmd = client.interactions.get("help");
            return message.channel.send({
                embeds: [
                    new EmbedBuilder()
                        .setDescription(client.langs("mention", language).replace("{/help}", helpCmd?.interactionId ? `</help:${helpCmd.interactionId}>` : "`/help`"))
                        .setColor(client.config.color)
                        .setFooter({ text: client.user.username, iconURL: client.user.displayAvatarURL() })
                ]
            }).catch(() => { });
        }

        if (cmd && ((cmd.owner && message.author.id === client.ownerId) || !cmd.owner)) {

            if (cmd.botPermissions && cmd.botPermissions.length > 0) {
                const missing = cmd.botPermissions.filter((r) => {
                    if (!message.guild.members.me.permissions.has(r.perm)) return true;
                    if (!message.guild.members.me.permissionsIn(message.channel).has(r.perm)) return true;
                    return false;
                });
                if (missing.length) {
                    return message.reply({
                        embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("permissions", language).bot.replace("{perm}", missing.map((r) => r.name).join(", ")))]
                    });
                }
            }

            if (message.guild.id !== client.config.devServerId) {
                if (!client.cooldowns.has(cmd.name)) client.cooldowns.set(cmd.name, new Collection());
                const now = Date.now();
                const timestamps = client.cooldowns.get(cmd.name);
                const cooldownAmount = (cmd.cooldown || 3) * 1000;
                const key = `${message.author.id}:${message.guild.id}`;
                if (timestamps.has(key)) {
                    const expirationTime = timestamps.get(key) + cooldownAmount;
                    if (now < expirationTime) {
                        const timeLeft = (expirationTime - now) / 1000;
                        const cmd2 = client.interactions.get(cmd.name);
                        return message.reply({
                            embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(
                                client.langs("cooldown", language).replace("{user}", message.author).replace(" {time}", timeLeft.toFixed(1) >= 2 ? (timeLeft.toFixed(1) > 60 ? ` ${client.langs("utils", language).environ} ${(Math.floor(timeLeft.toFixed(1) / 60) + 1).toString().split(".")[0]} ${client.langs("utils", language).minute}${(Math.floor(timeLeft.toFixed(1) / 60) + 1) >= 2 ? "s" : ""}` : ` ${timeLeft.toFixed(1).toString().split(".")[0]} ${client.langs("utils", language).second}${timeLeft.toFixed(1) !== 1 ? "s" : ""}`) : "").replace("{cmd}", cmd2 ? `${cmd2.interactionId ? `</${cmd2.name}${cmd2?.options && cmd2?.options[0]?.type == 1 ? ` ${cmd2?.options[0].name}` : ""}:${cmd2.interactionId}>` : `\`${cmd.name}\``}` : `\`${cmd.name}\``)
                            )]
                        });
                    }
                }
                timestamps.set(key, now);
                setTimeout(() => timestamps.delete(`${message.author.id}:${message.guild?.id}`), cooldownAmount);
            }

            client.db.prepare("UPDATE guilds SET commandsUsed = commandsUsed + 1, name = ? WHERE id = ?").run(message.guild.name, message.guild.id);

            if (!client.db.prepare("SELECT * FROM members WHERE guildId = ? AND id = ?").get(message.guild.id, message.author.id)) {
                client.db.prepare("INSERT OR REPLACE INTO members (id, username, guildId, guildName, usingLuckCommand, levelLuckCommand, messages) VALUES (?, ?, ?, ?, ?, ?, ?);").run(message.author.id, message.author.username, message.guild.id, message.guild.name, 0, 0, 0);
            }

            try {
                await cmd.run(client, message, args, language);
                client.logs.cmd(`(${message.guild.name}) - ${message.author.username}: ${client.config.prefix}${cmd.name}`);
            } catch (e) {
                message.reply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("error", language).replace("{link}", client.config.supportServer.link))]
                }).catch(() => { });
                throw e;
            }

        } else if (mentionPrefix.test(prefix)) {
            const helpCmd = client.interactions.get("help");
            return message.channel.send({
                embeds: [
                    new EmbedBuilder()
                        .setDescription(client.langs("mention", language).replace("{/help}", helpCmd?.interactionId ? `</help:${helpCmd.interactionId}>` : "`/help`"))
                        .setColor(client.config.color)
                        .setFooter({ text: client.user.username, iconURL: client.user.displayAvatarURL() })
                ]
            }).catch(() => { });
        }

};
