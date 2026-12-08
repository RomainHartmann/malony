import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const root = path.join(import.meta.dirname, '..', '..');
const SKIP = new Set(['node_modules', 'test', '.git']);

// Every .js file of the repository except dependencies, tests and the private config.js.
export function sourceFiles(dir = root) {
    const out = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (SKIP.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...sourceFiles(full));
        else if (entry.name.endsWith('.js') && full !== path.join(root, 'config.js')) {
            out.push({ rel: path.relative(root, full), text: readFileSync(full, 'utf8') });
        }
    }
    return out;
}
