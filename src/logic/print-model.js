// Pure model for the print sheets: the point list of the Spickzettel and its split into pages and columns. No DOM.
import { computeBands, decimalsOf, evaluateScore } from './grade-engine.js';

export const MAX_ROWS = 400;
export const ROWS_PER_COLUMN = 44; // fits under the header on A4 at 9 pt

// Cheap (no loop): callers check spickzettelLayout(spickzettelRowCount(config)).tooMany before building rows.
export const spickzettelRowCount = ({ maxPoints, step }) => Math.round(maxPoints / step) + 1;

// Every grid value from maxPoints down to 0 with its grade label. Computes what it is given; the caller guards the size.
export function spickzettelRows(config) {
  const bands = computeBands(config);
  const dec = decimalsOf(config.step);
  const rows = [];
  for (let i = spickzettelRowCount(config) - 1; i >= 0; i -= 1) {
    const score = Number((i * config.step).toFixed(dec));
    rows.push({ score, label: evaluateScore(config, score, bands).label });
  }
  return rows;
}

export function spickzettelLayout(rowCount) {
  return { columns: Math.min(6, Math.max(2, Math.ceil(rowCount / ROWS_PER_COLUMN))), tooMany: rowCount > MAX_ROWS };
}

// pages -> columns -> rows. Columns fill top to bottom, then the next column, then the next page.
export function spickzettelPages(rows, columns, rowsPerColumn = 50) {
  const perPage = columns * rowsPerColumn;
  const pages = [];
  for (let start = 0; start < rows.length; start += perPage) {
    const page = [];
    for (let c = 0; c < columns && start + c * rowsPerColumn < rows.length; c += 1) {
      const from = start + c * rowsPerColumn;
      page.push(rows.slice(from, Math.min(from + rowsPerColumn, start + perPage, rows.length)));
    }
    pages.push(page);
  }
  return pages;
}
