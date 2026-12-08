import { EmbedBuilder, ApplicationCommandOptionType, PermissionFlagsBits } from 'discord.js';

export default {
    name: 'clear',
    description: 'Delete a specific amount of messages',
    category: 'Moderation',
    memberPermissions: [{ name: "Manage Messages", perm: PermissionFlagsBits.ManageMessages }],
    botPermissions: [
        { name: "Manage Messages", perm: PermissionFlagsBits.ManageMessages },
        { name: "View Channels", perm: PermissionFlagsBits.ViewChannel },
        { name: "Read Message History", perm: PermissionFlagsBits.ReadMessageHistory }
    ],
    options: [
        {
            name: 'number',
            description: 'The number of messages to delete',
            type: ApplicationCommandOptionType.Integer,
            min_value: 1,
            max_value: 100,
            required: true
        }
    ],
    run: async (client, interaction, language) => {

        const number = Math.max(1, Math.min(interaction.options.getInteger('number', true), 100));
        const t = client.langs("clear", language);

        try {
            const messages = await interaction.channel.messages.fetch({ limit: number, before: interaction.id });
            const deleted = await interaction.channel.bulkDelete(messages, true);
            const n = deleted.size;
            await interaction.editReply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(client.config.greencolor)
                        .setDescription(`${t.message.replace("{number}", n).replace("{s}", n !== 1 ? "s" : "")}${n !== number ? `, ${t.information.toLowerCase()}` : ""}`)
                ]
            });
        } catch {
            await interaction.editReply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(t.error)] }).catch(() => { });
        }
    }
};
