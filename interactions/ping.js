import { EmbedBuilder } from 'discord.js';

export default {
    name: 'ping',
    description: 'View the bot\'s latency',
    category: 'General',
    cooldown: 10,
    run: async (client, interaction, language) => {

        const sent = await interaction.editReply({
            embeds: [new EmbedBuilder().setColor(client.config.color).setTitle('<a:load:869677348264493076>')]
        });

        await interaction.editReply({
            embeds: [
                new EmbedBuilder()
                    .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
                    .setColor(client.config.color)
                    .setDescription(
                        `**${client.langs("ping", language).bot} :** \`${sent.createdTimestamp - interaction.createdTimestamp} ms\`\n` +
                        `**${client.langs("ping", language).api} :** \`${Math.floor(client.ws.ping)} ms\`\n`
                    )
                    .setFooter({ text: client.user.username, iconURL: client.user.displayAvatarURL() })
                    .setTimestamp()
            ]
        });
    }
};
