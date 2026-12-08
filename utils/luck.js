export const LUCK_TIERS = [
    { role: { name: 'Lucky🎉', color: '#1cedce' }, slice: 100 },
    { role: { name: 'Lucky🎉🎉', color: '#1ce6ed' }, slice: 200 },
    { role: { name: 'Lucky👑', color: '#eaed1c' }, slice: 300 }
];

const inFlight = new Map();

// Returns the three luck roles in tier order, creating any that are missing.
export async function ensureLuckRoles(guild) {
    if (inFlight.has(guild.id)) return inFlight.get(guild.id);
    const promise = (async () => {
        const roles = [];
        for (const tier of LUCK_TIERS) {
            let role = guild.roles.cache.find((r) => r.name === tier.role.name);
            if (!role) {
                role = await guild.roles.create({
                    name: tier.role.name,
                    colors: { primaryColor: tier.role.color },
                    permissions: [],
                    reason: "Luck command"
                });
            }
            roles.push(role);
        }
        return roles;
    })();
    inFlight.set(guild.id, promise);
    try {
        return await promise;
    } finally {
        inFlight.delete(guild.id);
    }
}
