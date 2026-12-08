import { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ComponentType, PermissionFlagsBits } from 'discord.js';

export default {
    name: 'language',
    description: 'Select the language of the bot',
    category: 'General',
    memberPermissions: [{ name: "Administrator", perm: PermissionFlagsBits.Administrator }],
    run: async (client, interaction, language) => {

        const menu = (disabled) => new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('language')
                .setPlaceholder(client.langs("language", language).select)
                .setDisabled(disabled)
                .addOptions([
                    { label: 'English (US)', value: 'en', default: language === 'en' },
                    { label: 'Français', value: 'fr', default: language === 'fr' }
                ])
        );

        const message = await interaction.editReply({
            embeds: [new EmbedBuilder().setColor(client.config.color).setDescription(client.langs("language", language).select)],
            components: [menu(false)]
        });

        const collector = message.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            filter: (i) => i.user.id === interaction.user.id && i.customId === 'language',
            time: 600000,
            max: 1
        });

        collector.on('collect', async (i) => {
            const chosen = i.values[0];
            if (language !== chosen) client.db.prepare("UPDATE guilds SET language = ? WHERE id = ?").run(chosen, interaction.guild.id);
            await i.update({
                embeds: [new EmbedBuilder().setColor(client.config.greencolor).setDescription(client.langs("language", chosen).set)],
                components: []
            }).catch(() => { });
        });

        collector.on('end', (collected, reason) => {
            if (reason !== 'time') return;
            interaction.editReply({ components: [menu(true)] }).catch(() => { });
        });
    }
};
