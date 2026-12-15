// Pure grade arithmetic: no DOM, no storage. Works internally in whole grid steps.
export const EPS = 1e-9;
export const STEPS = [1, 0.5, 0.25, 0.1];
export const MODES = ['ceil', 'round', 'floor'];

export function decimalsOf(step) {
  return Math.max(0, String(step).split('.')[1]?.length ?? 0);
}

const fmt = (n) => String(n).replace('.', ',');
const isMultiple = (value, step) => {
  const q = value / step;
  return Math.abs(q - Math.round(q)) <= EPS;
};

export function validateConfig(config) {
  const errors = [];
  const { maxPoints, step, roundingMode, thresholds } = config ?? {};
  if (!(typeof maxPoints === 'number' && Number.isFinite(maxPoints) && maxPoints > 0)) {
    errors.push('Die Maximalpunktzahl muss eine Zahl größer als 0 sein');
  } else if (STEPS.includes(step) && !isMultiple(maxPoints, step)) {
    const fit = STEPS.find((s) => isMultiple(maxPoints, s));
    errors.push(
      fit
        ? `${fmt(maxPoints)} Punkte brauchen das Raster ${fmt(fit)}`
        : `${fmt(maxPoints)} Punkte passen auf kein Raster`,
    );
  }
  if (!STEPS.includes(step)) errors.push('Das Raster muss 1, 0,5, 0,25 oder 0,1 sein');
  if (!MODES.includes(roundingMode)) errors.push('Die Rundung muss ceil, round oder floor sein');
  if (!Array.isArray(thresholds) || thresholds.length === 0) {
    errors.push('Die Skala braucht mindestens eine Stufe');
  } else if (!thresholds.every((t) => Number.isFinite(t?.minPercent))) {
    errors.push('Jede Stufe braucht eine Prozentzahl');
  } else {
    const pcts = thresholds.map((t) => t.minPercent);
    if (pcts.some((p, i) => i > 0 && p >= pcts[i - 1])) {
      errors.push('Die Schwellen müssen streng fallend sein');
    }
    if (pcts[0] > 100) errors.push('Die erste Stufe darf höchstens 100 Prozent haben');
    if (pcts[pcts.length - 1] !== 0) errors.push('Die letzte Stufe muss bei 0 Prozent beginnen');
  }
  return { ok: errors.length === 0, errors };
}

function toSteps(rawSteps, mode) {
  if (mode === 'ceil') return Math.ceil(rawSteps - EPS);
  if (mode === 'round') return Math.floor(rawSteps + 0.5 + EPS);
  return Math.floor(rawSteps + EPS);
}

export function computeBands(config) {
  const { ok, errors } = validateConfig(config);
  if (!ok) throw new RangeError(errors.join('; '));
  const { maxPoints, step, roundingMode, thresholds } = config;
  const dec = decimalsOf(step);
  const pts = (steps) => Number((steps * step).toFixed(dec));
  let prevMinSteps = Math.round(maxPoints / step) + 1; // so the top row ends at maxPoints
  return thresholds.map((t) => {
    const minSteps = toSteps((maxPoints * t.minPercent) / (100 * step), roundingMode);
    const band = { label: t.label, minPercent: t.minPercent, isDeficit: Boolean(t.isDeficit) };
    const maxSteps = prevMinSteps - 1;
    if (minSteps > maxSteps) {
      return { ...band, min: null, max: null, unreachable: true, width: null };
    }
    prevMinSteps = minSteps;
    return {
      ...band,
      min: pts(minSteps),
      max: pts(maxSteps),
      unreachable: false,
      width: maxSteps - minSteps + 1,
    };
  });
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const roundTo = (n, d) => Number(n.toFixed(d));

export function evaluateScore(config, score, bands = computeBands(config)) {
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0) {
    throw new RangeError('Der Punktwert muss eine Zahl von 0 oder mehr sein');
  }
  const { maxPoints, step } = config;
  const isBonus = score > maxPoints + EPS;
  const reachable = bands.map((b, i) => ({ b, i })).filter(({ b }) => !b.unreachable);
  const pos = isBonus ? 0 : reachable.findIndex(({ b }) => b.min <= score + EPS);
  const { b, i } = reachable[pos];
  const q = score / step;
  return {
    index: i,
    label: b.label,
    isDeficit: b.isDeficit,
    percent: round2((score / maxPoints) * 100),
    pointsToNext: pos === 0 ? null : roundTo(reachable[pos - 1].b.min - score, 9),
    isBonus,
    precisionWarning: Math.abs(q - Math.round(q)) > EPS,
  };
}

// Linear interpolation through anchors [[index, percent], ...] over n rows.
function interpolate(n, anchors) {
  return Array.from({ length: n }, (_, i) => {
    const k = Math.max(0, anchors.findLastIndex(([at]) => at <= i));
    const [a0, p0] = anchors[Math.min(k, anchors.length - 2)];
    const [a1, p1] = anchors[Math.min(k, anchors.length - 2) + 1];
    return round2(p0 + ((p1 - p0) * (i - a0)) / (a1 - a0));
  });
}

export function buildParametricScale({ system, model, topPct, passPct, failPct }) {
  const six = system === '6';
  if (!six && system !== '16') throw new RangeError('Das System muss 6 oder 16 sein');
  const n = six ? 6 : 16;
  let anchors;
  if (model === 'linear') {
    anchors = [[0, topPct], [n - 1, 0]];
  } else if (model === 'knick') {
    anchors = six
      ? [[0, topPct], [3, passPct], [4, failPct], [5, 0]]
      : [[0, topPct], [10, passPct], [14, failPct], [15, 0]];
  } else {
    throw new RangeError('Das Modell muss linear oder knick sein');
  }
  const vals = anchors.map(([, p]) => p);
  if (!vals.every((p, i) => Number.isFinite(p) && (i === 0 || p < vals[i - 1]))) {
    throw new RangeError('Die Ankerwerte müssen streng fallend und größer als 0 sein');
  }
  return interpolate(n, anchors).map((minPercent, i) => ({
    label: String(six ? i + 1 : 15 - i),
    minPercent,
    isDeficit: six ? i >= 4 : i >= 11, // 6er: Note 5 und 6; 16er: 4 NP und darunter
  }));
}
