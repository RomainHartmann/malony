import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

export default {
    name: 'support',
    description: 'Join the support server',
    category: 'General',
    run: async (client, interaction, language) => {

        await interaction.editReply({
            embeds: [new EmbedBuilder().setColor(client.config.color).setDescription(client.langs("support", language).message)],
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setStyle(ButtonStyle.Link)
                        .setLabel(client.langs("support", language).button)
                        .setURL(client.config.supportServer.link)
                )
            ]
        });
    }
};
