import { EmbedBuilder, ApplicationCommandOptionType, PermissionFlagsBits, escapeMarkdown } from 'discord.js';
import { displayName } from '../utils/members.js';
import { removeDuplicates } from '../utils/utilities.js';

export default {
    name: 'leaderboard',
    description: 'View the ranking of the most active users',
    category: 'General',
    options: [
        {
            name: 'luck',
            description: 'Ranking of the 5 most active users with the luck command in this guild or in all guilds',
            type: ApplicationCommandOptionType.Subcommand,
            options: [
                {
                    name: 'filter',
                    description: 'Select a filter',
                    type: ApplicationCommandOptionType.String,
                    required: true,
                    choices: [{ name: 'guild', value: 'guild' }, { name: 'global', value: 'global' }]
                }
            ],
        },
        {
            name: 'levels',
            description: 'Ranking of the 7 most active users in this guild',
            type: ApplicationCommandOptionType.Subcommand
        }
    ],
    run: async (client, interaction, language) => {

        const u = client.langs("utils", language);
        const t = client.langs("leaderboard", language);
        const noData = () => interaction.editReply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(u.noData)] });
        const attempts = (r) => `${r.usingLuckCommand} ${u.attempt}${r.usingLuckCommand >= 2 ? "s" : ""}`;
        const plural = (n) => `\`${n}\` message${n >= 2 ? "s" : ""}`;

        await interaction.editReply({ embeds: [new EmbedBuilder().setColor("Grey").setDescription(t.loading)] });

        const render = async ({ rows, size, author, title, line, total }) => {
            const ranked = rows.findIndex((r) => r.id === interaction.user.id) + 1;
            const top = rows.slice(0, size);
            if (!top[0]?.id) return await noData();
            const names = await Promise.all(top.map((r) => displayName(client, r).then(escapeMarkdown)));
            const embed = new EmbedBuilder()
                .setColor(client.config.color)
                .setAuthor({ name: author })
                .setTitle(title(top[0], names[0]))
                .setDescription(top.slice(1).map((r, i) => line(r, i + 2, names[i + 1])).join("\n") || "No data")
                .setThumbnail(client.user.displayAvatarURL());
            if (ranked > size) embed.setFooter({ text: `${interaction.user.username}: ${ranked}/${total}` });
            return await interaction.editReply({ embeds: [embed] });
        };

        const byLuck = (a, b) => b.levelLuckCommand - a.levelLuckCommand || a.usingLuckCommand - b.usingLuckCommand;

        if (interaction.options.getSubcommand() === 'luck') {

            if (interaction.options.getString('filter', true) === 'global') {
                const rows = removeDuplicates(client.db.prepare('SELECT * FROM members').all().sort(byLuck), 2);
                if (rows.length === 0) return await noData();
                return await render({
                    rows, size: 5, total: rows.length,
                    author: t.titleLuckGlobal,
                    title: (r, name) => `🎉 #1 ${name} - ${r.guildName}\nlevel ${r.levelLuckCommand} (${attempts(r)})`,
                    line: (r, rank, name) => interaction.guild.id === r.guildId
                        ? `**#${rank}** <@${r.id}>\n > level \`${r.levelLuckCommand}\` (${attempts(r)})`
                        : `**#${rank} ${name}** (${u.server}: ${escapeMarkdown(r.guildName ?? "")})\n > level \`${r.levelLuckCommand}\` (${attempts(r)})`
                });
            }

            const rows = client.db.prepare('SELECT * FROM members WHERE guildId = ?').all(interaction.guild.id).sort(byLuck);
            if (rows.length <= 1) return await noData();
            return await render({
                rows, size: 5, total: rows.length,
                author: t.titleLuckGuild,
                title: (r, name) => `🎉 #1 ${name}\nlevel ${r.levelLuckCommand} (${attempts(r)})`,
                line: (r, rank) => `**#${rank}** <@${r.id}>\n > level \`${r.levelLuckCommand}\` (${attempts(r)})`
            });
        }

        const guild = client.db.prepare('SELECT * FROM guilds WHERE id = ?').get(interaction.guild.id);
        if (!guild?.levels) {
            const levelsId = client.interactions.get("levels")?.interactionId;
            const howTo = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)
                ? `\n${t.howToEnableLevels.replace("{/levels}", levelsId ? `</levels:${levelsId}>` : "`/levels`")}`
                : "";
            return await interaction.editReply({
                embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(`${client.langs("modules", language).disabled}${howTo}`)]
            });
        }

        const rows = client.db.prepare('SELECT * FROM members WHERE guildId = ?').all(interaction.guild.id).sort((a, b) => b.messages - a.messages);
        if (rows.length === 0) return await noData();
        return await render({
            rows, size: 7, total: rows.length,
            author: t.titleLevels,
            title: (r, name) => `🎉 #1 ${name} - ${r.messages} message${r.messages >= 2 ? "s" : ""}`,
            line: (r, rank) => `**#${rank}** <@${r.id}>\n > ${plural(r.messages)}`
        });
    }
};
