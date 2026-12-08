export function resolveTarget(interaction, option = 'user') {
    const user = interaction.options.getUser(option) ?? interaction.user;
    const member = interaction.options.getMember(option) ?? (user.id === interaction.user.id ? interaction.member : null);
    return { user, member };
}

export async function fetchMember(guild, userId) {
    return guild.members.cache.get(userId) ?? await guild.members.fetch(userId).catch(() => null);
}

export async function displayName(client, row) {
    return client.users.cache.get(row.id)?.username
        ?? row.username
        ?? (await client.users.fetch(row.id).catch(() => null))?.username
        ?? 'User';
}

// Member count of a guild. guild.memberCount is only a snapshot without the GuildMembers intent.
export async function fetchMemberCount(guild) {
    const fresh = await guild.fetch().catch(() => null);
    return fresh?.approximateMemberCount ?? guild.memberCount;
}
