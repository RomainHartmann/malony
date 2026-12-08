import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.join(import.meta.dirname, '..', '..');

// Imports every .js file of a project folder. A file that fails to load is logged and skipped.
async function loadFolder(client, folder) {
    const directory = path.join(root, folder);
    const files = (await readdir(directory)).filter((file) => file.endsWith('.js')).sort();
    const loaded = [];
    for (const file of files) {
        try {
            loaded.push({ file, module: await import(pathToFileURL(path.join(directory, file)).href) });
        } catch (e) {
            client.logs.error(`${folder}/${file}: ${String(e?.message ?? e).split('\n')[0]}`);
        }
    }
    return loaded;
}

export default async function loader(client) {
    for (const { file, module } of await loadFolder(client, 'commands')) {
        const cmd = module.default;
        if (cmd?.name && typeof cmd.run === 'function') client.commands.set(cmd.name, cmd);
        else client.logs.error(`${file}: error on the name of the command.`);
    }

    for (const { file, module } of await loadFolder(client, 'interactions')) {
        const pull = module.default;
        if (pull?.hide) client.logs.info(`${file}: hidden interaction.`);
        else if (pull?.name && typeof pull.run === 'function' && (pull.description || pull.type)) client.interactions.set(pull.name, pull);
        else client.logs.error(`${file}: error on the name of the interaction.`);
    }

    for (const { file, module } of await loadFolder(client, 'events')) {
        if (typeof module.default !== 'function') {
            client.logs.error(`${file}: error on the handler of the event.`);
            continue;
        }
        // the event name is the file name: events/clientReady.js -> "clientReady"
        client[module.once ? 'once' : 'on'](path.basename(file, '.js'), module.default.bind(null, client));
    }
}
