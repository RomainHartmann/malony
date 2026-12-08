import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { LUCK_TIERS, ensureLuckRoles } from '../utils/luck.js';

export default {
    name: 'luck',
    cooldown: 900,
    botPermissions: [{ name: "Manage Roles", perm: PermissionFlagsBits.ManageRoles }],
    run: async (client, message, args, language) => {

        const guild = message.guild;
        const userId = message.author.id;
        const key = `${userId}:${guild.id}`;

        let roles;
        try {
            roles = await ensureLuckRoles(guild);
        } catch {
            client.cooldowns.get('luck')?.delete(key);
            return message.reply({
                embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("luck", language).noPerms)]
            }).catch(() => { });
        }

        const db = client.db.prepare("SELECT * FROM members WHERE guildId = ? AND id = ?").get(guild.id, userId);
        const level = db?.levelLuckCommand || 0;

        const me = guild.members.me;
        if (me && (me.roles.highest.rawPosition < roles[0].rawPosition || (roles[level] && me.roles.highest.rawPosition < roles[level].rawPosition))) {
            client.cooldowns.get('luck')?.delete(key);
            return message.reply({
                embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("luck", language).noPerms)]
            }).catch(() => { });
        }

        client.db.prepare("UPDATE members SET usingLuckCommand = usingLuckCommand + 1 WHERE guildId = ? AND id = ?").run(guild.id, userId);

        const tier = LUCK_TIERS[level] ?? LUCK_TIERS[2];
        const number1 = Math.floor(Math.random() * tier.slice) + 1;
        const number2 = Math.floor(Math.random() * tier.slice) + 1;

        const titleText = client.langs("luck", language).title;
        const finalDescription = (level >= 3 ? client.langs("luck", language).description2 : client.langs("luck", language).description)
            .replace("{number1}", number1).replace("{number2}", number2).replace("{role}", tier.role.name);

        const buildEmbed = (description) => new EmbedBuilder().setColor("Grey").setAuthor({ name: titleText }).setDescription(description);

        let msg = await message.reply({ embeds: [buildEmbed("🎲")] }).catch(() => null);
        if (!msg) return;
        await sleep(600);
        await msg.edit({ embeds: [buildEmbed("🎲 🎲")] }).catch(() => { });
        await sleep(600);
        await msg.edit({ embeds: [buildEmbed("🎲 🎲 🎲")] }).catch(() => { });
        await sleep(600);
        await msg.edit({ embeds: [buildEmbed(finalDescription)] }).catch(() => { });

        if (number1 === number2) {
            client.logs.action(`(${guild.name}) - ${message.author.username}: Win luck 🎉`);
            await message.member.roles.add(roles[level] ?? roles[0]);
            client.db.prepare("UPDATE members SET levelLuckCommand = ? WHERE guildId = ? AND id = ?").run(level + 1, guild.id, userId);
            await msg.edit({ content: `🎉` }).catch(() => { });
        }
    }
};
