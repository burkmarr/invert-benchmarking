
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { parse } from 'csv-parse';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import proj4 from 'proj4';
import RBush from 'rbush';

const recordsInput = "E:\\Tanyptera\\benchmarking\\data\\preprocessed\\records.csv";
const pantheon = "E:\\Tanyptera\\benchmarking\\data\\Pantheon\\pantheon-traits-processed.csv";
const tanHubTaxa = "E:\\Tanyptera\\benchmarking\\data\\TanHub taxa\\taxa-2026-11-17.csv";

const siteDefs = {
    bhs: {
        file: "E:\\Tanyptera\\benchmarking\\data\\sites\\bhs.geojson",
        nameFld: "SiteName",
        fileOutSuffix: "bhs"
    },
    sssi: {
        file: "E:\\Tanyptera\\benchmarking\\data\\sites\\sssi-in-lern.geojson",
        nameFld: "SSSI_NAME",
        fileOutSuffix: "sssi-in-lern"
    },
    tetrads: {
        file: "E:\\Tanyptera\\benchmarking\\data\\sites\\tetrads.geojson",
        nameFld: "GridRef",
        fileOutSuffix: "tetrads"
    },
    monads: {
        file: "E:\\Tanyptera\\benchmarking\\data\\sites\\monads.geojson",
        nameFld: "GridRef",
        fileOutSuffix: "monads"
    }
}

const reportTxt = "E:\\Tanyptera\\benchmarking\\map\\data\\benchmarking\\sat-totals.txt";
const sitesReportCsv = "E:\\Tanyptera\\benchmarking\\map\\data\\benchmarking\\sat-sites-<suffix>.csv";
const siteTaxaCsv = "E:\\Tanyptera\\benchmarking\\map\\data\\benchmarking\\site-taxa.csv";
const osgb36Crs = '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +datum=OSGB36 +units=m +no_defs';

