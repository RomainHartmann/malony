import { ChannelType } from 'discord.js';

export default async (client, channel) => {

    if (channel.type === ChannelType.GuildVoice) {

        const guildDb = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(channel.guild.id);
        if (guildDb?.tempchannel === channel.id) {
            client.logs.action(`(${channel.guild.name}) - ${channel.name}: Deleting a temporary voice channel from the database`);
            client.db.prepare("UPDATE guilds SET tempchannel = ? WHERE id = ?").run(null, channel.guild.id);
        }

        client.db.prepare("DELETE FROM autoTempChannels WHERE id = ?").run(channel.id);
    }

};
