import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

export default {
    name: 'invite',
    description: 'Invite the bot',
    category: 'General',
    run: async (client, interaction, language) => {

        await interaction.editReply({
            embeds: [new EmbedBuilder().setColor(client.config.color).setDescription(client.langs("invite", language).message)],
            components: [
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setStyle(ButtonStyle.Link)
                        .setLabel(client.langs("invite", language).button)
                        .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&scope=bot+applications.commands&permissions=69005043736`)
                )
            ]
        });
    }
};
