import { EmbedBuilder, escapeMarkdown } from 'discord.js';

export default async (client, guild) => {

    client.logs.client(`New guild: ${guild.name} (id: ${guild.id} | members: ${guild.memberCount})`);
    if (!guild || guild.available === false) return;

    if (!client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(guild.id)) {
        client.db.prepare("INSERT OR REPLACE INTO guilds (id, name, language, commandsUsed, tempchannel, levels, blockLinks, yn_ytChannel, yn_txtChannel, yn_roleId, welcomeChannel, rpsDaily, rpsLeaderboardUser, rpsLeaderboardBot, rpsPing) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);").run(guild.id, guild.name, client.config.defaultLanguage, 0, null, null, null, null, null, null, null, null, 0, 0, null);
        client.logs.db(`Adding guild ${guild.name} (${guild.id}) to database.`);
    }

    const logChannel = client.channels.cache.get(client.config.channelsOwner.channelLogsEvents);
    if (logChannel) logChannel.send({
        embeds: [
            new EmbedBuilder()
                .setColor("Grey")
                .setTitle("Guild create")
                .setDescription(`${escapeMarkdown(guild.name)} (${guild.memberCount} members)`)
                .setFooter({ text: `${guild.id} | ${client.guilds.cache.size}th server` })
                .setThumbnail(guild.iconURL())
        ]
    }).catch(() => { });

    const helpCmd = client.interactions.get("help");
    const guildChannel = guild.channels.cache.filter(c => c.type === 0).find(x => x.position === 0);
    if (guildChannel) guildChannel.send({
        embeds: [
            new EmbedBuilder()
                .setAuthor({ name: client.user.username, iconURL: client.user.displayAvatarURL() })
                .setTitle("Hey <a:hey:928729890595946507> !")
                .setDescription(`My prefix is \`/\`\nTo view the list of commands ${helpCmd?.interactionId ? `</help:${helpCmd.interactionId}>` : "`/help`"}`)
                .setThumbnail(client.user.displayAvatarURL())
                .setColor(client.config.color)
        ]
    }).catch(() => { });

};
