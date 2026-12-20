import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { parse } from 'csv-parse';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import proj4 from 'proj4';
import RBush from 'rbush';
import { fileURLToPath } from 'node:url';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const tetrads = resolve(scriptDirectory, '..', 'map', 'data', 'bm-layers', 'tetrads.geojson');
const outputDirectory = resolve(scriptDirectory, '..', 'map', 'data', 'benchmarking');
const output = resolve(outputDirectory, 'lern-taxa-status.csv');
const lastNYears = 50;
const currentYear = new Date().getFullYear();
const osgb36Crs = '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +datum=OSGB36 +units=m +no_defs';
const dataDefs = {
    tanhub: {
        recs: "E:\\Tanyptera\\benchmarking\\data\\TanHub records\\occurrences-lern-2026-11-17.csv",
        taxa: "E:\\Tanyptera\\benchmarking\\data\\TanHub taxa\\taxa-2026-11-17.csv",
        recsDateFld: "From date",
        recsGrFld: "Grid ref",
        recsLinkFld: "Exact taxon ID",
        recsTaxonNameFld: "Scientific name",
        taxaLinkFld: "Taxon ID",
        taxaTvkFld: "Scientific name identifier",
    },
    moth: {
        recs: "E:\\Tanyptera\\benchmarking\\data\\Moth records\\Mapmate_records_final_except_stage-2026-11-05.csv",
        taxa: "E:\\Tanyptera\\benchmarking\\data\\Pantheon\\pantheon-traits-processed.csv",
        recsDateFld: "RecordDate",
        recsGrFld: "OSGridRef",
        recsLinkFld: "Taxon_version_key",
        recsTaxonNameFld: "Taxon",
        taxaLinkFld: "tvk",
        taxaTvkFld: "tvk",
    },
};
const nationalStatusDefs = {
    tanhub: {
        path: dataDefs.tanhub.taxa,
        tvkFld: dataDefs.tanhub.taxaTvkFld,
        statusFld: "GB Status",
        getGbStatus: value => {
            const statuses = value.split(';');
            if (statuses.some(status => status === 'NR')) return 'nr';
            if (statuses.some(status => status === 'NS')) return 'ns';
            return '';
        },
    },
    moth: {
        path: "E:\\Tanyptera\\benchmarking\\data\\Moth Lancs status 2026-10-06\\Lancs_Moths_status_index_Oct_2026.csv",
        tvkFld: "Taxon Version Key",
        statusFld: "GB Rarity status (fox et al 2019)",
        getGbStatus: value => {
            if (value === 'Nationally Rare') return 'nr';
            if (value === 'Nationally Scarce') return 'ns';
            return '';
        },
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

function createTetradIndex(geojson) {
    if (!Array.isArray(geojson.features)) {
        throw new Error(`No feature collection found in ${tetrads}`);
    }

    const features = [];
    const tetradRefs = new Set();
    for (const feature of geojson.features) {
        const gridRef = feature.properties?.GridRef?.trim().toUpperCase();
        if (!gridRef) throw new Error('A tetrad feature has no GridRef value.');
        if (!['Polygon', 'MultiPolygon'].includes(feature.geometry?.type)) {
            throw new Error(`Unsupported tetrad geometry type: ${feature.geometry?.type}`);
        }

        tetradRefs.add(gridRef);
        features.push({
            ...getBounds(feature.geometry.coordinates),
            feature,
            gridRef,
        });
    }
    if (tetradRefs.size === 0) throw new Error('The tetrad GeoJSON contains no tetrads.');

    const index = new RBush();
    index.load(features);
    return { index, tetradRefs, tetradCount: tetradRefs.size };
}

function gridRefToWgs84(value) {
    const gridRef = value?.trim().toUpperCase().replace(/\s+/g, '');
    const match = gridRef && /^([A-HJ-Z]{2})(\d{0,10})$/.exec(gridRef);
    if (!match || match[2].length % 2 !== 0) return null;

    const firstLetter = match[1].charCodeAt(0) - 65;
    const secondLetter = match[1].charCodeAt(1) - 65;
    const firstIndex = firstLetter > 7 ? firstLetter - 1 : firstLetter;
    const secondIndex = secondLetter > 7 ? secondLetter - 1 : secondLetter;
    const easting100km = ((firstIndex - 2) % 5) * 5 + (secondIndex % 5);
    const northing100km = 19 - Math.floor(firstIndex / 5) * 5 - Math.floor(secondIndex / 5);
    const digitsPerAxis = match[2].length / 2;
    const cellSize = 10 ** (5 - digitsPerAxis);
    const easting = easting100km * 100000
        + (Number(match[2].slice(0, digitsPerAxis)) || 0) * cellSize
        + cellSize / 2;
    const northing = northing100km * 100000
        + (Number(match[2].slice(digitsPerAxis)) || 0) * cellSize
        + cellSize / 2;

    if (easting < 0 || northing < 0) return null;

    const [longitude, latitude] = proj4(osgb36Crs, 'EPSG:4326', [easting, northing]);
    if (
        !Number.isFinite(longitude)
        || !Number.isFinite(latitude)
        || longitude < -180
        || longitude > 180
        || latitude < -90
        || latitude > 90
    ) {
        return null;
    }

    return { longitude, latitude, cellSize };
}

function findTetrad(value, tetradIndex) {
    const normalizedGridRef = value?.trim().toUpperCase().replace(/\s+/g, '');
    if (!normalizedGridRef) return null;

    if (tetradIndex.tetradRefs.has(normalizedGridRef)) return normalizedGridRef;

    const point = gridRefToWgs84(normalizedGridRef);
    if (!point || point.cellSize > 2000) return null;

    const candidates = tetradIndex.index.search({
        minX: point.longitude,
        minY: point.latitude,
        maxX: point.longitude,
        maxY: point.latitude,
    });
    for (const candidate of candidates) {
        if (booleanPointInPolygon([point.longitude, point.latitude], candidate.feature)) {
            return candidate.gridRef;
        }
    }
    return null;
}

async function loadTvksByTaxonLink(dataDef, name) {
    if (dataDef.taxaLinkFld === dataDef.taxaTvkFld) {
        console.log(`${name}: taxa TVK field matches record link field; skipping taxa join`);
        return null;
    }

    const startedAt = Date.now();
    const tvksByTaxonLink = new Map();
    console.log(`${name}: loading taxon TVK mappings`);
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
    console.log(
        `${name}: loaded ${tvksByTaxonLink.size.toLocaleString()} taxon TVK mappings `
        + `in ${((Date.now() - startedAt) / 1000).toFixed(1)} seconds`,
    );
    return tvksByTaxonLink;
}

function escapeCsv(value) {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

async function loadNationalStatuses() {
    const statusesByTvk = new Map();
    for (const [name, dataDef] of Object.entries(nationalStatusDefs)) {
        let rowsProcessed = 0;
        let missingTvks = 0;
        const tvks = new Set();
        const statusCounts = { nr: 0, ns: 0, unclassified: 0 };

        console.log(`${name}: processing GB statuses from ${dataDef.path}`);
        for await (const record of createCsvParser(dataDef.path, [
            dataDef.tvkFld,
            dataDef.statusFld,
        ])) {
            rowsProcessed += 1;
            const tvk = record[dataDef.tvkFld]?.trim() ?? '';
            const gbstatus = dataDef.getGbStatus(record[dataDef.statusFld] ?? '');
            if (gbstatus === 'nr') statusCounts.nr += 1;
            else if (gbstatus === 'ns') statusCounts.ns += 1;
            else statusCounts.unclassified += 1;

            if (!tvk) {
                missingTvks += 1;
                continue;
            }
            tvks.add(tvk);

            const existingStatus = statusesByTvk.get(tvk);
            if (existingStatus && gbstatus && existingStatus !== gbstatus) {
                throw new Error(`Conflicting GB statuses for TVK "${tvk}" in ${dataDef.path}.`);
            }
            if (!existingStatus || gbstatus) statusesByTvk.set(tvk, gbstatus);
        }

        console.log(`${name}: processed ${rowsProcessed.toLocaleString()} rows`);
        console.log(`${name}: unique TVKs ${tvks.size.toLocaleString()}`);
        console.log(
            `${name}: GB status ${statusCounts.nr.toLocaleString()} nr, `
            + `${statusCounts.ns.toLocaleString()} ns, `
            + `${statusCounts.unclassified.toLocaleString()} unclassified`,
        );
        console.log(`${name}: missing TVKs ${missingTvks.toLocaleString()}`);
    }

    console.log(`Loaded national status for ${statusesByTvk.size.toLocaleString()} TVKs`);
    return statusesByTvk;
}

async function processRecords(name, dataDef, tetradIndex, taxa) {
    const tvksByTaxonLink = await loadTvksByTaxonLink(dataDef, name);
    const counts = {
        records: 0,
        invalidYear: 0,
        tooOld: 0,
        missingTvk: 0,
        unusableGridRef: 0,
    };

    const startedAt = Date.now();
    console.log(`${name}: processing occurrence records`);
    for await (const record of createCsvParser(dataDef.recs, [
        dataDef.recsDateFld,
        dataDef.recsGrFld,
        dataDef.recsLinkFld,
        dataDef.recsTaxonNameFld,
    ])) {
        counts.records += 1;
        if (counts.records % 100000 === 0) {
            console.log(`${name}: ${counts.records.toLocaleString()} records processed`);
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

        const taxonLink = record[dataDef.recsLinkFld]?.trim();
        const tvk = tvksByTaxonLink
            ? tvksByTaxonLink.get(taxonLink)
            : taxonLink;
        if (!tvk) {
            counts.missingTvk += 1;
            continue;
        }

        const tetrad = findTetrad(record[dataDef.recsGrFld], tetradIndex);
        if (!tetrad) {
            counts.unusableGridRef += 1;
            continue;
        }

        const taxon = taxa.get(tvk) ?? {
            name: record[dataDef.recsTaxonNameFld]?.trim() ?? '',
            tetrads: new Set(),
        };
        if (!taxon.name) taxon.name = record[dataDef.recsTaxonNameFld]?.trim() ?? '';
        taxon.tetrads.add(tetrad);
        taxa.set(tvk, taxon);
    }
    console.log(
        `${name}: finished ${counts.records.toLocaleString()} records `
        + `in ${((Date.now() - startedAt) / 1000).toFixed(1)} seconds`,
    );

    console.log(
        `${name}: record summary (invalid year: ${counts.invalidYear.toLocaleString()}, `
        + `older than ${lastNYears} years: ${counts.tooOld.toLocaleString()}, `
        + `missing TVK: ${counts.missingTvk.toLocaleString()}, `
        + `unusable/out-of-area grid ref: ${counts.unusableGridRef.toLocaleString()})`,
    );
    return counts;
}

const tetradLoadStartedAt = Date.now();
console.log(`Loading tetrad boundaries from ${tetrads}`);
const tetradIndex = createTetradIndex(JSON.parse(await readFile(tetrads, 'utf8')));
console.log(
    `Loaded ${tetradIndex.tetradCount.toLocaleString()} tetrads `
    + `in ${((Date.now() - tetradLoadStartedAt) / 1000).toFixed(1)} seconds`,
);
await mkdir(outputDirectory, { recursive: true });

const taxa = new Map();
for (const [name, dataDef] of Object.entries(dataDefs)) {
    await processRecords(name, dataDef, tetradIndex, taxa);
}

const statusesByTvk = await loadNationalStatuses();
console.log(`Preparing combined status rows for ${taxa.size.toLocaleString()} taxa`);
let taxaWithoutNationalStatus = 0;
const rows = [
    ['tvk', 'taxon', 'gbstatus', 'tetrads', 'tpercent'],
    ...[...taxa]
        .sort(([first], [second]) => first.localeCompare(second))
        .map(([tvk, taxon]) => {
            const tetradCount = taxon.tetrads.size;
            const tpercent = Number((tetradCount / tetradIndex.tetradCount * 100).toFixed(2));
            const gbstatus = statusesByTvk.get(tvk) ?? '';
            if (!statusesByTvk.has(tvk)) taxaWithoutNationalStatus += 1;
            return [tvk, taxon.name, gbstatus, tetradCount, tpercent.toFixed(2)];
        }),
];

console.log(`Writing ${taxa.size.toLocaleString()} taxa to ${output}`);
await writeFile(
    output,
    `${rows.map(row => row.map(escapeCsv).join(',')).join('\n')}\n`,
    'utf8',
);
console.log(
    `Wrote combined status data for ${taxa.size.toLocaleString()} taxa to ${output} `
    + `(${taxaWithoutNationalStatus.toLocaleString()} taxa had no national-status match)`,
);
