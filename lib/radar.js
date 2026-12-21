import { randomUUID } from 'node:crypto';
import { termsFor } from './terms.js';

// Mineração automática das Ofertas Escaladas: pesquisa vários termos, um por vez,
// e depois confirma o total real de anúncios ativos dos anunciantes mais fortes.

const PER_TERM = 25;               // cabe na primeira página da Biblioteca, que vem em poucos segundos
const PAUSE_MS = 1500;             // intervalo entre termos
const CONFIRM = 40;                // quantos anunciantes têm o total confirmado
export const FRESH_MS = 12 * 3_600_000; // só minera sozinho de novo depois disso
const MAX_FAILURES = 2;            // falhas seguidas indicam limite do Facebook: não insiste

export function createRadar({ store, search, pause = PAUSE_MS }) {
  let state = { running: false };
  let ac = null;
  const owner = randomUUID();

  async function job(country, signal) {
    const terms = termsFor(country, store.words(), store.usedTerms(country));
    let failures = 0;
    const attempt = async (fn) => {
      signal.throwIfAborted();
      store.claim(owner, country); // renova a reserva
      try { await fn(); failures = 0; await new Promise((r) => setTimeout(r, pause)); } catch (e) {
        signal.throwIfAborted();
        console.error(`radar: ${e.message}`);
        if (++failures >= MAX_FAILURES) throw e;
      }
    };
    const record = (ads) => store.record(ads, country);

    Object.assign(state, { phase: 'search', total: terms.length });
    for (const [i, q] of terms.entries()) {
      Object.assign(state, { step: i + 1, label: q });
      await attempt(async () => {
        await search({ q, country, limit: PER_TERM }, { signal, onBatch: record });
        store.useTerm(q, country); // vai para o fim da fila da próxima rodada
      });
    }
    const pages = store.unconfirmed(country, CONFIRM);
    Object.assign(state, { phase: 'confirm', total: pages.length });
    for (const [i, p] of pages.entries()) {
      Object.assign(state, { step: i + 1, label: p.name });
      await attempt(async () => {
        const { count } = await search({ pageId: p.id, country, limit: 20 }, { signal, onBatch: record });
        if (count != null) { store.setTotal(p.id, country, count); state.confirmed++; }
      });
    }
  }

  return {
    state: (country) => ({ ...state, last: store.lastRadar(country), background: !state.running && store.claimedByOther(owner) }),
    /** auto: só começa se a última mineração do país já estiver velha. */
    start(country, auto = false) {
      if (state.running || (auto && Date.now() - (store.lastRadar(country) ?? 0) < FRESH_MS)) return Promise.resolve();
      if (!store.claim(owner, country)) return Promise.resolve(); // a tarefa diária está minerando
      ac = new AbortController();
      state = { running: true, country, phase: 'search', step: 0, total: 0, label: '', error: '', confirmed: 0 };
      const { signal } = ac;
      return job(country, signal).catch((e) => { if (!signal.aborted) state.error = e.message.split('\n')[0]; }).finally(() => {
        // Marca mesmo se parou ou falhou, para não recomeçar sozinho a cada visita.
        store.markRadar(country);
        store.release(owner);
        state.running = false;
      });
    },
    stop: () => ac?.abort(new Error('Parado')),
  };
}
