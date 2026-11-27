/**
 * Summarise testers' "Download my data" files:
 *
 *   npm run summarize -- testers/*.json
 *
 * Prints markdown tables (see scripts/summary.ts). Keep the files in testers/,
 * which git ignores: they are testers' data, not part of the project.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { formatReport, summarizeExport, type DataExport, type TesterRow } from './summary.ts';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage: npm run summarize -- testers/*.json');
  process.exit(1);
}

const rows: TesterRow[] = [];
for (const file of files) {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8')) as DataExport;
    if (data.app !== 'Math Spear') throw new Error('not a Math Spear download');
    rows.push(summarizeExport(basename(file, '.json'), data));
  } catch (err) {
    console.error(`Skipping ${file}: ${(err as Error).message}`);
  }
}
console.log(formatReport(rows));
