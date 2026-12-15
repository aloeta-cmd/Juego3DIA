// Traducción al inglés: tabla de textos fijos y patrones para los que llevan números.
import EN_DICT from '../content/i18n/en.json';

export { EN_DICT };

const hookEn = k => (k === 'clic derecho o G' ? 'right click or G' : k === 'el botón de gancho' ? 'the hook button' : k);

// Textos con partes variables: [expresión, traducción con $1, $2...]
export const english = tr => ({
  dict: EN_DICT,
  patterns: [
    [/^(\d+) \/ 3 activadas$/, '$1 / 3 activated'],
    [/^(\d+) \/ 3 activados$/, '$1 / 3 activated'],
    [/^(\d+) \/ 4 recuperadas$/, '$1 / 4 recovered'],
    [/^(\d+) \/ 3 destruidas$/, '$1 / 3 destroyed'],
    [/^(\d+) \/ 4 rotos$/, '$1 / 4 broken'],
    [/^Cargando… (\d+)%$/, 'Charging… $1%'],
    [/^Cristales escudo: (\d+)$/, 'Shield crystals: $1'],
    [/^Ampollas: (\d+)$/, 'Blisters: $1'],
    [/^Fase (\d) de 3$/, 'Phase $1 of 3'],
    [/^(\d+) s$/, '$1 s'],
    [/^(\d+) m$/, '$1 m'],
    [/^Oleada (\d+)$/, 'Wave $1'],
    [/^(\d+) enemigos restantes$/, '$1 enemies left'],
    [/^Empieza en (\d+) s$/, 'Starts in $1 s'],
    [/^(\d+) Cristálidos$/, '$1 Crystallids'],
    [/^Oleada (\d+) superada · \+(\d+) ◆$/, 'Wave $1 cleared · +$2 ◆'],
    [/^Celda recuperada \((\d)\/4\)$/, 'Cell recovered ($1/4)'],
    [/^Cristal de eco activado \((\d)\/3\)$/, 'Echo crystal activated ($1/3)'],
    [/^Sello roto \((\d)\/4\)$/, 'Seal broken ($1/4)'],
    [/^\+(\d+) ◆ esquirlas$/, '+$1 ◆ shards'],
    [/^★ Logro desbloqueado: (.+)$/, (m, a) => `★ Achievement unlocked: ${tr(a)}`],
    [/^Taller ◆ (\d+)$/, 'Workshop ◆ $1'],
    [/^Logros (\d+)\/(\d+)$/, 'Achievements $1/$2'],
    [/^◆ (\d+) esquirlas$/, '◆ $1 shards'],
    [
      /^Récords — (.+)$/,
      (m, a) =>
        `Records — ${a
          .replace(/Fácil/g, 'Easy')
          .replace(/Difícil/g, 'Hard')
          .replace(/oleada/g, 'wave')}`,
    ],
    [
      /^Mejor resultado: ([\d.]+) puntos \((misión cumplida|caído)\)$/,
      (m, a, b) => `Best result: ${a} points (${b === 'caído' ? 'fell' : 'mission complete'})`,
    ],
    [/^Caíste en la fase: (.+)$/, (m, a) => `You fell during: ${tr(a)}`],
    [/^Llegaste a la oleada (\d+)$/, 'You reached wave $1'],
    [/^\+(\d+) ◆ esquirlas \(incl\. (\d+) por completarla\)$/, '+$1 ◆ shards (incl. $2 for completing it)'],
    [/^Ventajas \(equipa hasta (\d)\)$/, 'Perks (equip up to $1)'],
    [/^Calidad actual: (\w+) · resolución ([\d.]+)x$/, (m, q, r) => `Current quality: ${tr(q[0].toUpperCase() + q.slice(1))} · resolution ${r}x`],
    [/^(\d+) min$/, '$1 min'],
    [/^(\d+) h (\d+) min$/, '$1 h $2 min'],
    [/^Encuentra las 3 válvulas en las naves y mantén (.+)$/, (m, k) => `Find the 3 valves in the sheds and hold ${k === 'Usar' ? 'Use' : k}`],
    [/^Sube a la torre central y mantén (.+)$/, (m, k) => `Climb the central tower and hold ${k === 'Usar' ? 'Use' : k}`],
    [/^En la terraza más alta, al noreste\. Mantén (.+)$/, (m, k) => `On the highest terrace, to the northeast. Hold ${k === 'Usar' ? 'Use' : k}`],
    [/^Usa el gancho \((.+)\) en los anclajes brillantes para subir$/, (m, k) => `Use the hook (${hookEn(k)}) on the glowing anchors to climb`],
    [/^Engánchate \((.+)\) al anclaje sobre la repisa norte$/, (m, k) => `Hook (${hookEn(k)}) onto the anchor above the north ledge`],
    [/^(\d+\.|∞|🔒) (.+)$/, (m, a, b) => `${a} ${tr(b)}`],
    [/^(.+) · (\d+) m$/, (m, a, d) => `${tr(a)} · ${d} m`],
    [/^(.+) · (.+)$/, (m, a, b) => (EN_DICT[a] || EN_DICT[b] ? `${tr(a)} · ${tr(b)}` : m)],
  ],
});
