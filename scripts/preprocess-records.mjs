import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { spawn, spawnSync } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse';
import RBush from 'rbush';
import { gridRefToWgs84 } from './utilities/gridref-to-wgs84.mjs';

const outputFile = "E:\\Tanyptera\\benchmarking\\data\\preprocessed\\records.csv";
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, '..');
const lernBoundaryFile = resolve(repositoryRoot, 'data', 'sites', 'lern.geojson');
const recordsDirectory = resolve(repositoryRoot, 'app', 'data', 'records');
const outputPmtilesFile = resolve(recordsDirectory, 'records.pmtiles');
const tippecanoeDockerfile = resolve(repositoryRoot, 'scripts', 'utilities', 'Dockerfile.gjson2webgl');
const tippecanoeImage = 'benchmarking-tippecanoe:2.79.0';
const lastNYears = 50;
const currentYear = new Date().getFullYear();
const recordProgressInterval = 10000;

function getBounds(coordinates) {
    const bounds = {
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity,
    };

    function visit(part) {
        if (typeof part[0] === 'number') {
            const [longitude, latitude] = part;
            bounds.minX = Math.min(bounds.minX, longitude);
            bounds.minY = Math.min(bounds.minY, latitude);
            bounds.maxX = Math.max(bounds.maxX, longitude);
            bounds.maxY = Math.max(bounds.maxY, latitude);
            return;
        }
        for (const child of part) visit(child);
    }

    visit(coordinates);
    return bounds;
}

const lernBoundaryGeoJson = JSON.parse(await readFile(lernBoundaryFile, 'utf8'));
if (
    lernBoundaryGeoJson.type !== 'FeatureCollection'
    || !Array.isArray(lernBoundaryGeoJson.features)
    || lernBoundaryGeoJson.features.length === 0
) {
    throw new Error(`The LERN boundary file is not a non-empty FeatureCollection: ${lernBoundaryFile}`);
}
const lernBoundaryIndex = new RBush();
lernBoundaryIndex.load(lernBoundaryGeoJson.features.map(feature => {
    if (
        feature?.type !== 'Feature'
        || !['Polygon', 'MultiPolygon'].includes(feature.geometry?.type)
    ) {
        throw new Error(`The LERN boundary contains an invalid polygon feature: ${lernBoundaryFile}`);
    }
    return {
        ...getBounds(feature.geometry.coordinates),
        feature,
    };
}));
const lernMembershipByGridRef = new Map();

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
    const digitsPerAxis = match[2].length / 2;
    const easting = match[2].slice(0, 3);
    const northing = match[2].slice(digitsPerAxis, digitsPerAxis + 3);
    return `${match[1]}${easting}${northing}`;
}

function isWithinLernArea(gridref, point) {
    const cachedResult = lernMembershipByGridRef.get(gridref);
    if (cachedResult !== undefined) return cachedResult;

    const coordinates = [point.longitude, point.latitude];
    const candidates = lernBoundaryIndex.search({
        minX: point.longitude,
        minY: point.latitude,
        maxX: point.longitude,
        maxY: point.latitude,
    });
    const isWithin = candidates.some(candidate => booleanPointInPolygon(coordinates, candidate.feature));
    lernMembershipByGridRef.set(gridref, isWithin);
    return isWithin;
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

function run(command, args) {
    return new Promise((resolvePromise, rejectPromise) => {
        const child = spawn(command, args, { stdio: 'inherit' });
        child.once('error', rejectPromise);
        child.once('close', (code, signal) => {
            if (code === 0) {
                resolvePromise();
            } else {
                rejectPromise(new Error(
                    `${command} exited with ${signal ? `signal ${signal}` : `code ${code}`}`,
                ));
            }
        });
    });
}

function hasTippecanoeImage() {
    const result = spawnSync('docker', ['image', 'inspect', tippecanoeImage], {
        stdio: 'ignore',
    });
    if (result.error) throw result.error;
    return result.status === 0;
}

async function* createRecordGeoJsonChunks() {
    yield '{"type":"FeatureCollection","features":[';
    let firstFeature = true;
    for await (const record of createCsvParser(outputFile, ['tvk', 'name', 'gridref'])) {
        const tvk = record.tvk.trim();
        const name = record.name.trim();
        const gridref = record.gridref.trim();
        const point = gridRefToWgs84(gridref);
        if (!point) {
            throw new Error(`Unable to convert grid reference "${gridref}" to WGS 84 for TVK "${tvk}".`);
        }

        const feature = {
            type: 'Feature',
            properties: { tvk, name, gridref },
            geometry: {
                type: 'Point',
                coordinates: [point.longitude, point.latitude],
            },
        };
        yield `${firstFeature ? '' : ','}${JSON.stringify(feature)}`;
        firstFeature = false;
    }
    yield ']}\n';
}

async function createRecordsPmtiles() {
    if (outputRows.length === 1) {
        throw new Error('No preprocessed records are available to convert to PMTiles.');
    }

    await mkdir(recordsDirectory, { recursive: true });
    const temporaryGeoJsonName = `records.tmp-${process.pid}.geojson`;
    const temporaryPmtilesName = `records.tmp-${process.pid}.pmtiles`;
    const temporaryGeoJsonFile = join(recordsDirectory, temporaryGeoJsonName);
    const temporaryPmtilesFile = join(recordsDirectory, temporaryPmtilesName);

    try {
        await pipeline(
            Readable.from(createRecordGeoJsonChunks()),
            createWriteStream(temporaryGeoJsonFile, { encoding: 'utf8' }),
        );

        if (!hasTippecanoeImage()) {
            console.log('Building the Tippecanoe Docker image (first run only).');
            await run('docker', [
                'build',
                '--tag',
                tippecanoeImage,
                '--file',
                tippecanoeDockerfile,
                repositoryRoot,
            ]);
        }

        console.log(`Generating PMTiles for ${outputRows.length - 1} record points.`);
        await run('docker', [
            'run',
            '--rm',
            '--volume',
            `${recordsDirectory}:/data`,
            tippecanoeImage,
            '--force',
            '--output',
            `/data/${temporaryPmtilesName}`,
            '--layer',
            'records',
            '-zg',
            '--drop-densest-as-needed',
            '--extend-zooms-if-still-dropping',
            `/data/${temporaryGeoJsonName}`,
        ]);

        await copyFile(temporaryPmtilesFile, outputPmtilesFile);
        const { size } = await stat(outputPmtilesFile);
        console.log(`Wrote ${outputPmtilesFile} (${(size / 1024 / 1024).toFixed(1)} MB).`);
    } finally {
        await rm(temporaryGeoJsonFile, { force: true });
        await rm(temporaryPmtilesFile, { force: true });
    }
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
        outsideLernArea: 0,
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
        const point = gridref ? gridRefToWgs84(gridref) : null;
        if (!point) {
            counts.unusableGridRef += 1;
            continue;
        }
        if (!isWithinLernArea(gridref, point)) {
            counts.outsideLernArea += 1;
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
        + `coarser than six-figure grid ref or outside the GB OS grid: ${counts.unusableGridRef.toLocaleString()}, `
        + `outside LERN area: ${counts.outsideLernArea.toLocaleString()}, `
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
await createRecordsPmtiles();
