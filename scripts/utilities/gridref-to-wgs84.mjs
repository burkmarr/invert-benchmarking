import proj4 from 'proj4';

const osgb36Crs = '+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +datum=OSGB36 +units=m +no_defs';
const maxBritishGridEasting = 700000;
const maxBritishGridNorthing = 1300000;

export function gridRefToWgs84(value) {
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

    if (
        easting < 0
        || easting > maxBritishGridEasting
        || northing < 0
        || northing > maxBritishGridNorthing
    ) {
        return null;
    }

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
