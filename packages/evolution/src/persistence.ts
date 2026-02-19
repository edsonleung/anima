import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { type EvolutionData, createDefaultEvolutionData } from './types.js';

const CURRENT_SCHEMA_VERSION = 1;

/**
 * Loads evolution data from a JSON file.
 * Returns default data if the file doesn't exist or is corrupted.
 */
export async function loadEvolutionData(filePath: string): Promise<EvolutionData> {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);

    // Validate schema version
    if (typeof parsed !== 'object' || parsed === null) {
      return createDefaultEvolutionData();
    }

    if (parsed.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      // Future: run migrations here
      return createDefaultEvolutionData();
    }

    // Basic shape validation
    if (typeof parsed.totalXP !== 'number' || typeof parsed.domainXP !== 'object') {
      return createDefaultEvolutionData();
    }

    return parsed as EvolutionData;
  } catch {
    // File doesn't exist or is corrupted
    return createDefaultEvolutionData();
  }
}

/**
 * Saves evolution data to a JSON file.
 * Creates parent directories if they don't exist.
 */
export async function saveEvolutionData(filePath: string, data: EvolutionData): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  const json = JSON.stringify(data, null, 2);
  await writeFile(filePath, json, 'utf8');
}

/**
 * Gets the default persistence path for evolution data.
 * Uses ~/.anima/evolution.json
 */
export function getDefaultEvolutionPath(): string {
  const home = process.env.HOME || process.env.USERPROFILE || '.';
  return `${home}/.anima/evolution.json`;
}
