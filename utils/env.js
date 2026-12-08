import path from 'node:path';

// Loads the project's .env file into process.env (variables that are already set win).
// Returns false when the file does not exist: in Docker the variables come from the container.
export function loadEnv(file = path.join(import.meta.dirname, '..', '.env')) {
    try {
        process.loadEnvFile(file);
        return true;
    } catch (error) {
        if (error.code === 'ENOENT') return false;
        throw error;
    }
}
