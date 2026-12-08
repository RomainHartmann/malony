import { EmbedBuilder, ApplicationCommandOptionType, PermissionFlagsBits } from 'discord.js';
import { enableBlockLinks, disableBlockLinks } from '../utils/automod.js';

export default {
    name: 'blocklinks',
    description: 'Set up or disable link blocking for users',
    category: 'Setup',
    cooldown: 5,
    memberPermissions: [{ name: "Manage Server", perm: PermissionFlagsBits.ManageGuild }],
    botPermissions: [{ name: "Manage Messages", perm: PermissionFlagsBits.ManageMessages }],
    options: [
        {
            name: 'action',
            description: 'Select an action',
            type: ApplicationCommandOptionType.String,
            required: true,
            choices: [{ name: 'set', value: 'set' }, { name: 'disable', value: 'disable' }]
        },
        {
            name: 'type',
            description: 'Select a type',
            type: ApplicationCommandOptionType.String,
            required: false,
            choices: [{ name: 'discord', value: 'discord' }, { name: 'all', value: 'all' }]
        }
    ],
    run: async (client, interaction, language) => {

        const guildDb = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(interaction.guild.id);
        const type = interaction.options.getString('type') || "all";

        if (interaction.options.getString('action') === "set") {

            if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageGuild)) {
                return await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("blockLinks", language).needManageGuild)]
                });
            }

            if (!['discord', 'all'].includes(type)) return await interaction.editReply({
                embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("error", language).replace("{link}", client.config.supportServer.link))]
            });

            const ok = await enableBlockLinks(client, interaction.guild, type, language);
            if (!ok) {
                return await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("blockLinks", language).automodFailed)]
                });
            }

            client.db.prepare("UPDATE guilds SET blockLinks = ? WHERE id = ?").run(type, interaction.guild.id);
            return await interaction.editReply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(client.config.greencolor)
                        .setDescription(`${client.langs("modules", language).enabled.replace("{name}", `Block links (${type})`)}\n${client.langs("blockLinks", language).exemptInfo}`)
                ]
            });

        } else {

            if (guildDb?.blockLinks === null || guildDb?.blockLinks === undefined) {
                return await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("modules", language).alreadyDisabled)]
                });
            }

            const removed = await disableBlockLinks(interaction.guild);
            client.db.prepare("UPDATE guilds SET blockLinks = ? WHERE id = ?").run(null, interaction.guild.id);

            const description = client.langs("modules", language).nowDisabled + (removed ? '' : `\n${client.langs("blockLinks", language).removeRuleByHand}`);
            return await interaction.editReply({
                embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(description)]
            });
        }
    }
};
