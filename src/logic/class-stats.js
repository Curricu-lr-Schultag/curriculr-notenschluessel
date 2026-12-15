// Class statistics from scores or a tally. Pure: no DOM, nothing is stored.
import { computeBands, evaluateScore } from './grade-engine.js';

const bad = (message) => new RangeError(message);

// One count per band, in band order. Unreachable bands stay at 0.
function countPerBand(config, bands, input) {
  const counts = bands.map(() => 0);
  if (Array.isArray(input?.scores) && input.tally === undefined) {
    for (const score of input.scores) counts[evaluateScore(config, score, bands).index] += 1;
  } else if (Array.isArray(input?.tally) && input.scores === undefined) {
    if (input.tally.length !== bands.length) throw bad('Die Strichliste braucht eine Zahl je Stufe');
    input.tally.forEach((n, i) => {
      if (!Number.isInteger(n) || n < 0) throw bad('Die Strichliste darf nur ganze Zahlen ab 0 enthalten');
      counts[i] = n;
    });
  } else {
    throw bad('Es braucht entweder scores oder tally');
  }
  return counts;
}

export function summarize(config, input) {
  const bands = computeBands(config);
  const counts = countPerBand(config, bands, input);
  const count = counts.reduce((a, b) => a + b, 0);
  const deficitCount = bands.reduce((sum, b, i) => sum + (b.isDeficit ? counts[i] : 0), 0);
  // Only labels that were actually assigned decide whether an average exists ('1+' has none).
  const values = bands.map((b) => Number(b.label));
  const numeric = counts.every((n, i) => n === 0 || Number.isFinite(values[i]));
  const average = count > 0 && numeric ? counts.reduce((s, n, i) => s + (n ? n * values[i] : 0), 0) / count : null;
  return {
    count,
    distribution: bands.map((b, i) => ({ label: b.label, count: counts[i], isDeficit: b.isDeficit })),
    deficitCount,
    deficitQuote: count === 0 ? 0 : deficitCount / count,
    average,
    deficitWarning: deficitCount * 3 > count, // integer test for "more than a third", no float edge
  };
}
