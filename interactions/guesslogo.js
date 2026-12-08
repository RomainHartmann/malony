import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ComponentType, ChannelType, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { playLogo } from '../utils/guesslogo.js';

export default {
    name: 'guesslogo',
    description: 'Playing to guess the logo',
    category: 'Fun',
    cooldown: 10,
    botPermissions: [{ name: "Manage Threads", perm: PermissionFlagsBits.ManageThreads }, { name: "Create Private Threads", perm: PermissionFlagsBits.CreatePrivateThreads }, { name: "View Channels", perm: PermissionFlagsBits.ViewChannel }, { name: "Send Messages in Threads", perm: PermissionFlagsBits.SendMessagesInThreads }, { name: "Attach Files", perm: PermissionFlagsBits.AttachFiles }],
    run: async (client, interaction, language) => {

        const t = client.langs("guessLogo", language);
        const u = client.langs("utils", language);
        const players = [interaction.user.id];

        const lobbyEmbed = () => new EmbedBuilder()
            .setColor("Grey")
            .setDescription(t.message.replace("{user}", interaction.user))
            .setFooter({ text: `${players.length} ${u.player}${players.length !== 1 ? "s" : ""}` });
        const lobbyRow = (disabled = false) => new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('join').setLabel(u.join).setStyle(ButtonStyle.Primary).setDisabled(disabled),
            new ButtonBuilder().setCustomId('leave').setLabel(u.leave).setStyle(ButtonStyle.Secondary).setDisabled(disabled),
            new ButtonBuilder().setCustomId('start').setLabel(u.start).setStyle(ButtonStyle.Secondary).setDisabled(disabled),
            new ButtonBuilder().setCustomId('cancel').setLabel(u.cancel).setStyle(ButtonStyle.Secondary).setDisabled(disabled)
        );
        const ephemeral = (color, description) => ({ flags: MessageFlags.Ephemeral, embeds: [new EmbedBuilder().setColor(color).setDescription(description)] });

        let thread;
        try {
            if (!interaction.channel?.threads) throw new Error('no threads');
            thread = await interaction.channel.threads.create({
                name: `${t.game} - ${interaction.user.username}`,
                autoArchiveDuration: 1440,
                reason: 'Guess Logo command',
                type: ChannelType.PrivateThread
            });
        } catch {
            return await interaction.editReply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(t.errorThread)], components: [] });
        }
        try {
            await thread.send(t.wait);
            await thread.members.add(interaction.user.id);
        } catch {
            await thread.delete().catch(() => { });
            return await interaction.editReply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(t.errorThread)], components: [] });
        }

        const message = await interaction.editReply({ embeds: [lobbyEmbed()], components: [lobbyRow()] });
        const collector = message.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });
        let started = false;

        collector.on('collect', async (button) => {
            const isHost = button.user.id === interaction.user.id;

            if (button.customId === 'join') {
                if (players.includes(button.user.id)) return button.reply(ephemeral(client.config.redcolor, t.alreadyJoined)).catch(() => { });
                const ok = await thread.members.add(button.user.id).then(() => true, () => false);
                if (!ok) return button.reply(ephemeral(client.config.redcolor, t.threadNotExist)).catch(() => { });
                players.push(button.user.id);
                await button.update({ embeds: [lobbyEmbed()] }).catch(() => { });
                return button.followUp(ephemeral(client.config.color, t.info.replace("{thread}", thread))).catch(() => { });
            }

            if (button.customId === 'leave') {
                if (isHost) return button.reply(ephemeral(client.config.redcolor, t.hostLeave)).catch(() => { });
                if (!players.includes(button.user.id)) return button.reply(ephemeral(client.config.redcolor, t.notJoined)).catch(() => { });
                await thread.members.remove(button.user.id).catch(() => { });
                players.splice(players.indexOf(button.user.id), 1);
                await button.update({ embeds: [lobbyEmbed()] }).catch(() => { });
                return button.followUp(ephemeral(client.config.redcolor, t.leave)).catch(() => { });
            }

            if (!isHost) return button.reply(ephemeral(client.config.redcolor, t.cant)).catch(() => { });

            if (button.customId === 'cancel') {
                started = true;
                collector.stop('cancel');
                await button.update({ embeds: [new EmbedBuilder().setColor("#FFDA83").setDescription(u.cmdCancel)], components: [] }).catch(() => { });
                return thread.delete().catch(() => { });
            }

            if (players.length < 2) return button.reply(ephemeral(client.config.redcolor, t.notEnoughPlayers)).catch(() => { });
            if (!client.channels.cache.get(thread.id)) {
                started = true;
                collector.stop('thread');
                return button.update({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(t.threadNotExist)], components: [] }).catch(() => { });
            }

            const roundsId = `guesslogo-rounds:${message.id}`;
            const picker = await button.reply({
                flags: MessageFlags.Ephemeral,
                embeds: [new EmbedBuilder().setColor(client.config.color).setDescription(t.rounds)],
                components: [new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId(roundsId)
                        .setPlaceholder(t.select)
                        .addOptions(['5', '10', '25', '50'].map((v) => ({ label: v, value: v })))
                )]
            }).then(() => true, () => false);
            if (!picker) return;

            const select = await button.channel.awaitMessageComponent({
                componentType: ComponentType.StringSelect,
                time: 60000,
                filter: (i) => i.customId === roundsId && i.user.id === interaction.user.id
            }).catch(() => null);
            if (!select) return;
            if (collector.ended) return select.reply(ephemeral(client.config.redcolor, t.tooLong)).catch(() => { });

            started = true;
            collector.stop('start');
            const rounds = Number(select.values[0]);
            await select.update({ embeds: [new EmbedBuilder().setColor(client.config.color).setDescription(t.info.replace("{thread}", thread))], components: [] }).catch(() => { });
            await message.edit({ embeds: [new EmbedBuilder().setColor(client.config.color).setDescription(t.ingame)], components: [] }).catch(() => { });

            const starting = await thread.send({ embeds: [new EmbedBuilder().setColor(client.config.color).setDescription(t.starting)] }).catch(() => null);
            await sleep(5000);
            await starting?.delete().catch(() => { });
            await playLogo(client, language, thread, message, rounds).catch((e) => client.logs.error(e));
        });

        collector.on('end', async () => {
            if (started) return;
            await thread.delete().catch(() => { });
            await interaction.editReply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(t.tooLong)], components: [lobbyRow(true)] }).catch(() => { });
        });
    }
};
