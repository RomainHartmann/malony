import { EmbedBuilder, MessageFlags, ApplicationCommandType, ButtonStyle, ButtonBuilder, ActionRowBuilder } from 'discord.js';

export default async (client, interaction) => {
    let language = client.config.defaultLanguage;
    try {

        if (interaction.isChatInputCommand() || interaction.isUserContextMenuCommand()) {

            if (!interaction.guild) {
                return interaction.reply({
                    content: "You can only use the commands in a guild!",
                    flags: MessageFlags.Ephemeral
                }).catch(() => { });
            }

            const cmd = (() => {
                const name = interaction.commandName.toLowerCase();
                const c = client.interactions.get(name);
                if (!c) return null;
                if (interaction.isChatInputCommand() && c.description) return c;
                if (interaction.isUserContextMenuCommand() && c.type === ApplicationCommandType.User) return c;
                return null;
            })();

            if (!cmd) {
                return interaction.reply({
                    embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("error", language).replace("{link}", client.config.supportServer.link))],
                    flags: MessageFlags.Ephemeral
                }).catch(() => { });
            }

            if (!interaction.appPermissions.has(0x4000n)) return interaction.reply(client.langs("permissions", language).bot.replace("{perm}", "embed links")).catch(() => { });
            if (!interaction.appPermissions.has(0x40000000n)) return interaction.reply(client.langs("permissions", language).bot.replace("{perm}", "use external emojis")).catch(() => { });

            let guildData = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(interaction.guild.id);
            if (!guildData) {
                client.db.prepare("INSERT OR REPLACE INTO guilds (id, name, language, commandsUsed, tempchannel, levels, blockLinks, yn_ytChannel, yn_txtChannel, yn_roleId, welcomeChannel, rpsDaily, rpsLeaderboardUser, rpsLeaderboardBot, rpsPing) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);").run(interaction.guild.id, interaction.guild.name, client.config.defaultLanguage, 0, null, null, null, null, null, null, null, null, 0, 0, null);
                guildData = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(interaction.guild.id);
            }
            if (guildData?.language) language = guildData.language;

            if (cmd.memberPermissions && cmd.memberPermissions.length > 0) {
                const missing = cmd.memberPermissions.filter((r) => !interaction.memberPermissions.has(r.perm));
                if (missing.length) {
                    return interaction.reply({
                        embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("permissions", language).member.replace("{perm}", missing.map((r) => r.name).join(", ")))],
                        flags: MessageFlags.Ephemeral
                    }).catch(() => { });
                }
            }

            if (cmd.botPermissions && cmd.botPermissions.length > 0) {
                const missing = cmd.botPermissions.filter((r) => {
                    const me = interaction.guild.members.me;
                    if (me && !me.permissions.has(r.perm)) return true;
                    if (!interaction.appPermissions.has(r.perm)) return true;
                    return false;
                });
                if (missing.length) {
                    return interaction.reply({
                        embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("permissions", language).bot.replace("{perm}", missing.map((r) => r.name).join(", ")))]
                    }).catch(() => { });
                }
            }

            if (interaction.guild.id !== client.config.devServerId) {
                if (!client.cooldowns.has(cmd.name)) client.cooldowns.set(cmd.name, new Map());
                const now = Date.now();
                const timestamps = client.cooldowns.get(cmd.name);
                const cooldownAmount = (cmd.cooldown || 3) * 1000;
                const key = `${interaction.user.id}:${interaction.guild.id}`;
                if (timestamps.has(key)) {
                    const expirationTime = timestamps.get(key) + cooldownAmount;
                    if (now < expirationTime) {
                        const timeLeft = (expirationTime - now) / 1000;
                        const cmd2 = client.interactions.get(cmd.name);
                        return interaction.reply({
                            embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(
                                client.langs("cooldown", language).replace("{user}", interaction.user).replace(" {time}", timeLeft.toFixed(1) >= 2 ? (timeLeft.toFixed(1) > 60 ? ` ${client.langs("utils", language).environ} ${(Math.floor(timeLeft.toFixed(1) / 60) + 1).toString().split(".")[0]} ${client.langs("utils", language).minute}${(Math.floor(timeLeft.toFixed(1) / 60) + 1) >= 2 ? "s" : ""}` : ` ${timeLeft.toFixed(1).toString().split(".")[0]} ${client.langs("utils", language).second}${timeLeft.toFixed(1) !== 1 ? "s" : ""}`) : "").replace("{cmd}", cmd2 ? `${cmd2.interactionId ? `</${cmd2.name}${cmd2?.options && cmd2?.options[0]?.type == 1 ? ` ${cmd2?.options[0].name}` : ""}:${cmd2.interactionId}>` : `\`/${cmd.name}\``}` : `\`/${cmd.name}\``)
                            )],
                            flags: MessageFlags.Ephemeral
                        }).catch(() => { });
                    }
                }
                timestamps.set(key, now);
                const storedTimestamp = now;
                setTimeout(() => { if (timestamps.get(key) === storedTimestamp) timestamps.delete(key); }, cooldownAmount);
            }

            let deferred = false;
            await interaction.deferReply().catch(() => { deferred = false; return; });
            deferred = true;
            if (!deferred) return;

            client.db.prepare("UPDATE guilds SET name = ?, commandsUsed = commandsUsed + 1 WHERE id = ?").run(interaction.guild.name, interaction.guild.id);

            const memberData = client.db.prepare("SELECT * FROM members WHERE guildId = ? AND id = ?").get(interaction.guild.id, interaction.user.id);
            if (!memberData) client.db.prepare("INSERT OR REPLACE INTO members (id, username, guildId, guildName, usingLuckCommand, levelLuckCommand, messages) VALUES (?, ?, ?, ?, ?, ?, ?);").run(interaction.user.id, interaction.user.username, interaction.guild.id, interaction.guild.name, 0, 0, 0);
            else if (memberData.username !== interaction.user.username || memberData.guildName !== interaction.guild.name) client.db.prepare("UPDATE members SET username = ?, guildName = ? WHERE guildId = ? AND id = ?").run(interaction.user.username, interaction.guild.name, interaction.guild.id, interaction.user.id);

            try {
                await cmd.run(client, interaction, language);
                const group = interaction.isChatInputCommand() ? interaction.options.getSubcommandGroup(false) : null;
                const subcommand = interaction.isChatInputCommand() ? interaction.options.getSubcommand(false) : null;
                client.logs.cmd(`(${interaction.guild.name}) - ${interaction.user.username}: /${cmd.name}${group ? ` ${group}` : ''}${subcommand ? ` ${subcommand}` : ''}`);
            } catch (e) {
                const embed = new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("error", language).replace("{link}", client.config.supportServer.link));
                interaction.editReply({ embeds: [embed] }).catch(() => {
                    interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }).catch(() => { });
                });
                throw e;
            }

        } else if (interaction.isButton()) {
            const buttonId = interaction.customId;
            if (buttonId === 'rockDaily' || buttonId === 'paperDaily' || buttonId === 'scissorsDaily') {
                let guildData = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(interaction.guildId);
                if (guildData?.language) language = guildData.language;

                const db = client.autoReconnect.prepare("SELECT * FROM autoReconnect WHERE id = ?").get(interaction.guildId);
                if (!db || db.message !== interaction.message.id) {
                    return interaction.reply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("rpsDaily", language).wrongMessage)], flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                const choices = { rock: "🪨", paper: "📰", scissors: "✂️" };

                let users = [];
                try { const v = JSON.parse(db.usersVotes); if (Array.isArray(v)) users = v; } catch { }
                let score = { rock: 0, paper: 0, scissors: 0 };
                try {
                    const s = JSON.parse(db.score);
                    if (s && typeof s === 'object' && typeof s.rock === 'number' && typeof s.paper === 'number' && typeof s.scissors === 'number') score = s;
                } catch { }

                if (users.includes(interaction.user.id)) return interaction.reply({ embeds: [new EmbedBuilder().setColor(client.config.redcolor).setDescription(client.langs("rpsDaily", language).alreadyVoted)], flags: MessageFlags.Ephemeral }).catch(() => { });

                const choice = buttonId.replace("Daily", "");
                if (Object.hasOwn(score, choice)) {
                    users.push(interaction.user.id);
                    score[choice]++;
                    client.autoReconnect.prepare("UPDATE autoReconnect SET usersVotes = ?, score = ? WHERE id = ?").run(JSON.stringify(users), JSON.stringify(score), interaction.guildId);

                    await interaction.update({
                        embeds: [
                            new EmbedBuilder()
                                .setColor(client.config.color)
                                .setTitle(client.langs("rpsDaily", language).title)
                                .setDescription(client.langs("rpsDaily", language).voteFooter.replace("{user}", interaction.user).replace("{emoji}", choices[choice]))
                                .setFooter({ text: client.langs("rpsDaily", language).title2.replace("{users}", users.length).replace("{s}", users.length != 1 ? "s" : "") })
                        ],
                        components: [
                            new ActionRowBuilder()
                                .addComponents(
                                    new ButtonBuilder().setCustomId('rockDaily').setEmoji("🪨").setLabel(score.rock.toString()).setStyle(ButtonStyle.Secondary),
                                    new ButtonBuilder().setCustomId('paperDaily').setEmoji("📰").setLabel(score.paper.toString()).setStyle(ButtonStyle.Secondary),
                                    new ButtonBuilder().setCustomId('scissorsDaily').setEmoji("✂️").setLabel(score.scissors.toString()).setStyle(ButtonStyle.Secondary)
                                )
                        ]
                    });
                    interaction.followUp({ content: client.langs("rpsDaily", language).vote, flags: MessageFlags.Ephemeral }).catch(() => { });
                }
            }
        }

    } catch (e) {
        const embed = new EmbedBuilder()
            .setColor(client.config.redcolor)
            .setDescription(client.langs("error", language).replace("{link}", client.config.supportServer.link));
        interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }).catch(() => {
            interaction.editReply({ embeds: [embed] }).catch(() => { });
        });
        throw e;
    }
};
