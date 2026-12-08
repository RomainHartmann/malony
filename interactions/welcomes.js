import { EmbedBuilder, ApplicationCommandOptionType, PermissionFlagsBits, GuildSystemChannelFlags } from 'discord.js';

// Welcomes are triggered by Discord's own join message, which needs a visible system channel with join notifications on.
function joinMessagesWork(guild) {
    const channel = guild.systemChannel;
    return !!channel
        && !guild.systemChannelFlags.has(GuildSystemChannelFlags.SuppressJoinNotifications)
        && !!channel.permissionsFor(guild.members.me)?.has(PermissionFlagsBits.ViewChannel);
}

export default {
    name: 'welcomes',
    description: 'Set up or edit welcome channel',
    category: 'Setup',
    botPermissions: [{ name: "Send Messages", perm: PermissionFlagsBits.SendMessages }, { name: "View Channel", perm: PermissionFlagsBits.ViewChannel }],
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
        const reply = (color, description) => interaction.editReply({ embeds: [new EmbedBuilder().setColor(color).setDescription(description)] });
        const t = client.langs("modules", language);

        if (interaction.options.getString('action', true) === "set") {

            if (client.config.welcomeMessages === false) return await reply(client.config.redcolor, client.langs("welcomeUnavailable", language));

            const notice = joinMessagesWork(interaction.guild) ? "" : `\n\n${client.langs("welcomeSetup", language)}`;
            const current = guildDb?.welcomeChannel && interaction.guild.channels.cache.get(guildDb.welcomeChannel);

            if (current) return await reply(client.config.redcolor, `${t.alreadyEnabled} <#${guildDb.welcomeChannel}>${notice}`);

            client.db.prepare("UPDATE guilds SET welcomeChannel = ? WHERE id = ?").run(interaction.channelId, interaction.guild.id);
            return await reply(client.config.greencolor, `${t.set.replace("{name}", interaction.channel)}${notice}`);
        }

        if (!guildDb?.welcomeChannel) return await reply(client.config.redcolor, t.alreadyDisabled);
        client.db.prepare("UPDATE guilds SET welcomeChannel = ? WHERE id = ?").run(null, interaction.guild.id);
        return await reply(client.config.redcolor, t.nowDisabled);
    }
};
