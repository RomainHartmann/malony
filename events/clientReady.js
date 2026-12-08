import { hour } from '../interactions/rpsdaily.js';
import { migrateBlockLinks } from '../utils/automod.js';

export const once = true;

export default async (client) => {
    client.logs.client(`${client.user.username} is now online on ${client.guilds.cache.size} server${client.guilds.cache.size > 1 ? 's' : ''} and for ${client.guilds.cache.reduce((a, b) => a + b.memberCount, 0)} users!`);

    try {
        const cmds = await client.application.commands.fetch();
        for (const [, command] of cmds) {
            const interaction = client.interactions.get(command.name);
            if (interaction && command.type === 1) interaction.interactionId = command.id;
        }
    } catch { }

    client.utils.dailyInterval(client, hour);

    const guildsYt = client.db.prepare("SELECT * FROM guilds WHERE yn_ytChannel IS NOT NULL").all();
    if (guildsYt.length) {
        client.logs.action(`YT Notifier - Subscribing to ${guildsYt.length} channel${guildsYt.length !== 1 ? "s" : ""}`);
        client.notifier.subscribe(client, client.utils.removeDuplicates(guildsYt.map((r) => r.yn_ytChannel)));
        client.notifier.start(client);
    } else client.logs.action(`YT Notifier - No channel to subscribe`);

    const tempchannels = client.db.prepare("SELECT * FROM autoTempChannels").all();
    for (const c of tempchannels) {
        const channel = client.channels.cache.get(c.id);
        if (!channel) {
            client.db.prepare("DELETE FROM autoTempChannels WHERE id = ?").run(c.id);
            client.logs.action(`Tempchannels - Deleted ${c.id} from the database (channel missing)`);
        } else if (channel.members.size === 0) {
            client.db.prepare("DELETE FROM autoTempChannels WHERE id = ?").run(c.id);
            await channel.delete().catch(() => { });
            client.logs.action(`Tempchannels - Deleted ${c.id} from the database`);
        }
    }

    migrateBlockLinks(client);
};
