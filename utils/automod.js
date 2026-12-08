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

export async function migrateBlockLinks(client) {
    if (client.db.pragma('user_version')[0].user_version >= 1) return;
    const rows = client.db.prepare("SELECT id, blockLinks, language FROM guilds WHERE blockLinks IS NOT NULL").all();
    let created = 0;
    let skipped = 0;
    let failed = 0;
    for (const row of rows) {
        try {
            const guild = client.guilds.cache.get(row.id);
            if (!guild) { skipped++; client.logs.info(`AutoMod migration: guild ${row.id} not cached, skipped`); continue; }
            const me = guild.members.me;
            if (!me?.permissions.has(0x20n)) { skipped++; client.logs.info(`AutoMod migration: guild ${guild.name} lacks Manage Server, skipped`); continue; }
            const existing = await findBlockLinksRule(guild).catch(() => null);
            if (existing) { skipped++; continue; }
            const ok = await enableBlockLinks(client, guild, row.blockLinks, null);
            if (ok) created++; else { failed++; client.logs.info(`AutoMod migration: guild ${guild.name} enableBlockLinks failed`); }
        } catch {
            failed++;
        }
        await new Promise((r) => setTimeout(r, 1000));
    }
    client.db.pragma('user_version = 1');
    client.logs.info(`AutoMod migration done: created=${created} skipped=${skipped} failed=${failed}`);
}
