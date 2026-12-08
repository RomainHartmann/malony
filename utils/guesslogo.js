import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, LabelBuilder, TextInputBuilder, TextInputStyle, AttachmentBuilder, InteractionCollector, InteractionType, MessageFlags } from 'discord.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { withinOneEdit } from './levenshtein.js';
import logos from './logos.json' with { type: 'json' };

const MAX_LOGO_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const ROUND_TIME = 60000;

// Downloads a logo. null when the source is unusable: network error, timeout, redirect, not an image, too big.
async function loadLogo(url) {
    try {
        const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
        const type = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
        if (!response.ok || !IMAGE_TYPES.includes(type) || Number(response.headers.get('content-length') ?? 0) > MAX_LOGO_BYTES) {
            await response.body?.cancel();
            return null;
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of response.body) {
            size += chunk.length;
            // leaving the loop cancels the download
            if (size > MAX_LOGO_BYTES) return null;
            chunks.push(chunk);
        }
        return Buffer.concat(chunks);
    } catch {
        return null;
    }
}

function buildDeck() {
    const deck = logos.map((entry) => Object.entries(entry)[0]).filter(([url]) => url.startsWith('https://'));
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

export async function playLogo(client, language, thread, message, rounds) {
    const t = client.langs("guessLogo", language);
    const embed = (color, description) => ({ embeds: [new EmbedBuilder().setColor(color).setDescription(description)] });
    const ephemeral = (description) => ({ flags: MessageFlags.Ephemeral, ...embed(client.config.redcolor, description) });

    const deck = buildDeck();
    const leaderboard = new Map();
    const buttonCollectors = [];
    let current = null;
    let played = 0;

    const modals = new InteractionCollector(client, { interactionType: InteractionType.ModalSubmit, channel: thread });
    modals.on('collect', async (submit) => {
        if (!current || current.winner || submit.customId !== `guesslogo-modal:${current.message.id}`) {
            return submit.reply(ephemeral(t.tooLate)).catch(() => { });
        }
        current.answered = true;
        const expected = current.brand.toLowerCase();
        const value = submit.fields.getTextInputValue('answer').trim().toLowerCase();
        if (value === expected || value === expected.replaceAll("'", "")) {
            current.winner = submit.user;
            await submit.deferUpdate().catch(() => { });
            current.stop();
        } else if (withinOneEdit(value, expected)) {
            await submit.reply(ephemeral(t.close)).catch(() => { });
        } else {
            await submit.reply(ephemeral(t.wrong)).catch(() => { });
        }
    });

    try {
        while (played < rounds) {
            let image = null;
            let entry;
            while (!image && deck.length > 0) {
                entry = deck.shift();
                image = await loadLogo(entry[0]);
            }
            if (!image) {
                if (played === 0) await thread.send(embed(client.config.redcolor, t.noLogo)).catch(() => { });
                break;
            }
            played++;

            const roundMessage = await thread.send({
                content: `${t.brand} (${played}/${rounds})`,
                files: [new AttachmentBuilder(image, { name: 'brand.png' })],
                components: [new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('guesslogo-answer').setLabel(t.answer).setStyle(ButtonStyle.Primary)
                )]
            }).catch(() => null);
            if (!roundMessage) break;

            const buttons = roundMessage.createMessageComponentCollector({ time: ROUND_TIME });
            buttonCollectors.push(buttons);
            const ended = new Promise((resolve) => buttons.once('end', resolve));
            current = { message: roundMessage, brand: entry[1], winner: null, answered: false, stop: () => buttons.stop('found') };

            buttons.on('collect', (button) => {
                button.showModal(
                    new ModalBuilder()
                        .setCustomId(`guesslogo-modal:${roundMessage.id}`)
                        .setTitle(t.game)
                        .addLabelComponents(
                            new LabelBuilder().setLabel(t.brand).setTextInputComponent(
                                new TextInputBuilder().setCustomId('answer').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(50)
                            )
                        )
                ).catch(() => { });
            });

            await ended;
            const round = current;
            current = null;
            await roundMessage.edit({ components: [] }).catch(() => { });

            if (round.winner) {
                leaderboard.set(round.winner.id, (leaderboard.get(round.winner.id) ?? 0) + 1);
                await thread.send(embed(client.config.greencolor, t.win.replace("{user}", `${round.winner}`))).catch(() => { });
            } else {
                await thread.send(embed(client.config.redcolor, t.lose.replace("{brand}", round.brand))).catch(() => { });
                if (!round.answered) break;
            }
            if (played < rounds) await sleep(1000);
        }

        if (leaderboard.size > 0) {
            await thread.send(embed(client.config.color, t.leaderboard.replace("{url}", message.url))).catch(() => { });
            const ranking = [...leaderboard].sort((a, b) => b[1] - a[1]).map(([id, score], i) => `**#${i + 1}** <@${id}>\n > score \`${score}\``).join("\n");
            await message.edit({
                embeds: [new EmbedBuilder().setColor(client.config.color).setTitle(client.langs("utils", language).leaderboard).setDescription(ranking)],
                components: []
            }).catch(() => { });
            setTimeout(() => thread.delete().catch(() => { }), 30000);
        } else {
            await message.edit({ ...embed(client.config.color, t.end), components: [] }).catch(() => { });
            await thread.delete().catch(() => { });
        }
    } finally {
        current = null;
        for (const collector of buttonCollectors) collector.stop();
        setTimeout(() => modals.stop(), 60000);
    }
}
