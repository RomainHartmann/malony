import { EmbedBuilder, version as djsVersion } from 'discord.js';
import pkg from '../package.json' with { type: 'json' };

export default {
    name: 'stats',
    description: 'View the bot stats',
    category: 'General',
    cooldown: 10,
    run: async (client, interaction, language) => {

        const t = client.langs("stats", language);
        await interaction.editReply({
            embeds: [
                new EmbedBuilder()
                    .setColor(client.config.color)
                    .setTitle('Stats')
                    .setFooter({ text: `${client.user.username} v${pkg.version}`, iconURL: client.user.displayAvatarURL({ forceStatic: true }) })
                    .addFields(
                        { name: `${t.servers} :`, value: client.guilds.cache.size.toString(), inline: true },
                        { name: `${t.users} :`, value: client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0).toString(), inline: true },
                        { name: `${t.commands} :`, value: client.interactions.size.toString(), inline: true },
                        { name: 'node.js :', value: process.version, inline: true },
                        { name: 'discord.js :', value: djsVersion, inline: true },
                        { name: 'Uptime :', value: client.utils.duration(client, language, process.uptime() * 1000), inline: true }
                    )
            ]
        });
    }
};
