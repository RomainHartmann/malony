import { EmbedBuilder, ApplicationCommandOptionType, PermissionFlagsBits } from 'discord.js';

export default {
    name: 'levels',
    description: 'Set up or disable the level system',
    category: 'Setup',
    memberPermissions: [{ name: "Manage Messages", perm: PermissionFlagsBits.ManageMessages }],
    botPermissions: [{ name: "View Channel", perm: PermissionFlagsBits.ViewChannel }],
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
            if (guildDb?.levels) return await reply(client.config.redcolor, t.alreadyEnabled);
            client.db.prepare("UPDATE guilds SET levels = ? WHERE id = ?").run("1", interaction.guild.id);
            return await reply(client.config.greencolor, t.enabled.replace("{name}", "Levels"));
        }

        if (!guildDb?.levels) return await reply(client.config.redcolor, t.alreadyDisabled);
        client.db.prepare("UPDATE guilds SET levels = ? WHERE id = ?").run(null, interaction.guild.id);
        return await reply(client.config.redcolor, t.nowDisabled);
    }
};
