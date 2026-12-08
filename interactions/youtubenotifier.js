import { EmbedBuilder, ApplicationCommandOptionType, ChannelType, PermissionFlagsBits } from 'discord.js';
import { isChannelId } from '../utils/ytfeed.js';

export default {
    name: 'youtubenotifier',
    description: 'Set up or disable youtube notifier',
    category: 'Setup',
    cooldown: 10,
    botPermissions: [{ name: "Send Messages", perm: PermissionFlagsBits.SendMessages }, { name: "View Channel", perm: PermissionFlagsBits.ViewChannel }],
    memberPermissions: [{ name: "Manage Messages", perm: PermissionFlagsBits.ManageMessages }],
    options: [
        {
            name: 'set',
            description: 'Set up youtube notifier',
            type: ApplicationCommandOptionType.Subcommand,
            options: [
                {
                    name: 'youtube_channel',
                    description: 'Enters a youtube channel',
                    type: ApplicationCommandOptionType.String,
                    required: true
                },
                {
                    name: 'text_channel',
                    description: 'Select a text channel',
                    type: ApplicationCommandOptionType.Channel,
                    channel_types: [ChannelType.GuildText],
                    required: true
                },
                {
                    name: 'mention',
                    description: 'What role do you want him to mention when a video is released?',
                    type: ApplicationCommandOptionType.Role,
                    required: true
                }
            ],
        },
        {
            name: 'disable',
            description: 'Disable youtube notifier',
            type: ApplicationCommandOptionType.Subcommand
        }
    ],
    run: async (client, interaction, language) => {

        const guildDb = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(interaction.guild.id);
        const reply = (color, description) => interaction.editReply({ embeds: [new EmbedBuilder().setColor(color).setDescription(description)] });
        const t = client.langs("ytNotifier", language);
        const m = client.langs("modules", language);

        if (interaction.options.getSubcommand() === 'set') {

            const link = interaction.options.getString('youtube_channel', true);
            const channelId = link.split("/channel/")[1]?.split("/")[0]?.split("?")[0];
            if (!link.includes("youtube.com/channel/") || !isChannelId(channelId)) return await reply(client.config.redcolor, t.invalidLink);

            const txtChannel = interaction.options.getChannel('text_channel', true);
            if (txtChannel.type !== ChannelType.GuildText || txtChannel.guildId !== interaction.guildId) return await reply(client.config.redcolor, t.invalidTxtChannel);
            if (!txtChannel.permissionsFor(interaction.guild.members.me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
                return await reply(client.config.redcolor, t.missingPermissions.replace("{channel}", `${txtChannel}`));
            }

            const role = interaction.options.getRole('mention', true);
            if ((role.id === interaction.guild.id || !role.mentionable) && !interaction.memberPermissions.has(PermissionFlagsBits.MentionEveryone)) {
                return await reply(client.config.redcolor, m.mentionNotAllowed.replace("{role}", `${role}`));
            }

            if (guildDb?.yn_ytChannel) return await reply(client.config.redcolor, m.alreadyEnabled);
            if (!await client.utils.getYoutubeChannel(channelId)) return await reply(client.config.redcolor, t.invalidChannelId);

            client.db.prepare("UPDATE guilds SET yn_ytChannel = ?, yn_txtChannel = ?, yn_roleId = ? WHERE id = ?").run(channelId, txtChannel.id, role.id, interaction.guild.id);
            client.notifier.subscribe(client, channelId);
            client.notifier.start(client);
            return await reply(client.config.greencolor, m.set.replace("{name}", `${txtChannel}`));
        }

        if (!guildDb?.yn_ytChannel) return await reply(client.config.redcolor, m.alreadyDisabled);

        client.db.prepare("UPDATE guilds SET yn_ytChannel = ?, yn_txtChannel = ?, yn_roleId = ? WHERE id = ?").run(null, null, null, interaction.guild.id);
        const guilds = client.db.prepare("SELECT * FROM guilds WHERE yn_ytChannel IS NOT NULL").all();
        if (!guilds.some((r) => r.yn_ytChannel === guildDb.yn_ytChannel)) client.notifier.unsubscribe(client, guildDb.yn_ytChannel);

        return await reply(client.config.redcolor, m.nowDisabled);
    }
};
