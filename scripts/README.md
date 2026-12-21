# Scripts

## `generate-site-data.mjs`

Generates SAT occurrence summaries from the combined, preprocessed
`data/preprocessed/records.csv`. It looks up SAT assignments in the TanHub taxa
file first, falling back to the Pantheon taxa file only when a TVK is absent
from TanHub.

The script writes:

- `map/data/benchmarking/sat-totals.txt` — record-processing totals and unique
  taxa counts per SAT for the preprocessed records.
- `map/data/benchmarking/sat-sites-bhs.csv`
- `map/data/benchmarking/sat-sites-sssi-in-lern.csv`
- `map/data/benchmarking/sat-sites-tetrads.csv`
- `map/data/benchmarking/sat-sites-monads.csv`
- `map/data/benchmarking/site-taxa.csv` — unique site/taxon pairs with columns
  `site` and `tvk`. The `site` value is the `siteId` from the site reports.

The site reports count records within each configured boundary. Grid references
are converted from British National Grid to WGS84; an indexed spatial search
followed by an exact point-in-polygon check identifies matching sites. Each
site report has a sequential `siteId` unique across the site types, alongside
the site name. It includes a distinct-taxa count for each SAT, the number of SATs
represented (`satN`), the sum of per-SAT distinct-taxa counts (`satTaxaN`), and
general record totals (`recsN` and `recsSatN`). A taxon assigned to multiple
SATs contributes to each SAT's count and therefore may be counted more than
once in `satTaxaN`.

### Running

From the repository root:

```powershell
node scripts\generate-site-data.mjs
```

The input CSV and GeoJSON locations, expected column names, reporting period,
and output paths are configured in the script. Its current input paths are
absolute Windows paths, so update them before running on another machine.

## `preprocess-records.mjs`

Combines the configured TanHub and moth occurrence files into
`data/preprocessed/records.csv` and `map/data/records/records.pmtiles`. It keeps
records from the most recent 50 years, resolves each record's TVK through its
taxa file when required, and outputs unique taxon/grid-reference pairs with the
CSV columns `tvk`, `name`, and `gridref`. References coarser than an OS
six-figure (100 m) reference and references outside the GB OS grid are excluded;
finer references are reduced to six figures by keeping the first three digits
of each easting and northing component. Repeated records for the same TVK and
100 m grid square are emitted once. The centre of each grid square must fall
within `data/sites/lern.geojson` to be included in either output.

The PMTiles archive is generated from the resulting CSV and contains one WGS 84
point per CSV row, located at the centre of its 100 m grid square, with `tvk`,
`name`, and `gridref` properties. Docker must be running; on first use, the
script builds the shared Tippecanoe image from
`scripts/utilities/Dockerfile.gjson2webgl`.

Run it from the repository root:

```powershell
node scripts\preprocess-records.mjs
```

## `generate-status.mjs`

Generates a combined Lancaster rarity-status CSV at
`map/data/benchmarking/lern-taxa-status.csv` from TanHub and moth occurrence
records. Results are combined by TVK, with tetrads deduplicated across both
sources. The script ignores records with unparseable dates, records older than
50 years, and grid references too coarse to identify a tetrad. Eligible grid
references are mapped to tetrad polygons in `map/data/bm-layers/tetrads.geojson`;
references outside that tetrad coverage are excluded.

The output has the columns `tvk`, `taxon`, `gbstatus`, `tetrads`, and
`tpercent`. National status is read directly from the TanHub taxonomy and moth
status index files; TanHub values are checked for `NR` and `NS`, while moth
values are mapped from `Nationally Rare` and `Nationally Scarce`. Conflicting
nonblank statuses for the same TVK are errors. Taxa are keyed by TVK, and
`tetrads` counts the distinct represented tetrads for each taxon. `tpercent` is
that count divided by the number of unique tetrad references in the GeoJSON,
expressed to two decimal places. When a record identifier differs from the
taxa-file TVK field, the script joins through the configured taxa link field.

Run it from the repository root:

```powershell
node scripts\generate-status.mjs
```

The source file paths and column names are configured in the script; the
current record and taxa paths are absolute Windows paths.
