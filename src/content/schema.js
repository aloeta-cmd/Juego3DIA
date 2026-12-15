// Validador de esquemas mínimo (sin dependencias) para el contenido del juego.
// Tipos: 'string' | 'number' | 'integer' | 'boolean' | 'color' (#rrggbb) | 'any'
// | { array: tipo, min? } | { object: { campo: tipo }, optional?: [campos], extra?: tipo }
// | { record: tipo } (diccionario de claves libres) | { enum: [...] } | { range: [min, max] }

export function validate(value, type, path = '$', errors = []) {
  const err = msg => errors.push(`${path}: ${msg}`);
  if (type === 'any') return errors;
  if (typeof type === 'string') {
    if (type === 'integer') {
      if (!Number.isInteger(value)) err(`se esperaba entero, hay ${JSON.stringify(value)}`);
    } else if (type === 'color') {
      if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) err(`se esperaba color #rrggbb, hay ${JSON.stringify(value)}`);
    } else if (type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) err(`se esperaba número, hay ${JSON.stringify(value)}`);
    } else if (typeof value !== type) err(`se esperaba ${type}, hay ${typeof value}`);
    return errors;
  }
  if (type.enum) {
    if (!type.enum.includes(value)) err(`valor no permitido ${JSON.stringify(value)}`);
    return errors;
  }
  if (type.range) {
    if (typeof value !== 'number' || value < type.range[0] || value > type.range[1]) err(`fuera de rango ${type.range} (${value})`);
    return errors;
  }
  if (type.array) {
    if (!Array.isArray(value)) {
      err('se esperaba lista');
      return errors;
    }
    if (type.min && value.length < type.min) err(`al menos ${type.min} elementos`);
    value.forEach((v, i) => validate(v, type.array, `${path}[${i}]`, errors));
    return errors;
  }
  if (type.record) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      err('se esperaba objeto');
      return errors;
    }
    for (const k in value) validate(value[k], type.record, `${path}.${k}`, errors);
    return errors;
  }
  if (type.object) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      err('se esperaba objeto');
      return errors;
    }
    const opt = type.optional || [];
    for (const k in type.object) {
      if (!(k in value)) {
        if (!opt.includes(k)) err(`falta el campo «${k}»`);
        continue;
      }
      validate(value[k], type.object[k], `${path}.${k}`, errors);
    }
    for (const k in value) {
      if (!(k in type.object)) {
        if (type.extra) validate(value[k], type.extra, `${path}.${k}`, errors);
        else err(`campo desconocido «${k}»`);
      }
    }
    return errors;
  }
  err('esquema inválido');
  return errors;
}

