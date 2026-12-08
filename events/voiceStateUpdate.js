import { PermissionFlagsBits, ChannelType, Collection } from 'discord.js';

export default async (client, oldState, newState) => {

    if (oldState.channelId === newState.channelId) return;

    if (newState.channel) {
        setTimeout(async () => {
            if (!newState.member.voice.channel) return;
            const guild = newState.guild;
            const userId = newState.member.id;
            const guildDb = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(guild.id);
            if (!guildDb?.tempchannel || guildDb.tempchannel !== newState.channel?.id) return;
            if (!client.timeout.get("tempchannels")) client.timeout.set("tempchannels", new Collection());
            const timestamps = client.timeout.get("tempchannels");
            const cooldownAmount = 5 * 1000;
            if (timestamps.has(`${userId}:${guild.id}`)) {
                const expirationTime = timestamps.get(`${userId}:${guild.id}`) + cooldownAmount;
                if (Date.now() < expirationTime) return;
            }

            if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels) || !guild.members.me.permissions.has(PermissionFlagsBits.MoveMembers)) {
                if (newState.channel) {
                    newState.channel.send(`${newState.member}, ${client.langs("permissions", guildDb.language).bot.replace("{perm}", "`Manage Channels`, `Move Members`")}`).catch(() => { });
                }
                return;
            }

            timestamps.set(`${userId}:${guild.id}`, Date.now());

            guild.channels.create({
                name: client.langs("temp", guildDb.language).Tname.replace("{user}", oldState.member?.user.username ?? newState.member.user.username),
                type: ChannelType.GuildVoice,
                parent: newState.channel?.parentId,
                reason: "Tempchannels"
            }).then(async (channel) => {
                client.logs.action(`(${guild.name}) - ${newState.member.user.username}: Creating a temporary voice channel`);
                setTimeout(() => {
                    timestamps.delete(`${userId}:${guild.id}`);
                }, cooldownAmount);
                newState.member.voice.setChannel(channel.id).catch(() => { });
                client.db.prepare("INSERT OR REPLACE INTO autoTempChannels (id) VALUES (?);").run(channel.id);

                setTimeout(async () => {
                    const ch = guild.channels.cache.get(channel.id);
                    if (ch && ch.members.size === 0) {
                        client.logs.action(`(${guild.name}) - ${newState.member.user.username}: Deleting a temporary voice channel`);
                        client.db.prepare("DELETE FROM autoTempChannels WHERE id = ?").run(channel.id);
                        ch.delete().catch(() => { });
                    }
                }, 2000);
            }).catch(() => { });
        }, 1500);
    }

    if (oldState.channel && client.db.prepare("SELECT * FROM autoTempChannels WHERE id = ?").get(oldState.channel?.id) && oldState.channel.members.size === 0) {
        const channelId = oldState.channel.id;
        setTimeout(async () => {
            if (!client.db.prepare("SELECT * FROM autoTempChannels WHERE id = ?").get(channelId)) return;
            const ch = oldState.guild.channels.cache.get(channelId);
            if (ch && ch.members.size === 0) {
                client.logs.action(`(${oldState.guild.name}) - ${oldState.member?.user.username}: Deleting a temporary voice channel`);
                client.db.prepare("DELETE FROM autoTempChannels WHERE id = ?").run(channelId);
                ch.delete().catch(() => { });
            } else if (!ch) {
                client.db.prepare("DELETE FROM autoTempChannels WHERE id = ?").run(channelId);
            }
        }, 1000);
    }

};
