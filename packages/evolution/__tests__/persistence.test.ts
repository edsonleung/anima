import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  loadEvolutionData,
  saveEvolutionData,
  createDefaultEvolutionData,
  EvolutionStage,
  Domain,
} from '../src/index.js';

describe('Evolution — persistence', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = join(tmpdir(), `anima-evo-test-${Date.now()}`);
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('saves and loads evolution data', async () => {
    const filePath = join(tmpDir, 'evolution.json');
    const data = createDefaultEvolutionData();
    data.totalXP = 42;
    data.stage = EvolutionStage.Hatchling;
    data.domainXP[Domain.Coder] = 30;
    data.stats.totalSessions = 5;

    await saveEvolutionData(filePath, data);
    expect(existsSync(filePath)).toBe(true);

    const loaded = await loadEvolutionData(filePath);
    expect(loaded.totalXP).toBe(42);
    expect(loaded.domainXP[Domain.Coder]).toBe(30);
    expect(loaded.stats.totalSessions).toBe(5);
  });

  it('returns default data for non-existent file', async () => {
    const loaded = await loadEvolutionData(join(tmpDir, 'nonexistent.json'));
    expect(loaded.totalXP).toBe(0);
    expect(loaded.stage).toBe(EvolutionStage.Hatchling);
  });

  it('returns default data for corrupted JSON', async () => {
    const filePath = join(tmpDir, 'bad.json');
    require('node:fs').writeFileSync(filePath, 'not json!!{{{');
    const loaded = await loadEvolutionData(filePath);
    expect(loaded.totalXP).toBe(0);
  });

  it('returns default data for wrong schema version', async () => {
    const filePath = join(tmpDir, 'oldschema.json');
    const badData = { ...createDefaultEvolutionData(), schemaVersion: 999 };
    require('node:fs').writeFileSync(filePath, JSON.stringify(badData));
    const loaded = await loadEvolutionData(filePath);
    expect(loaded.totalXP).toBe(0);
  });

  it('creates parent directories on save', async () => {
    const filePath = join(tmpDir, 'deep', 'nested', 'evolution.json');
    await saveEvolutionData(filePath, createDefaultEvolutionData());
    expect(existsSync(filePath)).toBe(true);
  });

  it('preserves accessory data through save/load cycle', async () => {
    const filePath = join(tmpDir, 'acc.json');
    const data = createDefaultEvolutionData();
    data.unlockedAccessories = ['tiny-sparkle', 'glow-ring'];
    data.equippedAccessories = ['tiny-sparkle'];

    await saveEvolutionData(filePath, data);
    const loaded = await loadEvolutionData(filePath);
    expect(loaded.unlockedAccessories).toEqual(['tiny-sparkle', 'glow-ring']);
    expect(loaded.equippedAccessories).toEqual(['tiny-sparkle']);
  });

  it('writes human-readable JSON (indented)', async () => {
    const filePath = join(tmpDir, 'readable.json');
    await saveEvolutionData(filePath, createDefaultEvolutionData());
    const raw = readFileSync(filePath, 'utf8');
    expect(raw).toContain('\n'); // Multi-line
    expect(raw).toContain('  '); // Indented
  });
});