const pos = 'number';
export const SCHEMAS = {
  enemies: {
    record: {
      object: {
        hp: pos,
        speed: pos,
        radius: pos,
        height: pos,
        eyeY: pos,
        score: 'integer',
        body: 'color',
        core: 'color',
        coreY: 'number',
        coreZ: 'number',
        coreR: pos,
        hitMin: 'number',
        hitMax: pos,
        drop: { range: [0, 1] },
        flying: 'boolean',
        melee: pos,
        shot: pos,
        charge: pos,
        slam: pos,
        beam: pos,
      },
      optional: ['flying', 'melee', 'shot', 'charge', 'slam', 'beam'],
    },
  },
  weapons: {
    array: {
      object: {
        id: 'string',
        name: 'string',
        key: { enum: ['1', '2', '3', '4', '5'] },
        mag: 'integer',
        reserve: 'integer',
        maxReserve: 'integer',
        pack: 'integer',
        rate: pos,
        damage: pos,
        pellets: 'integer',
        spread: pos,
        moveSpread: pos,
        bloomAdd: pos,
        bloomMax: pos,
        falloff: { array: pos },
        projectile: { object: { speed: pos, gravity: pos, radius: pos, damage: pos } },
        reload: pos,
        range: pos,
        recoil: pos,
        kick: pos,
        sound: { enum: ['shot', 'shotgun', 'launch'] },
        flash: 'color',
      },
      optional: ['damage', 'pellets', 'spread', 'moveSpread', 'bloomAdd', 'bloomMax', 'falloff', 'projectile', 'range'],
    },
    min: 1,
  },
  missions: {
    array: {
      object: {
        id: 'string',
        name: 'string',
        where: 'string',
        story: 'string',
        boss: 'string',
        mode: { enum: ['waves'] },
        level: 'string',
        final: 'boolean',
        levelData: 'string',
      },
      optional: ['story', 'mode', 'level', 'final', 'boss', 'levelData'],
    },
    min: 1,
  },
  directors: {
    record: {
      record: {
        object: {
          maxAlive: { array: 'integer', min: 1 },
          interval: pos,
          mix: { record: { range: [0, 1] } },
        },
      },
    },
  },
  progression: {
    object: {
      upgrades: { array: { object: { id: { enum: ['mag', 'rate', 'damage', 'spread'] }, name: 'string', desc: 'string' } } },
      upgradeCost: { array: 'integer', min: 1 },
      maxPerks: 'integer',
      perks: { array: { object: { id: 'string', name: 'string', desc: 'string', cost: 'integer' } } },
      shardReward: { record: 'integer' },
      difficulties: { record: { object: { name: 'string', dmg: pos, count: pos, hp: pos, regen: pos, score: pos } } },
    },
  },
  achievements: { array: { object: { id: 'string', name: 'string', desc: 'string', stat: 'string', goal: 'integer' } } },
  story: {
    object: {
      scenes: { record: { object: { title: 'string', text: { array: 'string', min: 1 }, art: { enum: ['sunset', 'storm', 'cave', 'core', 'dawn'] } } } },
      credits: { array: { array: 'string' } },
    },
  },
  i18n: { record: 'string' },
  tips: { array: 'string', min: 3 },
  atmospheres: {
    record: {
      object: {
        storm: 'boolean',
        sky: {
          object: { top: { array: 'number' }, mid: { array: 'number' }, hor: { array: 'number' }, below: { array: 'number' }, sunCol: { array: 'number' } },
        },
        sunDir: { array: 'number' },
        fog: 'color',
        fogNear: 'number',
        fogFar: 'number',
        hemi: { array: 'any' },
        sun: { array: 'any' },
        exposure: 'number',
        envIntensity: 'number',
        grade: { object: { bloom: 'number', saturation: 'number', vignette: 'number', contrast: 'number' } },
        dust: { object: { wind: { array: 'number' }, size: 'number', color: 'color', opacity: 'number', fraction: 'number' } },
      },
      optional: ['storm'],
    },
  },
  level: {
    object: {
      id: 'string',
      name: 'string',
      atmosphere: 'string',
      playerStart: { array: 'number', min: 3 },
      boxes: {
        array: {
          object: {
            x: 'number',
            y: 'number',
            z: 'number',
            w: 'number',
            h: 'number',
            d: 'number',
            color: 'color',
            nav: 'boolean',
            glow: 'boolean',
            style: { enum: ['losa', 'masa', 'roca', 'ruina', 'cresta'] },
          },
          optional: ['nav', 'glow', 'y', 'style'],
        },
      },
      cylinders: {
        array: { object: { x: 'number', y: 'number', z: 'number', r: 'number', h: 'number', color: 'color', solid: 'boolean' }, optional: ['y', 'solid'] },
      },
      crystals: { array: { object: { x: 'number', y: 'number', z: 'number', r: 'number', h: 'number', color: 'color' }, optional: ['y'] } },
      lamps: { array: { array: 'number', min: 3 } },
      spawns: { array: { array: 'number', min: 3 }, min: 1 },
      pickups: { array: { object: { kind: { enum: ['ammo', 'health'] }, x: 'number', y: 'number', z: 'number' }, optional: ['y'] } },
      anchors: { array: { array: 'number', min: 3 } },
      walls: 'boolean',
      ring: { enum: ['acantilado', 'gradas'] }, // forma del borde
      crown: { object: { x: 'number', y: 'number', z: 'number', r: 'number', h: 'number', color: 'color' } }, // escultura central
    },
    optional: ['cylinders', 'crystals', 'lamps', 'pickups', 'anchors', 'walls', 'ring', 'crown', 'name'],
  },
};

/** Valida todo el contenido; devuelve la lista de errores (vacía si es correcto). */
export function validateContent(c) {
  const errors = [];
  for (const k of Object.keys(SCHEMAS)) if (k !== 'level') validate(c[k], SCHEMAS[k], k, errors);
  // reglas cruzadas
  const ids = new Set(c.missions.map(m => m.id));
  for (const m of c.missions) {
    if (!m.mode && !c.directors[m.id]) errors.push(`missions.${m.id}: falta su tabla en directors.json`);
    if (m.story && !c.story.scenes[m.story]) errors.push(`missions.${m.id}: la historia «${m.story}» no existe`);
    if (m.level && !ids.has(m.level)) errors.push(`missions.${m.id}: el nivel «${m.level}» no existe`);
    if (m.levelData && c.levels && !c.levels.some(l => l.id === m.levelData)) errors.push(`missions.${m.id}: falta src/content/levels/${m.levelData}.json`);
  }
  for (const [mid, phases] of Object.entries(c.directors)) {
    for (const [ph, d] of Object.entries(phases)) {
      for (const kind in d.mix) if (!c.enemies[kind]) errors.push(`directors.${mid}.${ph}: enemigo desconocido «${kind}»`);
      const sum = Object.values(d.mix).reduce((a, b) => a + b, 0);
      if (Math.abs(sum - 1) > 0.02) errors.push(`directors.${mid}.${ph}: la mezcla suma ${sum.toFixed(2)}, debe sumar 1`);
    }
  }
  for (const k in c.progression.shardReward) if (!c.enemies[k]) errors.push(`progression.shardReward: enemigo desconocido «${k}»`);
  for (const lv of c.levels || []) {
    validate(lv, SCHEMAS.level, `levels.${lv.id}`, errors);
    if (lv.atmosphere && !c.atmospheres[lv.atmosphere]) errors.push(`levels.${lv.id}: atmósfera desconocida «${lv.atmosphere}»`);
  }
  for (const t of c.tips) if (!c.i18n[t]) errors.push(`tips: falta la traducción de «${t.slice(0, 40)}…»`);
  const keys = c.weapons.map(w => w.key);
  if (new Set(keys).size !== keys.length) errors.push('weapons: teclas repetidas');
  return errors;
}
