import { EmbedBuilder } from 'discord.js';
import { setTimeout as sleep } from 'node:timers/promises';

const SLOTS = ["🍇", "🍋", "🍐", "🍊", "🍒"];
const pick = () => SLOTS[Math.floor(Math.random() * SLOTS.length)];

export default {
    name: 'slots',
    description: 'Playing slot machines',
    category: 'Fun',
    run: async (client, interaction, language) => {

        const [slot1, slot2, slot3] = [pick(), pick(), pick()];
        const embed = new EmbedBuilder()
            .setColor("Yellow")
            .setAuthor({ name: `🎰 ${client.langs("slots", language)}` })
            .setDescription("🔄|🔄|🔄");

        await interaction.editReply({ embeds: [embed] });
        await sleep(1000);

        const won = slot1 === slot2 && slot2 === slot3;
        embed.setDescription(`${slot1}|${slot2}|${slot3}`)
            .setFooter({ text: `${interaction.user.username} ${won ? client.langs("utils", language).win : client.langs("utils", language).lose}` });
        await interaction.editReply({ embeds: [embed] });
    }
};
