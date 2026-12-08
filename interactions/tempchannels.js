import { EmbedBuilder, ApplicationCommandOptionType, ChannelType, PermissionFlagsBits } from 'discord.js';

export default {
    name: 'tempchannels',
    description: 'Set up or edit temporary voice channels',
    category: 'Setup',
    botPermissions: [{ name: "Manage Channels", perm: PermissionFlagsBits.ManageChannels }, { name: "Move Members", perm: PermissionFlagsBits.MoveMembers }],
    memberPermissions: [{ name: "Manage Channels", perm: PermissionFlagsBits.ManageChannels }],
    options: [
        {
            name: 'action',
            description: 'Select an action',
            type: ApplicationCommandOptionType.String,
            required: true,
            choices: [{ name: 'set', value: 'set' }, { name: 'disable', value: 'disable' }]
        }
    ],
    run: async (client, interaction, language) => {

        const guildDb = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(interaction.guild.id);
        const action = interaction.options.getString('action', true);

        if (action === "set") {

            if (!guildDb?.tempchannel || !interaction.guild.channels.cache.get(guildDb?.tempchannel)) {

                const category = await interaction.guild.channels.create({
                    name: "TEMP CHANNELS",
                    type: ChannelType.GuildCategory,
                    reason: "Tempchannels command"
                });
                const channel = await interaction.guild.channels.create({
                    name: client.langs("temp", language).Vname,
                    type: ChannelType.GuildVoice,
                    parent: category.id,
                    reason: "Tempchannels command"
                });

                client.db.prepare("UPDATE guilds SET tempchannel = ? WHERE id = ?").run(channel.id, interaction.guild.id);
                return await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.greencolor).setDescription(client.langs("modules", language).set.replace("{name}", channel))]
                });

            } else {
                return await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(`${client.langs("modules", language).alreadyEnabled} ${interaction.guild.channels.cache.get(guildDb?.tempchannel) ? `<#${guildDb?.tempchannel}>` : ``}`)]
                });
            }

        } else {

            if (guildDb?.tempchannel) {

                client.db.prepare("UPDATE guilds SET tempchannel = ? WHERE id = ?").run(null, interaction.guild.id);
                const channel = interaction.guild.channels.cache.get(guildDb.tempchannel);
                if (channel) {
                    await channel.delete().catch(() => { });
                    if (channel.parentId) {
                        const parent = interaction.guild.channels.cache.get(channel.parentId);
                        if (parent?.name === "TEMP CHANNELS" && parent.children.cache.size === 0) {
                            await parent.delete().catch(() => { });
                        }
                    }
                }
                return await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("modules", language).nowDisabled)]
                });

            }
            return await interaction.editReply({
                embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("modules", language).alreadyDisabled)]
            });
        }
    }
};
