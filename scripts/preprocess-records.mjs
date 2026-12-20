import { parse } from 'csv-parse';
import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const outputFile = "E:\\Tanyptera\\benchmarking\\data\\preprocessed\\records.csv";
const lastNYears = 50;
const currentYear = new Date().getFullYear();
const recordProgressInterval = 10000;

const dataDefs = {
    tanhub: {
        recs: "E:\\Tanyptera\\benchmarking\\data\\TanHub records\\occurrences-lern-2026-11-17.csv",
        taxa: "E:\\Tanyptera\\benchmarking\\data\\TanHub taxa\\taxa-2026-11-17.csv",
        recsDateFld: "From date",
        recsGrFld: "Grid ref",
        recsLinkFld: "Exact taxon ID",
        recsNameFld: "Scientific name",
        taxaLinkFld: "Taxon ID",
        taxaTvkFld: "Scientific name identifier",
    },
    moth: {
        recs: "E:\\Tanyptera\\benchmarking\\data\\Moth records\\Mapmate_records_final_except_stage-2026-11-05.csv",
        taxa: "E:\\Tanyptera\\benchmarking\\data\\Pantheon\\pantheon-traits-processed.csv",
        recsDateFld: "RecordDate",
        recsGrFld: "OSGridRef",
        recsLinkFld: "Taxon_version_key",
        recsNameFld: "Taxon",
        taxaLinkFld: "tvk",
        taxaTvkFld: "tvk",
    },
};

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

function parseYear(value) {
    const match = value?.match(/(?:^|[^\d])(\d{4})(?=$|[^\d])/);
    if (!match) return null;

    const year = Number(match[1]);
    return year > 0 ? year : null;
}

function normalizeGridRef(value) {
    const gridRef = value?.trim().toUpperCase().replace(/\s+/g, '');
    const match = gridRef && /^([A-HJ-Z]{2})(\d{0,10})$/.exec(gridRef);
    if (!match || match[2].length < 6 || match[2].length % 2 !== 0) return null;
    return `${match[1]}${match[2].slice(0, 6)}`;
}

async function loadTvksByTaxonLink(dataDef, group) {
    if (dataDef.taxaLinkFld === dataDef.taxaTvkFld) return null;

    const tvksByTaxonLink = new Map();
    console.log(`${group}: loading taxon TVK mappings`);
    for await (const record of createCsvParser(dataDef.taxa, [
        dataDef.taxaLinkFld,
        dataDef.taxaTvkFld,
    ])) {
        const taxonLink = record[dataDef.taxaLinkFld]?.trim();
        const tvk = record[dataDef.taxaTvkFld]?.trim();
        if (!taxonLink || !tvk) continue;

        const existingTvk = tvksByTaxonLink.get(taxonLink);
        if (existingTvk && existingTvk !== tvk) {
            throw new Error(`Taxon link "${taxonLink}" maps to multiple TVKs in ${dataDef.taxa}.`);
        }
        tvksByTaxonLink.set(taxonLink, tvk);
    }
    console.log(`${group}: loaded ${tvksByTaxonLink.size.toLocaleString()} taxon TVK mappings`);
    return tvksByTaxonLink;
}

function escapeCsv(value) {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const uniqueRows = new Set();
const outputRows = [['tvk', 'name', 'gridref']];
for (const [group, dataDef] of Object.entries(dataDefs)) {
    const startedAt = Date.now();
    const tvksByTaxonLink = await loadTvksByTaxonLink(dataDef, group);
    const counts = {
        records: 0,
        invalidYear: 0,
        tooOld: 0,
        unusableGridRef: 0,
        missingTvk: 0,
        duplicates: 0,
    };
    const uniqueRowsBefore = outputRows.length;

    console.log(`${group}: reading occurrence records from ${dataDef.recs}`);
    for await (const record of createCsvParser(dataDef.recs, [
        dataDef.recsDateFld,
        dataDef.recsGrFld,
        dataDef.recsLinkFld,
        dataDef.recsNameFld,
    ])) {
        counts.records += 1;
        if (counts.records % recordProgressInterval === 0) {
            console.log(`${group}: ${counts.records.toLocaleString()} records processed`);
        }

        const year = parseYear(record[dataDef.recsDateFld]);
        if (year === null) {
            counts.invalidYear += 1;
            continue;
        }
        if (year < currentYear - lastNYears) {
            counts.tooOld += 1;
            continue;
        }

        const gridref = normalizeGridRef(record[dataDef.recsGrFld]);
        if (!gridref) {
            counts.unusableGridRef += 1;
            continue;
        }

        const taxonLink = record[dataDef.recsLinkFld]?.trim();
        const tvk = tvksByTaxonLink
            ? tvksByTaxonLink.get(taxonLink)
            : taxonLink;
        if (!tvk) {
            counts.missingTvk += 1;
            continue;
        }

        const row = [
            tvk,
            record[dataDef.recsNameFld]?.trim() ?? '',
            gridref,
        ];
        const rowKey = JSON.stringify([row[0], row[2]]);
        if (uniqueRows.has(rowKey)) {
            counts.duplicates += 1;
            continue;
        }

        uniqueRows.add(rowKey);
        outputRows.push(row);
    }

    console.log(
        `${group}: processed ${counts.records.toLocaleString()} records in `
        + `${((Date.now() - startedAt) / 1000).toFixed(1)} seconds `
        + `(${(outputRows.length - uniqueRowsBefore).toLocaleString()} unique rows added; `
        + `invalid year: ${counts.invalidYear.toLocaleString()}, `
        + `older than ${lastNYears} years: ${counts.tooOld.toLocaleString()}, `
        + `coarser than six-figure grid ref or invalid: ${counts.unusableGridRef.toLocaleString()}, `
        + `missing TVK: ${counts.missingTvk.toLocaleString()}, `
        + `duplicate rows: ${counts.duplicates.toLocaleString()})`,
    );
}

await mkdir(dirname(outputFile), { recursive: true });
console.log(`Writing ${outputRows.length - 1} unique records to ${outputFile}`);
await writeFile(
    outputFile,
    `${outputRows.map(row => row.map(escapeCsv).join(',')).join('\n')}\n`,
    { encoding: 'utf8', flag: 'w' },
);
console.log(`Wrote ${outputRows.length - 1} unique records to ${outputFile}`);
