import { readFile } from 'node:fs/promises';
import { createRadar } from '../site/records.js';

export const config = JSON.parse(await readFile(new URL('../projects.json', import.meta.url)));
export const {
  scopes, mine, projectOf, byDate, itemKey, publicRepo, repoUrl, itemUrl, classify,
  updatePull, checkState, reviewState, event, itemEvents, interaction, fromPublicEvent,
  fromCommit, snapshot
} = createRadar(config);
