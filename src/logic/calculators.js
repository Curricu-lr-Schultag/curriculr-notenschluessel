// Sonderrechner: reine Rechenfunktionen ohne DOM und Speicher.
import { EPS } from './grade-engine.js';

const clean = (n) => Math.round(n * 1e6) / 1e6; // Gleitkomma-Rauschen vor ceil/floor entfernen
const ROUND = { ceil: Math.ceil, round: Math.round, floor: Math.floor, none: (x) => x };

export function dropTasks(maxPoints, droppedPoints, step) {
  const result = clean(maxPoints - droppedPoints);
  if (result <= 0) throw new RangeError('Nach der Streichung bliebe kein positives Maximum übrig.');
  const q = result / step;
  if (Math.abs(q - Math.round(q)) > EPS) throw new RangeError(`Das neue Maximum ${result} passt nicht zum Punkteraster ${step}.`);
  return result;
}

export function weightedPercent(parts, rounding) {
  let sum = 0;
  let weightSum = 0;
  for (const { raw, max, weight } of parts) {
    if (!(max > 0)) throw new RangeError('Die Höchstpunktzahl eines Teils muss größer als 0 sein.');
    sum += (raw * weight) / max;
    weightSum += weight;
  }
  weightSum = clean(weightSum);
  return { percent: ROUND[rounding](clean(sum)), weightSum, weightWarning: Math.abs(weightSum - 100) > EPS };
}

export const deductNotePoints = (np, amount) => Math.max(0, np - amount);

export const deductGradeRow = (index, rowCount, hasTendency) => Math.min(index + (hasTendency ? 3 : 1), rowCount - 1);
