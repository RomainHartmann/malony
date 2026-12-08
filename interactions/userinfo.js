import { EmbedBuilder, ApplicationCommandType, ApplicationCommandOptionType } from 'discord.js';
import { resolveTarget } from '../utils/members.js';

const ts = (ms) => Math.floor(ms / 1000);

export default {
    name: 'userinfo',
    description: 'Gives all the information about a user',
    category: 'General',
    type: ApplicationCommandType.User,
    options: [
        {
            name: 'user',
            type: ApplicationCommandOptionType.User,
            description: 'Which user\'s data do you want to see?',
            required: false
        }
    ],
    run: async (client, interaction, language) => {

        const { user, member } = resolveTarget(interaction);
        if (!member) return await interaction.editReply({
            embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("utils", language).userNotFound)]
        });

        const t = client.langs("userinfo", language);
        const roles = member.roles.cache.filter((r) => r.id !== interaction.guild.id);

        await interaction.editReply({
            embeds: [
                new EmbedBuilder()
                    .setThumbnail(user.displayAvatarURL({ size: 1024 }))
                    .setColor(client.config.color)
                    .setTitle(t.user)
                    .setDescription(
                        `**${t.username} :** \`${user.username}\` (${user})\n` +
                        `**ID :** \`${user.id}\`\n` +
                        `**${t.joinedDiscord} :** <t:${ts(user.createdTimestamp)}:f> (<t:${ts(user.createdTimestamp)}:R>)\n\n` +
                        (member.joinedTimestamp ? `**${t.joinedServer} :** <t:${ts(member.joinedTimestamp)}:f> (<t:${ts(member.joinedTimestamp)}:R>)\n` : "") +
                        `**Roles (${roles.size}) :** ${roles.map((r) => `${r}`).slice(0, 10).join(", ")} ${roles.size > 10 ? client.langs("utils", language).others : ""}`
                    )
                    .setFooter({ text: client.user.username, iconURL: client.user.displayAvatarURL() })
                    .setTimestamp()
            ]
        });
    }
};
