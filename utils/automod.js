import { AutoModerationRuleEventType, AutoModerationRuleTriggerType, AutoModerationActionType } from 'discord.js';

export const BLOCK_LINKS_RULE_NAME = 'Malony - Block links';
export const BLOCK_LINKS_KEYWORDS = {
    discord: ['*discord.gg/*', '*discord.com/invite/*', '*discordapp.com/invite/*'],
    all: ['*discord.gg/*', '*discord.com/invite/*', '*discordapp.com/invite/*', '*http:*', '*https:*', '*www.*']
};

export async function findBlockLinksRule(guild) {
    const rules = await guild.autoModerationRules.fetch();
    return rules.find((rule) => rule.creatorId === guild.client.user.id && rule.name === BLOCK_LINKS_RULE_NAME) ?? null;
}

export async function enableBlockLinks(client, guild, type, language) {
    if (type !== 'discord' && type !== 'all') return false;
    try {
        const existing = await findBlockLinksRule(guild);
        const guildData = client.db.prepare("SELECT * FROM guilds WHERE id = ?").get(guild.id);
        const lang = guildData?.language || client.config.defaultLanguage;
        const customMessage = client.langs("blockLinks", lang)[`automod${type.charAt(0).toUpperCase() + type.slice(1)}`];
        const ruleData = {
            name: BLOCK_LINKS_RULE_NAME,
            eventType: AutoModerationRuleEventType.MessageSend,
            triggerMetadata: { keywordFilter: BLOCK_LINKS_KEYWORDS[type], regexPatterns: [], allowList: [] },
            actions: [{ type: AutoModerationActionType.BlockMessage, metadata: { customMessage } }],
            enabled: true,
            reason: 'blocklinks command'
        };
        if (existing) {
            await existing.edit({ ...ruleData, triggerType: undefined });
        } else {
            await guild.autoModerationRules.create({ ...ruleData, triggerType: AutoModerationRuleTriggerType.Keyword });
        }
        return true;
    } catch {
        return false;
    }
}

export async function disableBlockLinks(guild) {
    try {
        const rule = await findBlockLinksRule(guild);
        if (rule) await rule.delete('blocklinks command');
        return true;
    } catch {
        return false;
    }
}