function createCsvParser(filePath, requiredColumns) {
    return createReadStream(filePath).pipe(parse({
        bom: true,
        columns: (headers) => {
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

function parseSats(value, filePath, taxonKey) {
    const text = value?.trim();
    if (!text) return [];

    const sats = JSON.parse(text);
    if (!Array.isArray(sats) || !sats.every(sat => typeof sat === 'string')) {
        throw new Error(`Expected a JSON array of SAT names for taxon "${taxonKey}" in ${filePath}`);
    }

    return [...new Set(sats.map(sat => sat.trim()).filter(Boolean))];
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
    const scale = 10 ** (5 - digitsPerAxis);
    const easting = easting100km * 100000
        + (Number(match[2].slice(0, digitsPerAxis)) || 0) * scale
        + scale / 2;
    const northing = northing100km * 100000
        + (Number(match[2].slice(digitsPerAxis)) || 0) * scale
        + scale / 2;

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

    return [longitude, latitude];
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

const siteAnalyses = new Map();
for (const [siteType, siteDef] of Object.entries(siteDefs)) {
    const startedAt = Date.now();
    console.log(`${siteType}: loading site boundaries from ${siteDef.file}`);
    const siteGeoJson = JSON.parse(await readFile(siteDef.file, 'utf8'));
    if (!Array.isArray(siteGeoJson.features)) {
        throw new Error(`No feature collection found in ${siteDef.file}`);
    }

    const siteIndex = new RBush();
    siteIndex.load(siteGeoJson.features.map((feature) => {
        if (!['Polygon', 'MultiPolygon'].includes(feature.geometry?.type)) {
            throw new Error(`Unsupported site geometry type: ${feature.geometry?.type}`);
        }
        const rawSiteName = feature.properties?.[siteDef.nameFld];
        const siteName = rawSiteName == null ? '' : String(rawSiteName).trim();
        if (!siteName) {
            throw new Error(`Missing site name field "${siteDef.nameFld}" in ${siteDef.file}`);
        }
        return {
            ...getBounds(feature.geometry.coordinates),
            feature,
            siteName,
        };
    }));
    siteAnalyses.set(siteType, {
        definition: siteDef,
        index: siteIndex,
        siteCountsByName: new Map(),
    });
    console.log(
        `${siteType}: loaded ${siteGeoJson.features.length.toLocaleString()} site boundaries `
        + `in ${((Date.now() - startedAt) / 1000).toFixed(1)} seconds`,
    );
}

const siteReportSats = new Set();
const noSats = new Set();
function countRecordAtSites(gridRef, sats, tvk) {
    const satValues = sats ?? noSats;
    for (const sat of satValues) siteReportSats.add(sat);

    const point = gridRefToWgs84(gridRef);
    if (!point) return;

    const [longitude, latitude] = point;
    for (const siteAnalysis of siteAnalyses.values()) {
        const candidates = siteAnalysis.index.search({
            minX: longitude,
            minY: latitude,
            maxX: longitude,
            maxY: latitude,
        });
        const overlappingSiteNames = new Set();
        for (const candidate of candidates) {
            if (booleanPointInPolygon(point, candidate.feature)) {
                overlappingSiteNames.add(candidate.siteName);
            }
        }

        for (const siteName of overlappingSiteNames) {
            const siteCountsByName = siteAnalysis.siteCountsByName;
            const siteCounts = siteCountsByName.get(siteName) ?? {
                countsBySat: new Map(),
                tvks: new Set(),
                recsN: 0,
                recsSatN: 0,
            };
            if (tvk) siteCounts.tvks.add(tvk);
            siteCounts.recsN += 1;
            if (satValues.size > 0) {
                siteCounts.recsSatN += 1;
            }

            for (const sat of satValues) {
                const taxa = siteCounts.countsBySat.get(sat) ?? new Set();
                taxa.add(tvk);
                siteCounts.countsBySat.set(sat, taxa);
            }
            siteCountsByName.set(siteName, siteCounts);
        }
    }
}

async function countUniqueTaxaBySat() {
    const startedAt = Date.now();
    const satsByTvk = new Map();
    const tanHubSatTvks = new Set();
    console.log(`Loading TanHub SAT assignments from ${tanHubTaxa}`);
    for await (const record of createCsvParser(tanHubTaxa, [
        'Scientific name identifier',
        'Pantheon SAT',
    ])) {
        const tvk = record['Scientific name identifier']?.trim();
        if (!tvk) continue;

        const sats = parseSats(record['Pantheon SAT'], tanHubTaxa, tvk);
        const taxonSats = satsByTvk.get(tvk) ?? new Set();
        for (const sat of sats) taxonSats.add(sat);
        satsByTvk.set(tvk, taxonSats);
        if (sats.length > 0) tanHubSatTvks.add(tvk);
    }
    console.log(
        `Loaded TanHub taxon matches for ${satsByTvk.size.toLocaleString()} TVKs `
        + `(${tanHubSatTvks.size.toLocaleString()} with SAT values)`,
    );

    let pantheonFallbackTvks = 0;
    let pantheonFallbackSatTvks = 0;
    console.log(`Loading Pantheon SAT assignments for TVKs not found in TanHub`);
    for await (const record of createCsvParser(pantheon, ['tvk', 'sats'])) {
        const tvk = record.tvk?.trim();
        if (!tvk || satsByTvk.has(tvk)) continue;

        const sats = parseSats(record.sats, pantheon, tvk);
        satsByTvk.set(tvk, new Set(sats));
        pantheonFallbackTvks += 1;
        if (sats.length > 0) pantheonFallbackSatTvks += 1;
    }
    console.log(
        `Loaded Pantheon fallback data for ${pantheonFallbackTvks.toLocaleString()} TVKs `
        + `(${pantheonFallbackSatTvks.toLocaleString()} with SAT values)`,
    );

    const taxaBySat = new Map();
    const recordCounts = {
        total: 0,
        includedWithSat: 0,
        includedWithoutSat: 0,
    };
    console.log(`Processing preprocessed records from ${recordsInput}`);
    for await (const record of createCsvParser(recordsInput, ['tvk', 'name', 'gridref'])) {
        recordCounts.total += 1;
        if (recordCounts.total % 100000 === 0) {
            console.log(`${recordCounts.total.toLocaleString()} preprocessed records processed`);
        }

        const tvk = record.tvk?.trim();
        const sats = tvk ? satsByTvk.get(tvk) : undefined;
        if (sats?.size) {
            recordCounts.includedWithSat += 1;
        } else {
            recordCounts.includedWithoutSat += 1;
        }
        countRecordAtSites(record.gridref, sats, tvk);

        for (const sat of sats ?? []) {
            const taxa = taxaBySat.get(sat) ?? new Set();
            taxa.add(tvk);
            taxaBySat.set(sat, taxa);
        }
    }

    console.log(
        `Finished ${recordCounts.total.toLocaleString()} preprocessed records `
        + `in ${((Date.now() - startedAt) / 1000).toFixed(1)} seconds`,
    );
    return { taxaBySat, recordCounts };
}

function formatReportSection(taxaBySat, recordCounts) {
    const lines = [
        'Preprocessed records:',
        `  Records: ${recordCounts.total.toLocaleString()}`,
        `  Records with a SAT value: ${recordCounts.includedWithSat.toLocaleString()}`,
        `  Records without a SAT value: ${recordCounts.includedWithoutSat.toLocaleString()}`,
        '  Unique taxa per SAT:',
    ];
    if (taxaBySat.size === 0) {
        lines.push('    No matching taxa with SAT values');
    } else {
        for (const [sat, taxa] of [...taxaBySat].sort(([first], [second]) => first.localeCompare(second))) {
            lines.push(`    ${sat}: ${taxa.size}`);
        }
    }
    return lines.join('\n');
}

const { taxaBySat, recordCounts } = await countUniqueTaxaBySat();
const report = `${formatReportSection(taxaBySat, recordCounts)}\n`;
await writeFile(reportTxt, report, 'utf8');
console.log(report);

function escapeCsv(value) {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const siteSatNames = [...siteReportSats].sort((first, second) => first.localeCompare(second));
let nextSiteId = 1;
const siteTaxaRows = [['site', 'tvk']];
for (const [siteType, siteAnalysis] of siteAnalyses) {
    const startedAt = Date.now();
    const siteCountsByName = siteAnalysis.siteCountsByName;
    const siteRows = [
        ['siteId', 'site', ...siteSatNames, 'satN', 'satTaxaN', 'recsN', 'recsSatN'],
        ...[...siteCountsByName]
            .sort(([first], [second]) => first.localeCompare(second))
            .map(([siteName, siteCounts]) => {
                const siteId = nextSiteId;
                nextSiteId += 1;
                for (const tvk of [...siteCounts.tvks].sort()) {
                    siteTaxaRows.push([siteId, tvk]);
                }
                const satCounts = [...siteCounts.countsBySat.values()];
                return [
                    siteId,
                    siteName,
                    ...siteSatNames.map(sat => siteCounts.countsBySat.get(sat)?.size ?? ''),
                    satCounts.length,
                    satCounts.reduce((total, taxa) => total + taxa.size, 0),
                    siteCounts.recsN,
                    siteCounts.recsSatN,
                ];
            }),
    ];
    const outputFile = sitesReportCsv.replace('<suffix>', siteAnalysis.definition.fileOutSuffix);
    await writeFile(
        outputFile,
        `${siteRows.map(row => row.map(escapeCsv).join(',')).join('\n')}\n`,
        'utf8',
    );
    console.log(
        `${siteType}: wrote ${outputFile} in ${((Date.now() - startedAt) / 1000).toFixed(1)} seconds`,
    );
}

await writeFile(
    siteTaxaCsv,
    `${siteTaxaRows.map(row => row.map(escapeCsv).join(',')).join('\n')}\n`,
    'utf8',
);
console.log(`Wrote ${siteTaxaRows.length - 1} site/taxon pairs to ${siteTaxaCsv}`);