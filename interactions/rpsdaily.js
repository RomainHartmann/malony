import { EmbedBuilder, ApplicationCommandOptionType, PermissionFlagsBits } from 'discord.js';
import { rpsDaily } from '../utils/utilities.js';

export const hour = 22;

export default {
    name: 'rpsdaily',
    description: 'Playing Rock paper scissors daily',
    category: 'Setup',
    cooldown: 10,
    botPermissions: [{ name: "Send Messages", perm: PermissionFlagsBits.SendMessages }, { name: "View Channel", perm: PermissionFlagsBits.ViewChannel }],
    memberPermissions: [{ name: "Manage Messages", perm: PermissionFlagsBits.ManageMessages }],
    options: [
        {
            name: 'set',
            description: 'Set up rps daily',
            type: ApplicationCommandOptionType.Subcommand,
            options: [
                {
                    name: 'mention',
                    description: 'Do you want the bot to ping a role every day?',
                    type: ApplicationCommandOptionType.Role,
                    required: false
                }
            ],
        },
        {
            name: 'disable',
            description: 'Disable rps daily',
            type: ApplicationCommandOptionType.Subcommand
        }
    ],
    run: async (client, interaction, language) => {

        const guildDb = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(interaction.guild.id);

        if (interaction.options.getSubcommand() === "set") {

            if (!guildDb?.rpsDaily || !interaction.guild.channels.cache.get(guildDb?.rpsDaily)) {

                const mentionRole = interaction.options.getRole('mention');
                if (mentionRole && (mentionRole.id === interaction.guild.id || !mentionRole.mentionable) && !interaction.memberPermissions.has(PermissionFlagsBits.MentionEveryone)) {
                    return await interaction.editReply({
                        embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("modules", language).mentionNotAllowed.replace("{role}", `${mentionRole}`))]
                    });
                }
                client.db.prepare("UPDATE guilds SET rpsPing = ? WHERE id = ?").run(mentionRole?.id ?? null, interaction.guild.id);
                client.db.prepare("UPDATE guilds SET rpsDaily = ? WHERE id = ?").run(interaction.channelId, interaction.guild.id);

                await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.greencolor).setDescription(client.langs("modules", language).set.replace("{name}", interaction.channel))]
                });
                await rpsDaily(client, { id: interaction.guild.id, name: interaction.guild.name }, interaction.channel, hour);

            } else {
                return await interaction.editReply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(`${client.langs("modules", language).alreadyEnabled} ${interaction.guild.channels.cache.get(guildDb?.rpsDaily) ? `<#${guildDb?.rpsDaily}>` : ``}`)]
                });
            }

        } else {

            if (guildDb?.rpsDaily) {

                if (guildDb?.rpsPing) client.db.prepare("UPDATE guilds SET rpsPing = ? WHERE id = ?").run(null, interaction.guild.id);
                if (guildDb?.rpsLeaderboardUser) client.db.prepare("UPDATE guilds SET rpsLeaderboardUser = ? WHERE id = ?").run(0, interaction.guild.id);
                if (guildDb?.rpsLeaderboardBot) client.db.prepare("UPDATE guilds SET rpsLeaderboardBot = ? WHERE id = ?").run(0, interaction.guild.id);
                client.autoReconnect.prepare("DELETE FROM autoReconnect WHERE id = ?").run(interaction.guild.id);
                client.db.prepare("UPDATE guilds SET rpsDaily = ? WHERE id = ?").run(null, interaction.guild.id);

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
