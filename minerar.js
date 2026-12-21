// Mineração sem abrir o Spyro, usada pela tarefa diária do Windows. Uso: node minerar.js [país] [--agora]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { search, closeBrowser } from './lib/miner.js';
import { createStore } from './lib/store.js';
import { createRadar } from './lib/radar.js';

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const LOG = path.join(data, 'mineracao.log');
const RECENT_MS = 4 * 3_600_000; // se você acabou de minerar pelo Spyro, não repete
const args = process.argv.slice(2), now = args.includes('--agora');
const country = args.find((a) => !a.startsWith('--')) ?? 'BR';

function log(message) {
  console.log(message);
  const old = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).slice(-99) : [];
  fs.writeFileSync(LOG, [...old, `${new Date().toLocaleString('pt-BR')} ${message}`, ''].join('\n'));
}

const store = createStore(data);
const radar = createRadar({ store, search });
try {
  if (!/^([A-Z]{2}|ALL)$/.test(country)) throw new Error(`País inválido: ${country}`);
  if (radar.state(country).background) log(`${country}: já há uma mineração em andamento.`);
  else if (!now && Date.now() - (store.lastRadar(country) ?? 0) < RECENT_MS) log(`${country}: minerado há pouco, nada a fazer.`);
  else {
    log(`${country}: começou.`);
    await radar.start(country);
    const { error, confirmed } = radar.state(country);
    log(`${country}: ${error ? `parou com erro: ${error}` : 'terminou'}. ${confirmed} anunciantes medidos.`);
    if (error) process.exitCode = 1;
  }
} catch (e) { log(`erro: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
await closeBrowser();
store.close();
process.exit();
