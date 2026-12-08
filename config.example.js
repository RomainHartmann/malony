import path from 'node:path';

// Copy this file to config.js and fill in the real values.
// In an older config.js: replace "module.exports =" with "export default".
export default {
    // Bot command prefix (used as fallback; the bot mention always works)
    prefix: "!",
    // Default language for new servers: "en" or "fr"
    defaultLanguage: "en",
    // Embed accent colour
    color: "#5865f2",
    redcolor: "#ed4245",
    greencolor: "#57f287",
    // YouTube notifier settings
    youtubeNotifier: {
        // Check interval in ms (5 minutes)
        interval: 300000,
        // Path to the JSON file that tracks the latest seen video per channel.
        // Must be inside utils/db/ so it is writable in Docker.
        dataFile: path.join(import.meta.dirname, "utils", "db", "datas.json")
    },
    // Channels in the owner's server used for logs (paste the channel id as a string)
    channelsOwner: {
        channelSuggestions: "000000000000000000",
        channelLogsEvents: "000000000000000000",
        channelLogsErrors: "000000000000000000"
    },
    // The owner's Discord user id. Replaces the older "RomainHartmannID" / "LeRominoID" key names
    // (those are still read as a fallback if "ownerId" is absent).
    ownerId: "000000000000000000",
    // Support server
    supportServer: {
        link: "https://discord.gg/your-invite",
        id: "000000000000000000"
    },
    // The development server id: cooldowns are skipped there
    devServerId: "000000000000000000",
    // Set to false to disable welcome messages when Discord's join messages are unavailable
    // welcomeMessages: false,
};
