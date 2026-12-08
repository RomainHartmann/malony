// User and member targeted by a command: the "user" option (slash command or user context menu),
// the author by default. member is null when the user is not in the server.
export function resolveTarget(interaction, option = 'user') {
    const user = interaction.options.getUser(option) ?? interaction.user;
    const member = interaction.options.getMember(option) ?? (user.id === interaction.user.id ? interaction.member : null);
    return { user, member };
}

// Member of a guild by id, from the cache or a single REST request. null when the user is not in the server.
export async function fetchMember(guild, userId) {
    return guild.members.cache.get(userId) ?? await guild.members.fetch(userId).catch(() => null);
}

// Best known username for a row of the members table: cache, then database, then REST.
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
