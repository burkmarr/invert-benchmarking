# Utility scripts

This folder contains standalone data-processing, validation, and exploration
utilities. Most scripts use paths configured in their source files; check those
paths and required input data before running them. Several scripts require
Docker, and some also use the GDAL or Tippecanoe container images.

## Habitat and map data

- **`bap.mjs`** — Inspects the BAP geodatabase, then extracts features from its
  `Priority_Habitat_Inventory_England` layer that intersect the LERN boundary.
  It writes `work/bap.geojson` in WGS84, retaining each original feature
  geometry rather than clipping it. Uses **`bap-extract.py`** for the GDAL
  extraction.
- **`bap-extract.py`** — Helper used by `bap.mjs`. It spatially filters the
  geodatabase, checks exact intersections with the LERN boundary, and writes
  the matching features and attributes to GeoJSON.
- **`bap2.mjs`** — Reads `mainhabs` values from `work/bap.geojson`, reports
  feature counts by habitat, separates the features by habitat, and creates a
  PMTiles file for each habitat in `app/data/bap/`.
- **`bap2-extract.py`** — Helper used by `bap2.mjs`. It creates habitat-specific
  GeoJSON files from the `mainhabs` field before they are tiled.
- **`gjson2webgl.mjs`** — Converts eligible GeoJSON files in its configured map
  data folder to PMTiles using Tippecanoe. It skips files that already have a
  corresponding PMTiles output.
- **`shp2webgl.mjs`** — Converts shapefiles in its configured GIS input folder
  from EPSG:27700 to WGS84 GeoJSON, then creates PMTiles outputs.
- **`Dockerfile.gjson2webgl`** — Builds the Tippecanoe Docker image used by the
  GeoJSON/shapefile conversion scripts.

## Data checks and preparation

- **`site-integrity.mjs`** — Calculates polygon areas in `bhs.geojson`, compares
  them with each feature's `Hectares` attribute, and warns when the difference
  exceeds 5%.
- **`site-integrity-shapefile.mjs`** — Performs a similar area-versus-`Hectares`
  check directly on the BHS shapefile.
- **`pre-process-pantheon.mjs`** — Converts Pantheon habitat-trait rows into a
  processed CSV keyed by taxon version key (`tvk`), with each taxon's SAT names
  stored as a JSON array.
- **`moth-recs.mjs`** — Extracts valid GB OS `GridRef` values from the configured
  moth-records CSV, writes them to `work/moth-recs.csv`, and reports the number
  of invalid references.

## Exploration and diagnostics

- **`explore-moths.mjs`** — Prints the column names and first ten records from
  its configured moth-records CSV.
- **`moth-taxa-explore.mjs`** — Compares moth taxon version keys with TanHub
  taxon identifiers and reports how many match.
- **`irecord-test.mjs`** — Prints the column names and first ten records from
  its configured CSV, for inspecting its structure.

## Running

Run a script from the repository root with Node.js, for example:

```powershell
node scripts\utilities\site-integrity.mjs
```

These utilities are not all configured from a common root: some use paths
relative to the script, while others contain absolute local paths. Review each
script's path constants before running it on another machine.
