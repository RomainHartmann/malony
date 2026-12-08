import { EmbedBuilder, ApplicationCommandOptionType } from 'discord.js';

const mention = (cmd) => {
    if (!cmd.interactionId) return `\`/${cmd.name}\``;
    const sub = cmd.options?.[0]?.type === ApplicationCommandOptionType.Subcommand ? ` ${cmd.options[0].name}` : "";
    return `</${cmd.name}${sub}:${cmd.interactionId}>`;
};

export default {
    name: 'help',
    description: 'View the list of commands',
    category: 'General',
    run: async (client, interaction, language) => {

        const categories = [...new Set(client.interactions.map((cmd) => cmd.category).filter(Boolean))].sort();

        const embed = new EmbedBuilder()
            .setColor(client.config.color)
            .setTitle(client.langs("help", language).title)
            .setDescription(client.langs("help", language).description.replace("{link}", client.config.supportServer.link))
            .setThumbnail(client.user.displayAvatarURL())
            .setFooter({ text: client.user.username, iconURL: client.user.displayAvatarURL() })
            .setTimestamp();

        for (const cat of categories) {
            embed.addFields({
                name: cat,
                value: client.interactions.filter((cmd) => cmd.category === cat && cmd.name).map((cmd) => `${mention(cmd)}: ${cmd.description}`).join("\n")
            });
        }

        await interaction.editReply({ embeds: [embed] });
    }
};
