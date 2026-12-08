import { ApplicationCommandType, ApplicationIntegrationType, InteractionContextType } from 'discord.js';

// "avatar" -> "Avatar": name of the user context-menu twin of a command.
export const contextMenuName = (name) => name.toLowerCase().replace(/(^\w{1})|(\s+\w{1})/g, (letter) => letter.toUpperCase());

// API payloads of one command file: the slash command and, when "type" is User, its context-menu twin.
export function toCommandData(command) {
    const shared = {
        contexts: [InteractionContextType.Guild],
        integration_types: [ApplicationIntegrationType.GuildInstall],
        default_member_permissions: command.memberPermissions?.length
            ? command.memberPermissions.reduce((bits, { perm }) => bits | perm, 0n).toString()
            : null
    };
    const data = [];
    if (command.description) data.push({ name: command.name, description: command.description, type: ApplicationCommandType.ChatInput, options: command.options ?? [], ...shared });
    if (command.type === ApplicationCommandType.User) data.push({ name: contextMenuName(command.name), type: ApplicationCommandType.User, ...shared });
    return data;
}

export const buildCommandData = (commands) => [...commands].filter((command) => command.name && !command.hide).flatMap(toCommandData);
