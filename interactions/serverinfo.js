import { EmbedBuilder } from 'discord.js';
import { fetchMemberCount } from '../utils/members.js';

export default {
    name: 'serverinfo',
    description: 'Gives all the information about the server',
    category: 'General',
    cooldown: 7,
    run: async (client, interaction, language) => {

        const guild = interaction.guild;
        const t = client.langs("serverinfo", language);
        const db = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(guild.id);
        const owner = await client.users.fetch(guild.ownerId).catch(() => null);
        const memberCount = await fetchMemberCount(guild);
        const roles = guild.roles.cache.filter((r) => r.id !== guild.id);

        await interaction.editReply({
            embeds: [
                new EmbedBuilder()
                    .setThumbnail(guild.iconURL())
                    .setColor(client.config.color)
                    .setTitle(t.server)
                    .setDescription(
                        (owner ? `**Owner :** \`${owner.username}\` (${owner})\n` : "") +
                        `**${t.serverName} :** \`${guild.name}\`\n` +
                        `**ID :** \`${guild.id}\`\n` +
                        `**${t.members} :** \`${memberCount}\`\n` +
                        `**Channels :** \`${guild.channels.cache.size}\`\n` +
                        `**${t.commandsUsed} :** \`${db?.commandsUsed ?? 0}\`\n` +
                        `**${t.createdServer} :** <t:${Math.floor(guild.createdTimestamp / 1000)}:R>\n` +
                        `**Roles (${roles.size}) :** ${roles.map((r) => `${r}`).slice(0, 10).join(", ")} ${roles.size > 10 ? client.langs("utils", language).others : ""}`
                    )
                    .setFooter({ text: client.user.username, iconURL: client.user.displayAvatarURL() })
                    .setTimestamp()
            ]
        });
    }
};
