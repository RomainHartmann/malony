import { EmbedBuilder, ApplicationCommandType, ApplicationCommandOptionType } from 'discord.js';
import { resolveTarget } from '../utils/members.js';

export default {
    name: 'avatar',
    description: 'View avatar of a user',
    category: 'General',
    type: ApplicationCommandType.User,
    options: [
        {
            name: 'user',
            type: ApplicationCommandOptionType.User,
            description: 'Which user\'s avatar would you like to see?',
            required: false
        }
    ],
    run: async (client, interaction, language) => {

        const { user, member } = resolveTarget(interaction);
        if (!member) return await interaction.editReply({
            embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("utils", language).userNotFound)]
        });

        await interaction.editReply({
            embeds: [
                new EmbedBuilder()
                    .setTitle(client.langs("avatar", language).replace("{user}", user.username))
                    .setColor(client.config.color)
                    .setImage(user.displayAvatarURL({ size: 1024 }))
            ]
        });
    }
};
