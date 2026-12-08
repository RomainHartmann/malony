import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, ApplicationCommandOptionType } from 'discord.js';
import { setTimeout as sleep } from 'node:timers/promises';

export default {
    name: 'first',
    description: 'The first one to press wins!',
    category: 'Fun',
    options: [
        {
            name: 'opponent',
            type: ApplicationCommandOptionType.User,
            description: 'Choose your opponent',
            required: true
        }
    ],
    run: async (client, interaction, language) => {

        const opponent = interaction.options.getUser('opponent', true);
        const error = (text) => interaction.editReply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(text)] });

        if (opponent.id === interaction.user.id) return await error(client.langs("first", language).notYou);
        if (opponent.bot) return await error(client.langs("first", language).notBot);
        if (!interaction.options.getMember('opponent')) return await error(client.langs("utils", language).userNotFound);

        const shootRow = (disabled) => new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('shoot').setLabel(client.langs("first", language).button).setStyle(ButtonStyle.Secondary).setDisabled(disabled)
        );
        const noAnswer = () => interaction.editReply({
            embeds: [new EmbedBuilder().setDescription(client.langs("first", language).noAnswer).setColor(client.config.redcolor)],
            components: []
        }).catch(() => { });

        const msg = await interaction.editReply({
            embeds: [new EmbedBuilder().setDescription(client.langs("first", language).request.replace("{opponent}", opponent).replace("{user}", interaction.user)).setColor("Grey")],
            components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('yes').setLabel(client.langs("utils", language).yes).setStyle(ButtonStyle.Success)
            )]
        });

        const accept = await msg.awaitMessageComponent({
            componentType: ComponentType.Button,
            time: 180000,
            filter: (i) => i.customId === 'yes' && i.user.id === opponent.id
        }).catch(() => null);
        if (!accept) return await noAnswer();

        const embed = new EmbedBuilder().setColor("Aqua");
        await accept.update({ embeds: [embed.setTitle("3")], components: [shootRow(true)] }).catch(() => { });
        await sleep(1000);
        await interaction.editReply({ embeds: [embed.setTitle("2")] }).catch(() => { });
        await sleep(1000);
        await interaction.editReply({ embeds: [embed.setTitle("1")] }).catch(() => { });
        await sleep(1000);
        await interaction.editReply({ embeds: [embed.setTitle("GO!")], components: [shootRow(false)] }).catch(() => { });

        const winner = await msg.awaitMessageComponent({
            componentType: ComponentType.Button,
            time: 60000,
            filter: (i) => i.customId === 'shoot' && (i.user.id === interaction.user.id || i.user.id === opponent.id)
        }).catch(() => null);
        if (!winner) return await noAnswer();

        await winner.update({
            embeds: [new EmbedBuilder().setDescription(client.langs("first", language).win.replace("{user}", winner.user)).setColor("Aqua")],
            components: []
        }).catch(() => { });
    }
};
