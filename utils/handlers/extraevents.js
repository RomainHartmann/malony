import { EmbedBuilder, Events } from 'discord.js';
import { dim, gray, yellow } from '../ansi.js';

export default function extraevents(client) {
    function report(title, error) {
        const text = error?.stack ? String(error.stack) : String(error);
        console.log(yellow(dim(`\n\n${title}`)));
        console.log(gray(text));
        console.log(yellow(dim(`${title}\n\n\n`)));
        const channel = client.channels.cache.get(client.config.channelsOwner.channelLogsErrors);
        if (channel) {
            const description = `\`\`\`${text.slice(0, 4000)}\`\`\``;
            channel.send({ embeds: [new EmbedBuilder().setTitle('New Error').setColor(client.config.color).setDescription(description)] }).catch(() => { });
        }
    }

    process.on('unhandledRejection', (error) => report('─ UNHANDLED REJECTION ─', error));
    process.on('uncaughtException', (error) => report('- UNCAUGHT EXCEPTION -', error));
    client.on(Events.Error, (error) => report('- CLIENT ERROR -', error));
}
