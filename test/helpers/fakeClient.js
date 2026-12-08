import { Collection } from 'discord.js';
import config from '../../config.example.js';
import file from '../../utils/languages.json' with { type: 'json' };

const noop = () => { };

export function langs(textId, lang) {
    if (!textId) throw new Error('Missing textId');
    if (!file[textId]) throw new Error(`TextId not found: ${textId}`);
    if (!lang) throw new Error(`Missing language for ${textId}`);
    if (!file[textId][lang]) throw new Error(`Missing translation ${textId}/${lang}`);
    return file[textId][lang];
}

export function fakeClient(overrides = {}) {
    return {
        config,
        ownerId: config.ownerId ?? null,
        commands: new Collection(),
        interactions: new Collection(),
        cooldowns: new Collection(),
        timeout: new Collection(),
        logs: { client: noop, site: noop, error: noop, node: noop, db: noop, info: noop, cmd: noop, action: noop },
        langs,
        data: { latestVideos: {} },
        subscriptions: [],
        intervalId: null,
        ...overrides
    };
}
