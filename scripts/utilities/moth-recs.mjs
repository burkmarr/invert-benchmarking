import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { parse } from 'csv-parse';
import { gridRefToWgs84 } from './gridref-to-wgs84.mjs';

const recs = 'E:\\Tanyptera\\benchmarking\\data\\Moth records\\Mapmate_records_final_except_stage-2026-11-05.csv';
const output = 'E:\\Tanyptera\\benchmarking\\work\\moth-recs.csv';
const gridRefColumn = 'OSGridRef';
const temporaryOutput = `${output}.tmp-${process.pid}`;

function createCsvParser(filePath, requiredColumns) {
	return createReadStream(filePath).pipe(parse({
		bom: true,
		columns: headers => {
			for (const column of requiredColumns) {
				if (!headers.includes(column)) {
					throw new Error(`Column "${column}" not found in ${filePath}`);
				}
			}
			return headers;
		},
		skip_empty_lines: true,
	}));
}

function escapeCsv(value) {
	const text = String(value);
	return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

let processedRecords = 0;
let invalidGridRefs = 0;
let validGridRefs = 0;

async function* createGridRefCsv() {
	yield 'GridRef\n';
	for await (const record of createCsvParser(recs, [gridRefColumn])) {
		const gridRef = record[gridRefColumn] ?? '';
		processedRecords += 1;
		if (!gridRefToWgs84(gridRef)) {
			invalidGridRefs += 1;
			continue;
		}

		validGridRefs += 1;
		yield `${escapeCsv(gridRef)}\n`;
	}
}

await mkdir(dirname(output), { recursive: true });
try {
	await pipeline(
		Readable.from(createGridRefCsv()),
		createWriteStream(temporaryOutput, { encoding: 'utf8' }),
	);
	await rename(temporaryOutput, output);
} finally {
	await rm(temporaryOutput, { force: true });
}

console.log(`Processed ${processedRecords.toLocaleString()} records.`);
console.log(`Valid GridRef values: ${validGridRefs.toLocaleString()}.`);
console.log(`Invalid GridRef values: ${invalidGridRefs.toLocaleString()}.`);
