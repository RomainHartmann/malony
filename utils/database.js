import { mkdirSync } from 'node:fs';
import path from 'node:path';

// Node 24 exports DatabaseSync, Node 26 exports Database (DatabaseSync is deprecated alias).
const sqlite = await import('node:sqlite');
const DatabaseSync = sqlite.Database ?? sqlite.DatabaseSync;

// Node 24 throws on undefined parameters, Node 26 stores NULL: normalise.
const clean = (params) => params.map((value) => (value === undefined ? null : value));

// Opens (or creates) a SQLite file and exposes prepare().get/all/run, pragma, exec and close.
export function openDatabase(file) {
    mkdirSync(path.dirname(file), { recursive: true });
    const db = new DatabaseSync(file, { timeout: 5000 });
    // journal_mode is stored in the file, synchronous is per connection: set both on every open
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
    return {
        prepare(sql) {
            const statement = db.prepare(sql);
            return {
                get: (...params) => statement.get(...clean(params)),
                all: (...params) => statement.all(...clean(params)),
                run: (...params) => statement.run(...clean(params))
            };
        },
        pragma: (source) => db.prepare(`PRAGMA ${source}`).all(),
        exec: (sql) => db.exec(sql),
        close: () => db.close()
    };
}
