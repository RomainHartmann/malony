import path from 'node:path';

export function loadEnv(file = path.join(import.meta.dirname, '..', '.env')) {
    try {
        process.loadEnvFile(file);
        return true;
    } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
    }
}
