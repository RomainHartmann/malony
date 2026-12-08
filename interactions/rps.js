import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags } from 'discord.js';

const EMOJIS = { rock: "🪨", paper: "📰", scissors: "✂️" };
const BEATS = { "🪨": "✂️", "✂️": "📰", "📰": "🪨" };

export default {
    name: 'rps',
    description: 'Playing Rock paper scissors',
    category: 'Fun',
    run: async (client, interaction, language) => {

        const intro = () => new EmbedBuilder()
            .setColor(client.config.color)
            .setTitle(client.langs("rps", language).title)
            .setDescription(client.langs("rps", language).description)
            .setTimestamp();
        const row = (disabled) => new ActionRowBuilder().addComponents(
            ...Object.entries(EMOJIS).map(([id, emoji]) => new ButtonBuilder().setCustomId(id).setEmoji(emoji).setStyle(ButtonStyle.Secondary).setDisabled(disabled))
        );

        const message = await interaction.editReply({ embeds: [intro()], components: [row(false)] });
        const collector = message.createMessageComponentCollector({ componentType: ComponentType.Button, time: 180000 });

        collector.on('collect', async (b) => {
            if (b.user.id !== interaction.user.id) {
                return b.reply({
                    flags: MessageFlags.Ephemeral,
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("guessLogo", language).cant)]
                }).catch(() => { });
            }
            collector.stop('played');

            const userEmoji = EMOJIS[b.customId];
            const botEmoji = Object.values(EMOJIS)[Math.floor(Math.random() * 3)];
            const embed = new EmbedBuilder()
                .setColor(client.config.color)
                .setTitle(client.langs("rps", language).title)
                .addFields({ name: client.langs("rps", language).yourChoice, value: userEmoji }, { name: client.langs("rps", language).botChoice, value: botEmoji });

            if (BEATS[botEmoji] === userEmoji) embed.setFooter({ text: client.langs("utils", language).lose });
            else if (botEmoji === userEmoji) embed.setFooter({ text: client.langs("utils", language).equality });
            else embed.setFooter({ text: client.langs("utils", language).win });

            await b.update({ embeds: [embed], components: [] }).catch(() => { });
        });

        collector.on('end', (_, reason) => {
            if (reason !== "time") return;
            interaction.editReply({ embeds: [intro()], components: [row(true)] }).catch(() => { });
        });
    }
};
