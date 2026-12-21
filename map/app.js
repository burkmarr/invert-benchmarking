import * as L from 'leaflet';
import html2canvas from 'html2canvas';
import * as maplibregl from 'maplibre-gl';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { Protocol } from 'pmtiles';
import { TabulatorFull as Tabulator } from 'tabulator-tables';

const protocol = new Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);

const benchmarkingLayers = [
	{
		id: 'bhs',
		name: 'BHS',
		file: 'bm-layers/bhs.pmtiles',
		siteProperty: 'SiteName',
		statisticsCsv: 'sat-sites-bhs.csv',
		color: '#18836a',
	},
	{
		id: 'sssi-in-lern',
		name: 'SSSI in LERN',
		file: 'bm-layers/sssi-in-lern.pmtiles',
		siteProperty: 'SSSI_NAME',
		statisticsCsv: 'sat-sites-sssi-in-lern.csv',
		color: '#7856a5',
	},
	{
		id: 'tetrads',
		name: 'Tetrads',
		file: 'bm-layers/tetrads.pmtiles',
		siteProperty: 'GridRef',
		statisticsCsv: 'sat-sites-tetrads.csv',
		color: '#3978b8',
	},
	{
		id: 'monads',
		name: 'Monads',
		file: 'bm-layers/monads.pmtiles',
		siteProperty: 'GridRef',
		statisticsCsv: 'sat-sites-monads.csv',
		color: '#bd5260',
	},
];
const speciesQualityMetricColumns = ['score', 'nr', 'ns', 'lr', 'ls'];
const siteSummaryColumns = ['satN', 'satTaxaN', 'recsN', 'recsSatN'];
const speciesQualityMetricLabels = new Map([
	['score', 'site quality score'],
	['nr', 'nationally rare taxa'],
	['ns', 'nationally scarce taxa'],
	['lr', 'locally rare taxa'],
	['ls', 'locally scarce taxa'],
]);
const speciesQualityHighlightMetricLabels = new Map([
	['score', 'site quality score'],
	['nr', 'NR taxa'],
	['ns', 'NS taxa'],
	['lr', 'LR taxa'],
	['ls', 'LS taxa'],
]);

function getBenchmarkColumnLabel(column) {
	return speciesQualityMetricLabels.get(column) ?? column;
}

function isSpeciesAssemblageTypeColumn(column) {
	return Boolean(column)
		&& column !== 'site'
		&& !speciesQualityMetricColumns.includes(column)
		&& !siteSummaryColumns.includes(column);
}

function isHighlightableSortColumn(mode, column) {
	if (mode === 'top-site-quality') return speciesQualityMetricColumns.includes(column);
	return ['top-percent', 'national-threshold'].includes(mode)
		&& isSpeciesAssemblageTypeColumn(column);
}

const otherLayers = [
	{ id: 'lern', name: 'LERN', file: 'other/lern.pmtiles', color: '#d07a34' },
	{ id: 'sssi', name: 'SSSI', file: 'other/sssi.pmtiles', color: '#9b4f7c' },
];

const bapHabitats = [
	'Blanket bog',
	'Coastal and floodplain grazing marsh',
	'Coastal saltmarsh',
	'Coastal sand dunes',
	'Deciduous woodland',
	'Fragmented heath',
	'Good quality semi improved grassland',
	'Grass moorland',
	'Lakes',
	'Limestone pavement',
	'Lowland calcareous grassland',
	'Lowland dry acid grassland',
	'Lowland fens',
	'Lowland heathland',
	'Lowland meadows',
	'Lowland raised bog',
	'Maritime cliff and slope',
	'Mudflats',
	'No main habitat but additional habitats present',
	'Ponds',
	'Purple moor grass and rush pastures',
	'Reedbeds',
	'Traditional orchard',
	'Upland calcareous grassland',
	'Upland flushes fens and swamps',
	'Upland hay meadow',
	'Upland heathland',
];
const bapColors = [
	'#a65f3f', '#3c8d74', '#3b83a6', '#d2a339', '#687a47', '#8367a8',
	'#ae5f84', '#638e8a', '#a27b3d', '#5270a0', '#8a754f', '#b26c4f',
	'#4b8c63', '#86668d', '#aa8550', '#527c87', '#9d5c62', '#75864a',
	'#7c6b59', '#4b8f91', '#9b6b9d', '#5f7c50', '#a66f3c', '#5678a6',
	'#86734a', '#4e8875', '#a65c79',
];
const bapLayers = bapHabitats.map((name, index) => {
	const id = `bap-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
	return {
		id,
		name,
		file: `bap/${name}.pmtiles`,
		sourceLayer: name,
		color: bapColors[index],
	};
});
const lnrsLayers = [
	{
		id: 'lnrs-apib',
		name: 'Areas of Particular Importance for Biodiversity (APIB)',
		file: 'lnrs/Areas_of_Particular_Importance_for_Biodiversity_(APIB).pmtiles',
		sourceLayer: 'Areas_of_Particular_Importance_for_Biodiversity_(APIB)',
		color: '#a65f3f',
	},
	{
		id: 'lnrs-potential-apib',
		name: 'Areas that Could Become of Particular Importance',
		file: 'lnrs/Areas_that_Could_Become_of_Particular_Importance.pmtiles',
		sourceLayer: 'Areas_that_Could_Become_of_Particular_Importance',
		color: '#527c87',
	},
	{
		id: 'lnrs-potential-measures',
		name: 'Potential Measures',
		file: 'lnrs/PotentialMeasures.pmtiles',
		sourceLayer: 'PotentialMeasures',
		color: '#75864a',
	},
];
const recordLayers = [
	{ id: 'records-nr', name: 'NR records', controlLabel: 'Show NR records', recordStatus: 'nr', color: '#c44e52' },
	{ id: 'records-ns', name: 'NS records', controlLabel: 'Show NS records', recordStatus: 'ns', color: '#dd8452' },
	{ id: 'records-lr', name: 'LR records', controlLabel: 'Show LR records', recordStatus: 'lr', color: '#4c72b0' },
	{ id: 'records-ls', name: 'LS records', controlLabel: 'Show LS records', recordStatus: 'ls', color: '#8172b2' },
].map(layer => ({
	...layer,
	file: 'records/records.pmtiles',
	sourceLayer: 'records',
	siteProperty: 'name',
	geometry: 'point',
}));
const allLayers = [...benchmarkingLayers, ...otherLayers, ...bapLayers, ...lnrsLayers, ...recordLayers];
const benchmarkingLayerIds = new Set(benchmarkingLayers.map(layer => layer.id));
const attributePopupLayerIds = new Set([...bapLayers, ...lnrsLayers, ...recordLayers].map(layer => layer.id));

const basemaps = {
	'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
		maxZoom: 19,
		className: 'basemap-tile-layer',
		crossOrigin: 'anonymous',
		attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
	}),
	'OpenTopoMap': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
		maxZoom: 17,
		className: 'basemap-tile-layer',
		crossOrigin: 'anonymous',
		attribution: '&copy; OpenStreetMap contributors, SRTM | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
	}),
};

const map = L.map('map', {
	minZoom: 2,
	zoomControl: false,
	worldCopyJump: true,
}).setView([54.05, -2.8], 8);
const lernBoundaryBounds = L.latLngBounds(
	[53.48278165, -3.08454577],
	[54.23956838, -2.04507549],
);

document.querySelector('#recentre-map').addEventListener('click', () => {
	const padding = L.point(24, 24);
	const zoom = map.getBoundsZoom(lernBoundaryBounds, false, padding) + 1;
	map.setView(lernBoundaryBounds.getCenter(), zoom);
});

L.control.zoom({ position: 'topright' }).addTo(map);
L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 120 }).addTo(map);

const basemapGreyscaleControl = document.querySelector('#basemap-greyscale');
const basemapOpacityInput = document.querySelector('#basemap-opacity');
const basemapOpacityValue = document.querySelector('#basemap-opacity-value');
const mapStatus = document.querySelector('#map-status');
const mapShell = document.querySelector('.map-shell');
const mapLoadingIndicator = document.querySelector('#map-loading');
const mapLoadingMessage = document.querySelector('#map-loading-message');
const basemapDisplayOptionsStorageKey = 'site-explorer.basemap-options.v1';

function defaultBasemapDisplayOptions() {
	return { name: 'OpenStreetMap', greyscale: false, opacity: 100 };
}

function loadBasemapDisplayOptions() {
	try {
		const storedValue = localStorage.getItem(basemapDisplayOptionsStorageKey);
		if (storedValue === null) return defaultBasemapDisplayOptions();

		const options = JSON.parse(storedValue);
		if (
			!options
			|| typeof options !== 'object'
			|| Array.isArray(options)
			|| !Object.prototype.hasOwnProperty.call(basemaps, options.name)
			|| typeof options.greyscale !== 'boolean'
			|| !Number.isInteger(options.opacity)
			|| options.opacity < 0
			|| options.opacity > 100
		) {
			throw new Error('Saved basemap display options are invalid.');
		}

		return options;
	} catch (error) {
		console.error('Unable to load saved basemap display options:', error);
		mapStatus.textContent = 'Unable to load saved basemap display options. Using defaults.';
		return defaultBasemapDisplayOptions();
	}
}

function saveBasemapDisplayOptions() {
	try {
		localStorage.setItem(basemapDisplayOptionsStorageKey, JSON.stringify({
			name: activeBasemapName,
			greyscale: basemapGreyscaleControl.checked,
			opacity: Number(basemapOpacityInput.value),
		}));
	} catch (error) {
		console.error('Unable to save basemap display options:', error);
		mapStatus.textContent = 'Unable to save basemap display options in this browser.';
	}
}

const savedBasemapDisplayOptions = loadBasemapDisplayOptions();
let activeBasemapName = savedBasemapDisplayOptions.name;
let activeBasemap = basemaps[activeBasemapName];
basemapGreyscaleControl.checked = savedBasemapDisplayOptions.greyscale;
basemapOpacityInput.value = String(savedBasemapDisplayOptions.opacity);
activeBasemap.addTo(map);

function updateBasemapOpacity() {
	const opacity = Number(basemapOpacityInput.value);
	basemapOpacityValue.value = `${opacity}%`;
	basemapOpacityValue.textContent = `${opacity}%`;
	activeBasemap.setOpacity(opacity / 100);
}

function updateBasemapGreyscale() {
	const container = activeBasemap.getContainer();
	if (container) {
		container.classList.toggle('basemap-greyscale', basemapGreyscaleControl.checked);
	}
}

updateBasemapOpacity();
updateBasemapGreyscale();
basemapOpacityInput.addEventListener('input', updateBasemapOpacity);
basemapOpacityInput.addEventListener('change', saveBasemapDisplayOptions);
basemapGreyscaleControl.addEventListener('change', () => {
	updateBasemapGreyscale();
	saveBasemapDisplayOptions();
});

const basemapOptions = document.querySelector('#basemap-options');
for (const [name, layer] of Object.entries(basemaps)) {
	const id = `basemap-${name.toLowerCase().replaceAll(' ', '-')}`;
	const label = document.createElement('label');
	label.className = 'choice-row';
	label.htmlFor = id;
	label.innerHTML = `<input id="${id}" type="radio" name="basemap" ${name === activeBasemapName ? 'checked' : ''}>`
		+ `<span>${name}</span>`;
	label.querySelector('input').addEventListener('change', () => {
		map.removeLayer(activeBasemap);
		activeBasemapName = name;
		activeBasemap = layer;
		activeBasemap.addTo(map);
		updateBasemapOpacity();
		updateBasemapGreyscale();
		saveBasemapDisplayOptions();
	});
	basemapOptions.append(label);
}

const selectedLayers = new Set();
let vectorLayer;
let vectorMap;
let vectorMapReady;
const pendingLayerLoads = new Map();
let layerLoadRequest = 0;
let featurePopupRequest = 0;
const featureHighlightLayerId = 'feature-attribute-highlight';
let highlightedFeatureSourceId = null;
let highlightedFeatureButton = null;

function updateLayerLoadingIndicator() {
	const layerNames = [...pendingLayerLoads.keys()]
		.map(layerId => allLayers.find(layer => layer.id === layerId)?.name)
		.filter(Boolean);
	mapLoadingIndicator.hidden = layerNames.length === 0;
	mapShell.setAttribute('aria-busy', String(layerNames.length > 0));
	mapLoadingMessage.textContent = layerNames.length === 0
		? 'Loading map layers...'
		: layerNames.length === 1
			? `Loading ${layerNames[0]}...`
			: `Loading ${layerNames.length} map layers...`;
}

function beginLayerLoad(layer) {
	const request = ++layerLoadRequest;
	pendingLayerLoads.set(layer.id, { request, waitingForSource: false });
	updateLayerLoadingIndicator();
	return request;
}

function waitForLayerSource(layer, request) {
	const pendingLoad = pendingLayerLoads.get(layer.id);
	if (!pendingLoad || pendingLoad.request !== request) return;
	pendingLoad.waitingForSource = true;
}

function finishLayerLoad(layerId, request) {
	const pendingLoad = pendingLayerLoads.get(layerId);
	if (!pendingLoad || pendingLoad.request !== request) return;
	pendingLayerLoads.delete(layerId);
	updateLayerLoadingIndicator();
}

function cancelLayerLoad(layerId) {
	if (!pendingLayerLoads.delete(layerId)) return;
	updateLayerLoadingIndicator();
}

function finishLoadedLayerSources() {
	if (!vectorMap) return;
	for (const [layerId, pendingLoad] of pendingLayerLoads) {
		const sourceId = `${layerId}-source`;
		if (
			pendingLoad.waitingForSource
			&& vectorMap.getSource(sourceId)
			&& vectorMap.isSourceLoaded(sourceId)
		) {
			finishLayerLoad(layerId, pendingLoad.request);
		}
	}
}

map.on('click', event => {
	if (vectorMap) void handleVectorFeatureClick(event);
});
const benchmarkingLayerOptions = document.querySelector('#layer-options');
const otherLayerOptions = document.querySelector('#other-layer-options');
const bapLayerOptions = document.querySelector('#bap-layer-options');
const lnrsLayerOptions = document.querySelector('#lnrs-layer-options');
const recordsLayerOptions = document.querySelector('#records-layer-options');
const layerLists = [benchmarkingLayerOptions, otherLayerOptions, bapLayerOptions, lnrsLayerOptions, recordsLayerOptions];
const selectedCount = document.querySelector('#selected-count');
const otherSelectedCount = document.querySelector('#other-selected-count');
const bapSelectedCount = document.querySelector('#bap-selected-count');
const lnrsSelectedCount = document.querySelector('#lnrs-selected-count');
const downloadMapButton = document.querySelector('#download-map');
const benchmarkLegend = document.querySelector('#benchmark-legend');
const benchmarkLegendTitle = document.querySelector('#benchmark-legend-title');
const benchmarkLegendGradient = document.querySelector('#benchmark-legend-gradient');
const benchmarkLegendTicks = document.querySelector('#benchmark-legend-ticks');
const layerStyleStorageKey = 'site-explorer.layer-styles.v1';
const benchmarkSharedStyleStorageKey = 'site-explorer.benchmark-style.v1';
const benchmarkOptionsStorageKey = 'site-explorer.benchmark-options.v1';
const defaultFillOpacity = 60;
const defaultBenchmarkBorderWidth = 1;
const maximumBenchmarkBorderWidth = 5;
const benchmarkBorderColor = '#000000';
const layerStyles = loadLayerStyles();
const benchmarkSharedStyle = loadBenchmarkSharedStyle();
const benchmarkColourInput = document.querySelector('#benchmark-colour');
const benchmarkOpacityInput = document.querySelector('#benchmark-opacity');
const benchmarkOpacityValue = document.querySelector('#benchmark-opacity-value');
const benchmarkBorderWidthInput = document.querySelector('#benchmark-border-width');
const benchmarkBorderWidthValue = document.querySelector('#benchmark-border-width-value');
const benchmarkColumnSelect = document.querySelector('#benchmark-column');
const benchmarkTransformSelect = document.querySelector('#benchmark-transform');
const benchmarkRampSelect = document.querySelector('#benchmark-ramp');
const benchmarkCsvPromises = new Map();
const benchmarkColorExpressions = new Map();
const benchmarkMetricSites = new Map();
const benchmarkHideNullValuesControl = document.querySelector('#benchmark-hide-null-values');
let activeBenchmarkLayerId = null;
let selectedBenchmarkColumn = '';
let pendingBenchmarkColumn = '';
let selectedBenchmarkTransform = benchmarkTransformSelect.value;
let selectedBenchmarkRamp = benchmarkRampSelect.value;
let benchmarkLayerRequest = 0;
const colorRamps = {
	viridis: [
		'#440154', '#482878', '#3e4989', '#31688e', '#26828e',
		'#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725',
	],
	cividis: [
		'#00224e', '#0c3470', '#35456c', '#50576c', '#666970',
		'#7d7c78', '#948e77', '#aea371', '#c8b866', '#e5cf52', '#fee838',
	],
	blues: [
		'#f7fbff', '#deebf7', '#c6dbef', '#9ecae1', '#6baed6',
		'#4292c6', '#2171b5', '#08519c', '#08306b',
	],
	purples: [
		'#fcfbfd', '#efedf5', '#dadaeb', '#bcbddc', '#9e9ac8',
		'#807dba', '#6a51a3', '#54278f', '#3f007d',
	],
	bupu: [
		'#f7fcfd', '#e0ecf4', '#bfd3e6', '#9ebcda', '#8c96c6',
		'#8c6bb1', '#88419d', '#810f7c', '#4d004b',
	],
	pubugn: [
		'#fff7fb', '#ece2f0', '#d0d1e6', '#a6bddb', '#67a9cf',
		'#3690c0', '#02818a', '#016c59', '#014636',
	],
	ylgn: [
		'#ffffe5', '#f7fcb9', '#d9f0a3', '#addd8e', '#78c679',
		'#41ab5d', '#238443', '#006837', '#004529',
	],
	ylorrd: [
		'#ffffcc', '#ffeda0', '#fed976', '#feb24c', '#fd8d3c',
		'#fc4e2a', '#e31a1c', '#bd0026', '#800026',
	],
};
let draggedLayerEntry = null;
let draggedLayerList = null;
let dropTargetEntry = null;
let dropBeforeTarget = true;

function setupLayerAccordion(buttonId, panelId) {
	const button = document.querySelector(buttonId);
	const panel = document.querySelector(panelId);
	button.addEventListener('click', () => {
		const expanded = button.getAttribute('aria-expanded') === 'true';
		button.setAttribute('aria-expanded', String(!expanded));
		panel.hidden = expanded;
	});
}

setupLayerAccordion('#layers-toggle', '#benchmarking-panel');
setupLayerAccordion('#basemap-toggle', '#basemap-panel');
setupLayerAccordion('#other-layers-toggle', '#other-layer-options');
setupLayerAccordion('#bap-layers-toggle', '#bap-layer-options');
setupLayerAccordion('#lnrs-layers-toggle', '#lnrs-layer-options');
setupLayerAccordion('#records-toggle', '#records-layer-options');
setupLayerAccordion('#table-dataset-toggle', '#table-dataset-panel');
setupLayerAccordion('#table-highlighting-toggle', '#table-highlighting-panel');
setupLayerAccordion('#table-species-quality-toggle', '#table-species-quality-panel');

benchmarkColourInput.value = benchmarkSharedStyle.color;
benchmarkOpacityInput.value = String(benchmarkSharedStyle.fillOpacity);
benchmarkOpacityValue.value = `${benchmarkSharedStyle.fillOpacity}%`;
benchmarkOpacityValue.textContent = `${benchmarkSharedStyle.fillOpacity}%`;
benchmarkBorderWidthInput.value = String(benchmarkSharedStyle.borderWidth);
benchmarkBorderWidthValue.value = `${benchmarkSharedStyle.borderWidth} px`;
benchmarkBorderWidthValue.textContent = `${benchmarkSharedStyle.borderWidth} px`;

function defaultLayerStyles() {
	return Object.fromEntries(allLayers.map(layer => [
		layer.id,
		{ color: layer.color, fillOpacity: layer.geometry === 'point' ? 100 : defaultFillOpacity },
	]));
}

function loadLayerStyles() {
	const styles = defaultLayerStyles();

	try {
		const storedValue = localStorage.getItem(layerStyleStorageKey);
		if (storedValue === null) return styles;

		const storedStyles = JSON.parse(storedValue);
		if (!storedStyles || typeof storedStyles !== 'object' || Array.isArray(storedStyles)) {
			throw new Error('Saved layer styles are not an object.');
		}

		for (const layer of allLayers) {
			const storedStyle = storedStyles[layer.id];
			if (storedStyle === undefined) continue;
			if (
				!storedStyle
				|| typeof storedStyle !== 'object'
				|| !/^#[\da-f]{6}$/i.test(storedStyle.color)
				|| !Number.isInteger(storedStyle.fillOpacity)
				|| storedStyle.fillOpacity < 0
				|| storedStyle.fillOpacity > 100
			) {
				throw new Error(`Saved style for "${layer.name}" is invalid.`);
			}

			styles[layer.id] = {
				color: storedStyle.color,
				fillOpacity: layer.geometry === 'point' ? 100 : storedStyle.fillOpacity,
			};
		}
	} catch (error) {
		console.error('Unable to load saved layer styles:', error);
		mapStatus.textContent = 'Unable to load saved layer styles. Using defaults.';
	}

	return styles;
}

function loadBenchmarkSharedStyle() {
	const defaultStyle = {
		...layerStyles.bhs,
		borderWidth: defaultBenchmarkBorderWidth,
	};

	try {
		const storedValue = localStorage.getItem(benchmarkSharedStyleStorageKey);
		if (storedValue === null) return defaultStyle;

		const storedStyle = JSON.parse(storedValue);
		const borderWidth = storedStyle?.borderWidth === undefined
			? defaultBenchmarkBorderWidth
			: storedStyle.borderWidth;
		if (
			!storedStyle
			|| typeof storedStyle !== 'object'
			|| !/^#[\da-f]{6}$/i.test(storedStyle.color)
			|| !Number.isInteger(storedStyle.fillOpacity)
			|| storedStyle.fillOpacity < 0
			|| storedStyle.fillOpacity > 100
			|| !Number.isFinite(borderWidth)
			|| borderWidth < 0
			|| borderWidth > maximumBenchmarkBorderWidth
		) {
			throw new Error('Saved shared benchmarking style is invalid.');
		}

		return { color: storedStyle.color, fillOpacity: storedStyle.fillOpacity, borderWidth };
	} catch (error) {
		console.error('Unable to load saved benchmarking style:', error);
		mapStatus.textContent = 'Unable to load saved benchmarking style. Using defaults.';
		return defaultStyle;
	}
}

function saveLayerStyles() {
	try {
		localStorage.setItem(layerStyleStorageKey, JSON.stringify(layerStyles));
	} catch (error) {
		console.error('Unable to save layer styles:', error);
		mapStatus.textContent = 'Unable to save layer styles in this browser.';
	}
}

function saveBenchmarkSharedStyle() {
	try {
		localStorage.setItem(benchmarkSharedStyleStorageKey, JSON.stringify(benchmarkSharedStyle));
	} catch (error) {
		console.error('Unable to save benchmarking style:', error);
		mapStatus.textContent = 'Unable to save benchmarking style in this browser.';
	}
}

function defaultBenchmarkOptions() {
	return {
		layerId: null,
		column: '',
		transform: benchmarkTransformSelect.value,
		ramp: benchmarkRampSelect.value,
		hideNullValues: false,
	};
}

function loadBenchmarkOptions() {
	try {
		const storedValue = localStorage.getItem(benchmarkOptionsStorageKey);
		if (storedValue === null) return defaultBenchmarkOptions();

		const options = JSON.parse(storedValue);
		const validTransforms = new Set(
			[...benchmarkTransformSelect.options].map(option => option.value),
		);
		if (
			!options
			|| typeof options !== 'object'
			|| Array.isArray(options)
			|| (options.layerId !== null && !benchmarkingLayerIds.has(options.layerId))
			|| typeof options.column !== 'string'
			|| !validTransforms.has(options.transform)
			|| !Object.prototype.hasOwnProperty.call(colorRamps, options.ramp)
			|| typeof options.hideNullValues !== 'boolean'
		) {
			throw new Error('Saved benchmarking options are invalid.');
		}

		return options;
	} catch (error) {
		console.error('Unable to load saved benchmarking options:', error);
		mapStatus.textContent = 'Unable to load saved benchmarking options. Using defaults.';
		return defaultBenchmarkOptions();
	}
}

function saveBenchmarkOptions() {
	try {
		localStorage.setItem(benchmarkOptionsStorageKey, JSON.stringify({
			layerId: activeBenchmarkLayerId,
			column: selectedBenchmarkColumn,
			transform: selectedBenchmarkTransform,
			ramp: selectedBenchmarkRamp,
			hideNullValues: benchmarkHideNullValuesControl.checked,
		}));
	} catch (error) {
		console.error('Unable to save benchmarking options:', error);
		mapStatus.textContent = 'Unable to save benchmarking options in this browser.';
	}
}

function ensureVectorMap() {
	if (!vectorLayer) {
		vectorLayer = maplibreGL({
			pane: 'overlayPane',
			canvasContextAttributes: { preserveDrawingBuffer: true },
			style: { version: 8, sources: {}, layers: [] },
		});
		vectorLayer.addTo(map);
		vectorMap = vectorLayer.getMaplibreMap();
		vectorMapReady = new Promise(resolve => {
			if (vectorMap.isStyleLoaded()) {
				resolve();
			} else {
				vectorMap.once('load', resolve);
			}
		});
		vectorMap.on('error', event => {
			const failedLayer = allLayers.find(layer => event.sourceId === `${layer.id}-source`);
			if (!failedLayer) {
				console.error('MapLibre overlay error:', event.error);
				mapStatus.textContent = 'Unable to load vector tiles. Check the local server and PMTiles files.';
				return;
			}
			console.error(`Map layer "${failedLayer.name}" failed to load:`, event.error);
			mapStatus.textContent = `Unable to load ${failedLayer.name}. Check the local server and PMTiles file.`;
			finishLayerLoad(failedLayer.id, pendingLayerLoads.get(failedLayer.id)?.request);
		});
		vectorMap.on('sourcedata', event => {
			if (event.sourceDataType !== 'content' || !event.isSourceLoaded) return;
			const layer = allLayers.find(candidate => event.sourceId === `${candidate.id}-source`);
			const pendingLoad = layer && pendingLayerLoads.get(layer.id);
			if (pendingLoad?.waitingForSource) finishLayerLoad(layer.id, pendingLoad.request);
		});
		vectorMap.on('idle', finishLoadedLayerSources);
	}

	return vectorMapReady;
}

function addMapLayer(layer) {
	const style = makeLayerStyle(layer);
	const sourceId = `${layer.id}-source`;
	if (vectorMap.getSource(sourceId)) return;

	vectorMap.addSource(sourceId, style.sources[sourceId]);
	for (const mapLayer of style.layers) {
		vectorMap.addLayer(mapLayer);
	}
}

function removeMapLayer(layer) {
	const sourceId = `${layer.id}-source`;
	if (highlightedFeatureSourceId === sourceId) clearFeatureHighlight();

	for (const suffix of getMapLayerSuffixes(layer)) {
		const layerId = `${layer.id}-${suffix}`;
		if (vectorMap.getLayer(layerId)) vectorMap.removeLayer(layerId);
	}

	if (vectorMap.getSource(sourceId)) vectorMap.removeSource(sourceId);
}

function getFeatureSiteName(layer, properties) {
	const propertyNames = [
		layer.siteProperty,
		'SiteName',
		'SSSI_NAME',
		'GridRef',
		'Site_Name',
		'SITE_NAME',
		'site_name',
		'grid_ref',
		'Name',
		'name',
		'NAME',
	];
	for (const propertyName of propertyNames) {
		if (!propertyName) continue;
		const value = properties[propertyName];
		if (value === null || value === undefined) continue;
		const siteName = String(value).trim();
		if (siteName) return siteName;
	}
	return 'Not available';
}

function invalidateFeaturePopup() {
	featurePopupRequest += 1;
	clearFeatureHighlight();
	map.closePopup();
}

function clearFeatureHighlight() {
	if (vectorMap?.getLayer(featureHighlightLayerId)) {
		vectorMap.removeLayer(featureHighlightLayerId);
	}
	highlightedFeatureSourceId = null;
	if (highlightedFeatureButton) {
		highlightedFeatureButton.textContent = 'Highlight boundary';
		highlightedFeatureButton.setAttribute('aria-pressed', 'false');
		highlightedFeatureButton = null;
	}
}

function getFeatureHighlightFilter(feature) {
	if (feature.id !== undefined && feature.id !== null) {
		return ['==', ['id'], feature.id];
	}

	const propertyFilters = Object.entries(feature.properties ?? {})
		.filter(([, value]) => (
			value === null
			|| ['string', 'number', 'boolean'].includes(typeof value)
		))
		.map(([key, value]) => ['==', ['get', key], value]);
	if (propertyFilters.length === 0) return null;
	return propertyFilters.length === 1 ? propertyFilters[0] : ['all', ...propertyFilters];
}

function highlightFeatureBoundary(layer, feature, button) {
	clearFeatureHighlight();
	const sourceId = `${layer.id}-source`;
	const filter = getFeatureHighlightFilter(feature);
	if (!vectorMap?.getSource(sourceId) || !filter) {
		mapStatus.textContent = `Unable to highlight ${layer.name}; the feature is no longer available.`;
		return;
	}

	try {
		vectorMap.addLayer({
			id: featureHighlightLayerId,
			type: 'line',
			source: sourceId,
			'source-layer': layer.sourceLayer ?? layer.id,
			filter,
			paint: {
				'line-color': '#fff200',
				'line-width': ['interpolate', ['linear'], ['zoom'], 0, 2, 14, 5],
				'line-opacity': 1,
			},
		});
		highlightedFeatureSourceId = sourceId;
		highlightedFeatureButton = button;
		button.textContent = 'Boundary highlighted';
		button.setAttribute('aria-pressed', 'true');
	} catch (error) {
		console.error(`Unable to highlight feature in "${layer.name}":`, error);
		mapStatus.textContent = `Unable to highlight a feature in ${layer.name}.`;
	}
}

function makeFeaturePopupDraggable(popup, content) {
	const dragHandle = content.querySelector('.map-feature-popup-drag-handle');
	if (!dragHandle) return;

	dragHandle.addEventListener('pointerdown', event => {
		if (event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();

		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		const startPoint = map.latLngToContainerPoint(popup.getLatLng());
		const wasDraggingEnabled = map.dragging.enabled();
		const originalAutoPan = popup.options.autoPan;
		dragHandle.setPointerCapture(pointerId);
		map.dragging.disable();
		popup.options.autoPan = false;

		const onPointerMove = moveEvent => {
			if (moveEvent.pointerId !== pointerId) return;
			const point = startPoint.add([
				moveEvent.clientX - startX,
				moveEvent.clientY - startY,
			]);
			popup.setLatLng(map.containerPointToLatLng(point));
		};
		const finishDragging = finishEvent => {
			if (finishEvent.pointerId !== pointerId) return;
			window.removeEventListener('pointermove', onPointerMove);
			window.removeEventListener('pointerup', finishDragging);
			window.removeEventListener('pointercancel', finishDragging);
			popup.options.autoPan = originalAutoPan;
			if (wasDraggingEnabled) map.dragging.enable();
		};

		window.addEventListener('pointermove', onPointerMove);
		window.addEventListener('pointerup', finishDragging);
		window.addEventListener('pointercancel', finishDragging);
	});

	L.DomEvent.disableClickPropagation(dragHandle);
}

function appendFeaturePopupRow(content, label, value) {
	const row = document.createElement('p');
	row.className = 'map-feature-popup-row';
	const labelElement = document.createElement('strong');
	labelElement.textContent = `${label}: `;
	row.append(labelElement, document.createTextNode(String(value)));
	content.append(row);
}

function formatFeatureAttribute(value) {
	if (value === null) return 'null';
	if (typeof value === 'object') return JSON.stringify(value);
	return String(value);
}

function appendFeatureAttributes(content, layer, feature) {
	const section = document.createElement('section');
	section.className = 'map-feature-popup-section';
	const heading = document.createElement('h3');
	heading.textContent = layer.name;
	section.append(heading);

	if (layer.geometry !== 'point') {
		const highlightButton = document.createElement('button');
		highlightButton.className = 'map-feature-highlight-button';
		highlightButton.type = 'button';
		highlightButton.textContent = 'Highlight boundary';
		highlightButton.setAttribute('aria-pressed', 'false');
		highlightButton.addEventListener('click', event => {
			event.stopPropagation();
			highlightFeatureBoundary(layer, feature, highlightButton);
		});
		section.append(highlightButton);
	}

	const properties = feature.properties ?? {};
	const entries = Object.entries(properties);
	if (entries.length === 0) {
		const emptyMessage = document.createElement('p');
		emptyMessage.textContent = 'No attributes available.';
		section.append(emptyMessage);
	} else {
		for (const [label, value] of entries) {
			appendFeaturePopupRow(section, label, formatFeatureAttribute(value));
		}
	}

	content.append(section);
}

function appendRecordSpeciesAtLocation(content, layer, feature) {
	const gridref = feature.properties?.gridref;
	const sourceFeatures = vectorMap.getSource(`${layer.id}-source`)
		? vectorMap.querySourceFeatures(`${layer.id}-source`, {
			sourceLayer: layer.sourceLayer,
		})
		: [];
	const speciesByTvk = new Map();
	for (const candidate of [
		feature,
		...sourceFeatures.filter(item => gridref && item.properties?.gridref === gridref),
	]) {
		const name = String(candidate.properties?.name ?? '').trim();
		if (!name) continue;
		const tvk = String(candidate.properties?.tvk ?? '').trim();
		const status = getRecordStatusForTvk(tvk);
		if (!status) continue;
		const key = tvk || name;
		if (!speciesByTvk.has(key)) {
			speciesByTvk.set(key, {
				name,
				status,
			});
		}
	}
	const section = document.createElement('section');
	section.className = 'map-feature-popup-section';
	const list = document.createElement('ul');
	list.className = 'record-species-list';
	const sortedSpecies = [...speciesByTvk.values()]
		.sort((first, second) => first.name.localeCompare(second.name, undefined, { sensitivity: 'base' }));
	for (const { name, status } of sortedSpecies) {
		const item = document.createElement('li');
		item.className = 'record-species-entry';
		const nameElement = document.createElement('span');
		nameElement.className = 'record-species-name';
		nameElement.textContent = name;
		item.append(nameElement);
		if (status) {
			const statusTag = document.createElement('span');
			statusTag.className = 'record-status-tag';
			statusTag.textContent = status.toUpperCase();
			const statusLayer = recordLayers.find(layerItem => layerItem.recordStatus === status);
			statusTag.style.setProperty('--record-status-color', getLayerStyle(statusLayer).color);
			item.append(statusTag);
		}
		list.append(item);
	}
	section.append(list);
	content.append(section);
}

async function handleVectorFeatureClick(event) {
	clearFeatureHighlight();
	const queryableLayerIds = allLayers.flatMap(layer => {
		const suffixes = attributePopupLayerIds.has(layer.id) && layer.geometry !== 'point'
			? ['fill']
			: getMapLayerSuffixes(layer);
		return suffixes
			.map(suffix => `${layer.id}-${suffix}`)
			.filter(layerId => vectorMap.getLayer(layerId));
	});
	if (queryableLayerIds.length === 0) return;

	const features = vectorMap.queryRenderedFeatures(
		vectorMap.project([event.latlng.lng, event.latlng.lat]),
		{
			layers: queryableLayerIds,
		},
	);
	const feature = features[0];
	if (!feature) {
		invalidateFeaturePopup();
		return;
	}

	const layer = allLayers.find(candidate => (
		getMapLayerSuffixes(candidate).some(suffix => feature.layer.id === `${candidate.id}-${suffix}`)
	));
	if (!layer) return;

	const request = ++featurePopupRequest;
	if (attributePopupLayerIds.has(layer.id)) {
		const content = document.createElement('div');
		content.className = 'map-feature-popup';
		const dragHandle = document.createElement('div');
		dragHandle.className = 'map-feature-popup-drag-handle';
		dragHandle.textContent = layer.geometry === 'point'
			? 'Species at this location · drag to move'
			: 'Feature information · drag to move';
		dragHandle.title = 'Drag to move this information box';
		content.append(dragHandle);
		if (layer.geometry === 'point') {
			appendRecordSpeciesAtLocation(content, layer, feature);
		} else {
			for (const candidate of features) {
				const candidateLayer = allLayers.find(item => (
					getMapLayerSuffixes(item).some(suffix => candidate.layer.id === `${item.id}-${suffix}`)
				));
				if (!candidateLayer || !attributePopupLayerIds.has(candidateLayer.id)) continue;
				appendFeatureAttributes(content, candidateLayer, candidate);
			}
		}

		if (request !== featurePopupRequest) return;
		L.DomEvent.disableClickPropagation(content);
		const popup = L.popup()
			.setLatLng(event.latlng)
			.setContent(content);
		makeFeaturePopupDraggable(popup, content);
		popup.openOn(map);
		return;
	}

	const properties = feature.properties ?? {};
	const siteName = getFeatureSiteName(layer, properties);
	const siteKey = layer.siteProperty && properties[layer.siteProperty] !== undefined
		? String(properties[layer.siteProperty]).trim()
		: '';
	const metricColumn = benchmarkingLayerIds.has(layer.id)
		&& activeBenchmarkLayerId === layer.id
		? selectedBenchmarkColumn
		: '';
	let metricValue = '';

	if (metricColumn) {
		try {
			const { rows } = await loadBenchmarkCsv(layer);
			const metricRow = rows.find(row => row.site.trim() === siteKey);
			metricValue = metricRow?.[metricColumn]?.trim() || 'No data';
		} catch (error) {
			console.error(`Unable to load popup metric for "${layer.name}":`, error);
			mapStatus.textContent = `Unable to load ${metricColumn} for ${layer.name}.`;
			metricValue = 'Unable to load';
		}
	}

	if (request !== featurePopupRequest) return;
	const content = document.createElement('div');
	content.className = 'map-feature-popup';
	appendFeaturePopupRow(content, 'Layer', layer.name);
	appendFeaturePopupRow(content, 'Site', siteName);
	if (metricColumn) appendFeaturePopupRow(content, getBenchmarkColumnLabel(metricColumn), metricValue);

	L.popup()
		.setLatLng(event.latlng)
		.setContent(content)
		.openOn(map);
}

function getLayerStyle(layer) {
	return benchmarkingLayerIds.has(layer.id) ? benchmarkSharedStyle : layerStyles[layer.id];
}

function getRecordStatusFilter(layer) {
	const tvks = recordsTvksByStatus.get(layer.recordStatus) ?? new Set();
	return ['in', ['get', 'tvk'], ['literal', [...tvks]]];
}

function getRecordStatusForTvk(tvk) {
	for (const [status, tvks] of recordsTvksByStatus) {
		if (tvks.has(tvk)) return status;
	}
	return '';
}

function updateRecordStatusFilters(thresholds) {
	if (recordStatusByTvk.size === 0) return;

	const localThresholds = speciesQualityUseUploadedStatusInput.checked
		? null
		: thresholds ?? readLancsThresholds();
	const tvksByStatus = new Map(['nr', 'ns', 'lr', 'ls'].map(status => [status, new Set()]));
	for (const [tvk, status] of recordStatusByTvk) {
		const classification = status.gbstatus === 'nr' || status.gbstatus === 'ns'
			? status.gbstatus
			: speciesQualityUseUploadedStatusInput.checked
				? uploadedLancashireStatuses.get(tvk) ?? ''
				: classifyLancashireStatus(status.gbstatus, status.tpercent, localThresholds);
		tvksByStatus.get(classification)?.add(tvk);
	}

	recordsTvksByStatus = tvksByStatus;
	if (!vectorMap) return;
	for (const layer of recordLayers) {
		const layerId = `${layer.id}-circle`;
		if (vectorMap.getLayer(layerId)) {
			vectorMap.setFilter(layerId, getRecordStatusFilter(layer));
		}
	}
}

function getBenchmarkSiteFilter(layer) {
	const sites = benchmarkMetricSites.get(layer.id);
	if (!benchmarkHideNullValuesControl.checked || !selectedBenchmarkColumn || !sites) return null;
	return ['in', ['get', layer.siteProperty], ['literal', [...sites]]];
}

function updateBenchmarkNullValueFilter(layer) {
	if (!vectorMap) return;

	const filter = getBenchmarkSiteFilter(layer);
	for (const suffix of ['fill', 'outline']) {
		const layerId = `${layer.id}-${suffix}`;
		if (vectorMap.getLayer(layerId)) vectorMap.setFilter(layerId, filter);
	}
}

function updateMapLayerStyle(layer) {
	if (!vectorMap) return;

	const style = getLayerStyle(layer);
	const fillColor = benchmarkColorExpressions.get(layer.id) ?? style.color;
	const outlineColor = benchmarkingLayerIds.has(layer.id) ? benchmarkBorderColor : style.color;
	const fillId = `${layer.id}-fill`;
	const outlineId = `${layer.id}-outline`;
	if (vectorMap.getLayer(fillId)) {
		vectorMap.setPaintProperty(fillId, 'fill-color', fillColor);
		vectorMap.setPaintProperty(fillId, 'fill-opacity', style.fillOpacity / 100);
	}
	if (vectorMap.getLayer(outlineId)) {
		vectorMap.setPaintProperty(outlineId, 'line-color', outlineColor);
		if (benchmarkingLayerIds.has(layer.id)) {
			vectorMap.setPaintProperty(outlineId, 'line-width', style.borderWidth);
			vectorMap.setPaintProperty(outlineId, 'line-opacity', 1);
		}
	}
	const circleId = `${layer.id}-circle`;
	if (vectorMap.getLayer(circleId)) {
		vectorMap.setPaintProperty(circleId, 'circle-color', style.color);
		vectorMap.setPaintProperty(circleId, 'circle-opacity', 1);
	}
}

async function reorderMapLayers() {
	if (!vectorLayer) return;
	await vectorMapReady;

	const orderedIds = [
		...recordsLayerOptions.querySelectorAll('.layer-entry'),
		...benchmarkingLayerOptions.querySelectorAll('.layer-entry'),
		...otherLayerOptions.querySelectorAll('.layer-entry'),
		...bapLayerOptions.querySelectorAll('.layer-entry'),
		...lnrsLayerOptions.querySelectorAll('.layer-entry'),
	]
		.map(entry => entry.dataset.layerId);
	for (const layerId of orderedIds.reverse()) {
		for (const suffix of ['fill', 'outline', 'circle']) {
			const mapLayerId = `${layerId}-${suffix}`;
			if (vectorMap.getLayer(mapLayerId)) vectorMap.moveLayer(mapLayerId);
		}
	}
	if (vectorMap.getLayer(featureHighlightLayerId)) {
		vectorMap.moveLayer(featureHighlightLayerId);
	}
}

async function syncMapLayer(layer, checkbox) {
	const loadRequest = checkbox.checked ? beginLayerLoad(layer) : null;
	if (!checkbox.checked) cancelLayerLoad(layer.id);

	try {
		if (checkbox.checked) {
			await ensureVectorMap();
			if (checkbox.checked) {
				addMapLayer(layer);
				waitForLayerSource(layer, loadRequest);
				await reorderMapLayers();
			} else finishLayerLoad(layer.id, loadRequest);
		} else if (vectorLayer) {
			await vectorMapReady;
			if (!checkbox.checked) removeMapLayer(layer);
		}
	} catch (error) {
		console.error(`Unable to update map layer "${layer.name}":`, error);
		mapStatus.textContent = `Unable to load ${layer.name}. Check the local server and PMTiles file.`;
		if (loadRequest !== null) finishLayerLoad(layer.id, loadRequest);
	}
}

function waitForMapEvent(target, eventName, errorMessage) {
	return new Promise((resolve, reject) => {
		const timeoutId = window.setTimeout(() => {
			target.off(eventName, onEvent);
			reject(new Error(errorMessage));
		}, 15000);
		function onEvent() {
			window.clearTimeout(timeoutId);
			resolve();
		}
		target.once(eventName, onEvent);
	});
}

async function waitForMapRender() {
	if (activeBasemap.isLoading()) {
		await waitForMapEvent(activeBasemap, 'load', 'Basemap tiles did not finish loading.');
	}
	if (vectorMap) {
		await vectorMapReady;
		if (!vectorMap.areTilesLoaded()) {
			await waitForMapEvent(vectorMap, 'idle', 'Vector map tiles did not finish loading.');
		}
	}
	await new Promise(resolve => {
		window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
	});
}

async function drawMapOverlay(context, element, mapBounds, pixelRatio) {
	const styles = window.getComputedStyle(element);
	if (element.hidden || styles.display === 'none' || styles.visibility === 'hidden') return;
	const bounds = element.getBoundingClientRect();
	if (bounds.width === 0 || bounds.height === 0) return;
	const overlay = await html2canvas(element, {
		allowTaint: false,
		backgroundColor: null,
		imageTimeout: 15000,
		logging: false,
		scale: pixelRatio,
		useCORS: true,
	});
	context.drawImage(
		overlay,
		(bounds.left - mapBounds.left) * pixelRatio,
		(bounds.top - mapBounds.top) * pixelRatio,
		bounds.width * pixelRatio,
		bounds.height * pixelRatio,
	);
}

async function downloadMapImage() {
	downloadMapButton.disabled = true;
	downloadMapButton.textContent = 'Preparing...';
	mapStatus.textContent = 'Preparing map image...';
	try {
		await waitForMapRender();
		const mapShell = document.querySelector('.map-shell');
		const mapElement = document.querySelector('#map');
		const tileContainer = activeBasemap.getContainer();
		if (!mapShell || !mapElement || !tileContainer) throw new Error('Map container is unavailable.');

		const mapBounds = mapShell.getBoundingClientRect();
		const pixelRatio = window.devicePixelRatio || 1;
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(mapBounds.width * pixelRatio);
		canvas.height = Math.round(mapBounds.height * pixelRatio);
		const context = canvas.getContext('2d', { willReadFrequently: basemapGreyscaleControl.checked });
		if (!context || canvas.width === 0 || canvas.height === 0) {
			throw new Error('Map image canvas could not be created.');
		}

		context.fillStyle = window.getComputedStyle(mapElement).backgroundColor;
		context.fillRect(0, 0, canvas.width, canvas.height);
		const tiles = [...tileContainer.querySelectorAll('img.leaflet-tile')].filter(tile => (
			tile.complete && tile.naturalWidth > 0
		));
		if (tiles.length === 0) throw new Error('No basemap tiles are available to capture.');

		const parsedLayerOpacity = Number.parseFloat(window.getComputedStyle(tileContainer).opacity);
		const layerOpacity = Number.isFinite(parsedLayerOpacity) ? parsedLayerOpacity : 1;
		for (const tile of tiles) {
			const bounds = tile.getBoundingClientRect();
			if (
				bounds.right <= mapBounds.left
				|| bounds.left >= mapBounds.right
				|| bounds.bottom <= mapBounds.top
				|| bounds.top >= mapBounds.bottom
			) continue;

			let tileSource = tile;
			if (basemapGreyscaleControl.checked) {
				const tileCanvas = document.createElement('canvas');
				tileCanvas.width = tile.naturalWidth;
				tileCanvas.height = tile.naturalHeight;
				const tileContext = tileCanvas.getContext('2d', { willReadFrequently: true });
				if (!tileContext) throw new Error('Basemap tile could not be prepared for greyscale.');
				tileContext.drawImage(tile, 0, 0);
				const pixels = tileContext.getImageData(0, 0, tileCanvas.width, tileCanvas.height);
				for (let index = 0; index < pixels.data.length; index += 4) {
					const grey = Math.round(
						0.2126 * pixels.data[index]
						+ 0.7152 * pixels.data[index + 1]
						+ 0.0722 * pixels.data[index + 2],
					);
					pixels.data[index] = grey;
					pixels.data[index + 1] = grey;
					pixels.data[index + 2] = grey;
				}
				tileContext.putImageData(pixels, 0, 0);
				tileSource = tileCanvas;
			}

			const parsedTileOpacity = Number.parseFloat(window.getComputedStyle(tile).opacity);
			const tileOpacity = Number.isFinite(parsedTileOpacity) ? parsedTileOpacity : 1;
			context.globalAlpha = layerOpacity * tileOpacity;
			context.drawImage(
				tileSource,
				(bounds.left - mapBounds.left) * pixelRatio,
				(bounds.top - mapBounds.top) * pixelRatio,
				bounds.width * pixelRatio,
				bounds.height * pixelRatio,
			);
		}
		context.globalAlpha = 1;

		const vectorCanvas = vectorMap?.getCanvas();
		if (vectorCanvas) {
			const bounds = vectorCanvas.getBoundingClientRect();
			let vectorOpacity = 1;
			for (let element = vectorCanvas; element && element !== mapElement; element = element.parentElement) {
				const opacity = Number.parseFloat(window.getComputedStyle(element).opacity);
				vectorOpacity *= Number.isFinite(opacity) ? opacity : 1;
			}
			context.globalAlpha = vectorOpacity;
			context.drawImage(
				vectorCanvas,
				(bounds.left - mapBounds.left) * pixelRatio,
				(bounds.top - mapBounds.top) * pixelRatio,
				bounds.width * pixelRatio,
				bounds.height * pixelRatio,
			);
			context.globalAlpha = 1;
		}

		await drawMapOverlay(context, document.querySelector('#coordinates'), mapBounds, pixelRatio);
		await drawMapOverlay(context, benchmarkLegend, mapBounds, pixelRatio);
		for (const control of mapElement.querySelectorAll('.leaflet-control')) {
			await drawMapOverlay(context, control, mapBounds, pixelRatio);
		}

		const image = await new Promise((resolve, reject) => {
			canvas.toBlob(blob => {
				if (blob) resolve(blob);
				else reject(new Error('Map image could not be encoded.'));
			}, 'image/png');
		});
		const imageUrl = URL.createObjectURL(image);
		const downloadLink = document.createElement('a');
		downloadLink.href = imageUrl;
		downloadLink.download = `lern-bhs-map-${new Date().toISOString().slice(0, 10)}.png`;
		document.body.append(downloadLink);
		downloadLink.click();
		window.setTimeout(() => {
			downloadLink.remove();
			URL.revokeObjectURL(imageUrl);
		}, 1000);
		mapStatus.textContent = 'Map image downloaded.';
	} catch (error) {
		console.error('Unable to download map image:', error);
		mapStatus.textContent = 'Unable to download map image. Check that the map tiles have loaded, then try again.';
	} finally {
		downloadMapButton.disabled = false;
		downloadMapButton.textContent = 'Download';
	}
}

function makeLayerStyle(layer) {
	const sourceId = `${layer.id}-source`;
	const sourceUrl = new URL(`./data/${layer.file}`, window.location.href).href;
	const style = getLayerStyle(layer);
	if (layer.geometry === 'point') {
		return {
			version: 8,
			sources: {
				[sourceId]: {
					type: 'vector',
					url: `pmtiles://${sourceUrl}`,
				},
			},
			layers: [
				{
					id: `${layer.id}-circle`,
					type: 'circle',
					source: sourceId,
					'source-layer': layer.sourceLayer ?? layer.id,
					filter: getRecordStatusFilter(layer),
					paint: {
						'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 1.5, 8, 2.5, 12, 4],
						'circle-color': style.color,
						'circle-opacity': 1,
						'circle-stroke-color': '#ffffff',
						'circle-stroke-width': 0.35,
					},
				},
			],
		};
	}

	const fillColor = benchmarkColorExpressions.get(layer.id) ?? style.color;
	const outlineColor = benchmarkingLayerIds.has(layer.id) ? benchmarkBorderColor : style.color;
	const siteFilter = getBenchmarkSiteFilter(layer);
	return {
		version: 8,
		sources: {
			[sourceId]: {
				type: 'vector',
				url: `pmtiles://${sourceUrl}`,
			},
		},
		layers: [
			{
				id: `${layer.id}-fill`,
				type: 'fill',
				source: sourceId,
				'source-layer': layer.sourceLayer ?? layer.id,
				...(siteFilter ? { filter: siteFilter } : {}),
				paint: {
					'fill-color': fillColor,
					'fill-opacity': style.fillOpacity / 100,
				},
			},
			{
				id: `${layer.id}-outline`,
				type: 'line',
				source: sourceId,
				'source-layer': layer.sourceLayer ?? layer.id,
				...(siteFilter ? { filter: siteFilter } : {}),
				paint: {
					'line-color': outlineColor,
					'line-width': benchmarkingLayerIds.has(layer.id) ? style.borderWidth : 1.4,
					'line-opacity': benchmarkingLayerIds.has(layer.id) ? 1 : 0.92,
				},
			},
		],
	};
}

function getMapLayerSuffixes(layer) {
	return layer.geometry === 'point' ? ['circle'] : ['fill', 'outline'];
}

function updateSelectedCounts() {
	selectedCount.textContent = String(
		benchmarkingLayers.filter(layer => selectedLayers.has(layer.id)).length,
	);
	otherSelectedCount.textContent = String(
		otherLayers.filter(layer => selectedLayers.has(layer.id)).length,
	);
	bapSelectedCount.textContent = String(
		bapLayers.filter(layer => selectedLayers.has(layer.id)).length,
	);
	lnrsSelectedCount.textContent = String(
		lnrsLayers.filter(layer => selectedLayers.has(layer.id)).length,
	);
}

function parseCsv(csvText, requiredColumn = 'site') {
	const text = csvText.replace(/^\uFEFF/, '');
	const records = [];
	let record = [];
	let field = '';
	let inQuotes = false;

	for (let index = 0; index < text.length; index += 1) {
		const character = text[index];
		if (inQuotes) {
			if (character === '"' && text[index + 1] === '"') {
				field += '"';
				index += 1;
			} else if (character === '"') {
				inQuotes = false;
			} else {
				field += character;
			}
		} else if (character === '"' && field.length === 0) {
			inQuotes = true;
		} else if (character === ',') {
			record.push(field);
			field = '';
		} else if (character === '\r' || character === '\n') {
			record.push(field);
			records.push(record);
			record = [];
			field = '';
			if (character === '\r' && text[index + 1] === '\n') index += 1;
		} else {
			field += character;
		}
	}

	if (inQuotes) throw new Error('The CSV contains an unterminated quoted field.');
	if (field.length > 0 || record.length > 0) {
		record.push(field);
		records.push(record);
	}

	const headers = records.shift()?.map(header => header.trim()) ?? [];
	if (requiredColumn && !headers.includes(requiredColumn)) {
		throw new Error(`The CSV does not contain a "${requiredColumn}" column.`);
	}
	const rows = records
		.filter(values => values.some(value => value.trim() !== ''))
		.map(values => Object.fromEntries(
			headers.map((header, index) => [header, values[index] ?? '']),
		));
	return { headers, rows };
}

function loadBenchmarkCsv(layer) {
	if (!benchmarkCsvPromises.has(layer.id)) {
		const csvUrl = new URL(
			`./data/benchmarking/${layer.statisticsCsv}`,
			window.location.href,
		);
		benchmarkCsvPromises.set(layer.id, fetch(csvUrl).then(response => {
			if (!response.ok) {
				throw new Error(`Request failed with status ${response.status}`);
			}
			return response.text();
		}).then(parseCsv));
	}
	return benchmarkCsvPromises.get(layer.id);
}

function restoreBenchmarkOptions(columns) {
	const options = loadBenchmarkOptions();
	selectedBenchmarkTransform = options.transform;
	benchmarkTransformSelect.value = options.transform;
	selectedBenchmarkRamp = options.ramp;
	benchmarkRampSelect.value = options.ramp;
	benchmarkHideNullValuesControl.checked = options.hideNullValues;

	pendingBenchmarkColumn = !columns.includes(options.column)
		&& speciesQualityMetricColumns.includes(options.column)
		? options.column
		: '';
	selectedBenchmarkColumn = columns.includes(options.column) ? options.column : '';
	benchmarkColumnSelect.value = selectedBenchmarkColumn;
	if (options.column && !selectedBenchmarkColumn && !speciesQualityMetricColumns.includes(options.column)) {
		console.warn(`Saved benchmarking column "${options.column}" is unavailable.`);
		mapStatus.textContent = 'Saved benchmarking column is unavailable. Using no selected column.';
	}

	let layerId = options.layerId;
	const layerRadio = layerId ? document.querySelector(`#layer-${layerId}`) : null;
	if (layerId && !layerRadio) {
		console.error(`Saved benchmarking layer "${layerId}" has no matching control.`);
		mapStatus.textContent = 'Unable to restore the saved benchmarking layer.';
		layerId = null;
	}
	if (layerRadio && layerId) layerRadio.checked = true;
	else document.querySelector('#benchmarking-none').checked = true;
	selectBenchmarkLayer(layerId);
}

function setBenchmarkColumnOptions(columns) {
	if (columns.length === 0) throw new Error('The CSV contains no statistic columns.');
	benchmarkColumnSelect.replaceChildren(new Option('None selected', ''));
	const groups = [
		{
			label: 'Site Quality',
			columns: speciesQualityMetricColumns.filter(column => columns.includes(column)),
		},
		{
			label: 'Species Assemblage Types',
			columns: columns.filter(
				column => !speciesQualityMetricColumns.includes(column) && !siteSummaryColumns.includes(column),
			),
		},
		{
			label: 'Site SAT and record summaries',
			columns: siteSummaryColumns.filter(column => columns.includes(column)),
		},
	];
	for (const { label, columns: groupColumns } of groups) {
		if (groupColumns.length === 0) continue;
		const group = document.createElement('optgroup');
		group.label = label;
		for (const column of groupColumns) {
			group.append(new Option(getBenchmarkColumnLabel(column), column));
		}
		benchmarkColumnSelect.add(group);
	}
	benchmarkColumnSelect.disabled = false;
}

async function populateBenchmarkColumns() {
	try {
		const tetradsLayer = benchmarkingLayers.find(layer => layer.id === 'tetrads');
		if (!tetradsLayer) throw new Error('The Tetrads benchmarking layer is not configured.');

		const { headers } = await loadBenchmarkCsv(tetradsLayer);
		const columns = headers.filter(column => column !== 'site' && column !== 'siteId');
		setBenchmarkColumnOptions(columns);
		restoreBenchmarkOptions(columns);
	} catch (error) {
		console.error('Unable to load shared benchmarking columns:', error);
		mapStatus.textContent = 'Unable to load benchmarking columns.';
		benchmarkColumnSelect.replaceChildren(new Option('Unable to load columns', ''));
		benchmarkColumnSelect.disabled = true;
	}
}

async function addSpeciesQualityMetricsToBenchmarkCsvs(scoresByDataset) {
	const updates = [];
	for (const layer of benchmarkingLayers) {
		const { headers, rows } = await loadBenchmarkCsv(layer);
		const siteScores = scoresByDataset.get(layer.statisticsCsv);
		if (!siteScores) throw new Error(`No calculated species quality metrics were found for ${layer.name}.`);
		const scoresBySiteId = new Map(siteScores.map(site => [site.siteId, site]));
		const metrics = rows.map(row => {
			const site = scoresBySiteId.get(row.siteId.trim());
			if (!site) {
				throw new Error(`No calculated species quality metrics were found for siteId "${row.siteId}".`);
			}
			return site;
		});
		updates.push({ layer, headers, rows, metrics });
	}

	for (const { layer, headers, rows, metrics } of updates) {
		for (let index = 0; index < rows.length; index += 1) {
			for (const column of speciesQualityMetricColumns) {
				rows[index][column] = String(metrics[index][column]);
			}
		}
		for (const column of speciesQualityMetricColumns) {
			if (!headers.includes(column)) headers.push(column);
		}
	}

	const tetradsUpdate = updates.find(({ layer }) => layer.id === 'tetrads');
	if (!tetradsUpdate) throw new Error('The Tetrads benchmarking layer is not configured.');
	return tetradsUpdate.headers;
}

function colorRamp(value, minimum, maximum, rampName) {
	const stops = colorRamps[rampName];
	if (!stops) throw new Error(`Unknown benchmarking colour ramp "${rampName}".`);

	const normalized = minimum === maximum
		? 0.5
		: Math.max(0, Math.min(1, (value - minimum) / (maximum - minimum)));
	const position = normalized * (stops.length - 1);
	const lowerIndex = Math.floor(position);
	const upperIndex = Math.min(lowerIndex + 1, stops.length - 1);
	const fraction = position - lowerIndex;
	const lower = stops[lowerIndex].slice(1);
	const upper = stops[upperIndex].slice(1);
	const channels = [0, 2, 4].map(offset => {
		const start = Number.parseInt(lower.slice(offset, offset + 2), 16);
		const end = Number.parseInt(upper.slice(offset, offset + 2), 16);
		return Math.round(start + (end - start) * fraction).toString(16).padStart(2, '0');
	});
	return `#${channels.join('')}`;
}

function transformBenchmarkValue(value, transform) {
	switch (transform) {
		case 'none':
			return value;
		case 'sqrt':
			return Math.sqrt(value);
		case 'cbrt':
			return Math.cbrt(value);
		case 'log':
			return Math.log1p(value);
		case 'log10':
			return Math.log10(value + 1);
		default:
			throw new Error(`Unknown benchmarking transform "${transform}".`);
	}
}

async function createBenchmarkColorExpression(layer, column, transform, ramp) {
	const { rows } = await loadBenchmarkCsv(layer);
	const valuesBySite = new Map();
	let minimum = Infinity;
	let maximum = -Infinity;
	let rawMinimum = Infinity;
	let rawMaximum = -Infinity;
	for (const row of rows) {
		const site = row.site.trim();
		const rawValue = row[column].trim();
		if (!site || !rawValue) continue;
		const value = Number(rawValue);
		if (!Number.isFinite(value) || value < 0) continue;
		const transformedValue = transformBenchmarkValue(value, transform);

		valuesBySite.set(site, transformedValue);
		rawMinimum = Math.min(rawMinimum, value);
		rawMaximum = Math.max(rawMaximum, value);
		minimum = Math.min(minimum, transformedValue);
		maximum = Math.max(maximum, transformedValue);
	}
	if (valuesBySite.size === 0) {
		throw new Error(`Column "${column}" contains no numeric site values.`);
	}

	const expression = ['match', ['get', layer.siteProperty]];
	for (const [site, value] of valuesBySite) {
		expression.push(site, colorRamp(value, minimum, maximum, ramp));
	}
	expression.push('rgba(0, 0, 0, 0)');
	return {
		expression,
		sites: [...valuesBySite.keys()],
		minimum: rawMinimum,
		maximum: rawMaximum,
	};
}

function inverseTransformBenchmarkValue(value, transform) {
	switch (transform) {
		case 'none':
			return value;
		case 'sqrt':
			return value ** 2;
		case 'cbrt':
			return value ** 3;
		case 'log':
			return Math.expm1(value);
		case 'log10':
			return (10 ** value) - 1;
		default:
			throw new Error(`Unknown benchmarking transform "${transform}".`);
	}
}

function niceIntegerTickStep(range) {
	const roughStep = range / 10;
	const magnitude = 10 ** Math.floor(Math.log10(roughStep));
	const normalizedStep = roughStep / magnitude;
	const multiplier = normalizedStep <= 1
		? 1
		: normalizedStep <= 2
			? 2
			: normalizedStep <= 5
				? 5
				: 10;
	return Math.max(1, multiplier * magnitude);
}

function getBenchmarkLegendTickValues(minimum, maximum, transform) {
	const firstInteger = Math.ceil(minimum);
	const lastInteger = Math.floor(maximum);
	if (firstInteger > lastInteger) return [...new Set([minimum, maximum])];

	const integerCount = lastInteger - firstInteger + 1;
	if (integerCount <= 21) {
		return Array.from({ length: integerCount }, (_, index) => firstInteger + index);
	}

	const values = [firstInteger];
	if (transform === 'none') {
		const step = niceIntegerTickStep(lastInteger - firstInteger);
		const firstStep = Math.ceil(firstInteger / step) * step;
		for (let value = firstStep; value < lastInteger; value += step) {
			values.push(value);
		}
	} else {
		const transformedMinimum = transformBenchmarkValue(firstInteger, transform);
		const transformedMaximum = transformBenchmarkValue(lastInteger, transform);
		const intervals = 10;
		for (let index = 1; index < intervals; index += 1) {
			const transformedValue = transformedMinimum
				+ ((transformedMaximum - transformedMinimum) * index) / intervals;
			const value = Math.round(inverseTransformBenchmarkValue(transformedValue, transform));
			if (value > values[values.length - 1] && value < lastInteger) values.push(value);
		}
	}
	if (lastInteger > values[values.length - 1]) values.push(lastInteger);
	return values;
}

function formatBenchmarkLegendTick(value) {
	return new Intl.NumberFormat(undefined, {
		maximumFractionDigits: 0,
	}).format(Math.round(value));
}

function hideBenchmarkLegend() {
	benchmarkLegend.hidden = true;
}

function updateBenchmarkLegend(layer, column, minimum, maximum) {
	benchmarkLegend.hidden = false;
	benchmarkLegendTitle.textContent = `${layer.name} · ${getBenchmarkColumnLabel(column)}`;
	benchmarkLegendGradient.style.backgroundImage = `linear-gradient(to right, ${colorRamps[selectedBenchmarkRamp].join(', ')})`;
	benchmarkLegendTicks.replaceChildren();

	const tickValues = getBenchmarkLegendTickValues(
		minimum,
		maximum,
		selectedBenchmarkTransform,
	);
	const transformedMinimum = transformBenchmarkValue(minimum, selectedBenchmarkTransform);
	const transformedMaximum = transformBenchmarkValue(maximum, selectedBenchmarkTransform);
	const gradientWidth = benchmarkLegendGradient.clientWidth;
	const labelMeasure = document.createElement('canvas').getContext('2d');
	if (!labelMeasure) throw new Error('Unable to measure benchmarking legend labels.');
	labelMeasure.font = window.getComputedStyle(benchmarkLegendTicks).font;

	const ticks = tickValues.map(value => {
		const position = minimum === maximum
			? 50
			: (
				(transformBenchmarkValue(value, selectedBenchmarkTransform) - transformedMinimum)
				/ (transformedMaximum - transformedMinimum)
			) * 100;
		const label = formatBenchmarkLegendTick(value);
		return {
			label,
			labelWidth: labelMeasure.measureText(label).width + 2,
			position,
			value,
		};
	});
	const labelBounds = (tick, index) => {
		const x = (tick.position / 100) * gradientWidth;
		if (index === 0 && ticks.length > 1) return { left: x, right: x + tick.labelWidth };
		if (index === ticks.length - 1 && ticks.length > 1) {
			return { left: x - tick.labelWidth, right: x };
		}
		return { left: x - tick.labelWidth / 2, right: x + tick.labelWidth / 2 };
	};
	const visibleLabels = new Set();
	if (ticks.length > 0) {
		visibleLabels.add(0);
		let lastVisibleIndex = 0;
		const finalBounds = labelBounds(ticks[ticks.length - 1], ticks.length - 1);
		for (let index = 1; index < ticks.length - 1; index += 1) {
			const bounds = labelBounds(ticks[index], index);
			const previousBounds = labelBounds(ticks[lastVisibleIndex], lastVisibleIndex);
			if (bounds.left >= previousBounds.right + 2 && bounds.right <= finalBounds.left - 2) {
				visibleLabels.add(index);
				lastVisibleIndex = index;
			}
		}
		if (ticks.length > 1) visibleLabels.add(ticks.length - 1);
	}

	for (const [index, tickValue] of ticks.entries()) {
		const tick = document.createElement('span');
		tick.className = 'benchmark-legend-tick';
		tick.style.left = `${tickValue.position}%`;
		if (ticks.length === 1) tick.classList.add('benchmark-legend-tick--single');
		else if (index === 0) tick.classList.add('benchmark-legend-tick--start');
		else if (index === ticks.length - 1) tick.classList.add('benchmark-legend-tick--end');

		const mark = document.createElement('span');
		mark.className = 'benchmark-legend-tick-mark';
		mark.setAttribute('aria-hidden', 'true');
		tick.append(mark);

		const label = document.createElement('span');
		label.className = 'benchmark-legend-tick-label';
		label.textContent = tickValue.label;
		label.hidden = !visibleLabels.has(index);
		tick.append(label);
		benchmarkLegendTicks.append(tick);
	}
}

async function syncSelectedBenchmarkLayer(request) {
	const layer = benchmarkingLayers.find(candidate => candidate.id === activeBenchmarkLayerId);
	const loadRequest = layer ? beginLayerLoad(layer) : null;
	try {
		if (layer) {
			await ensureVectorMap();
		} else if (vectorLayer) {
			await vectorMapReady;
		}
		if (request !== benchmarkLayerRequest) return;

		hideBenchmarkLegend();
		benchmarkColorExpressions.clear();
		benchmarkMetricSites.clear();
		if (vectorMap) {
			for (const benchmarkLayer of benchmarkingLayers) removeMapLayer(benchmarkLayer);
		}
		if (!layer) {
			if (vectorLayer) await reorderMapLayers();
			return;
		}

		if (selectedBenchmarkColumn) {
			try {
				const { expression, sites, minimum, maximum } = await createBenchmarkColorExpression(
					layer,
					selectedBenchmarkColumn,
					selectedBenchmarkTransform,
					selectedBenchmarkRamp,
				);
				if (request !== benchmarkLayerRequest) return;
				benchmarkColorExpressions.set(layer.id, expression);
				benchmarkMetricSites.set(layer.id, new Set(sites));
				updateBenchmarkLegend(layer, selectedBenchmarkColumn, minimum, maximum);
			} catch (error) {
				if (request !== benchmarkLayerRequest) return;
				hideBenchmarkLegend();
				console.error(`Unable to style "${layer.name}" by "${selectedBenchmarkColumn}":`, error);
				mapStatus.textContent = `Unable to style ${layer.name} by ${selectedBenchmarkColumn}.`;
				selectedBenchmarkColumn = '';
				benchmarkColumnSelect.value = '';
			}
		}

		if (request !== benchmarkLayerRequest) return;
		addMapLayer(layer);
		waitForLayerSource(layer, loadRequest);
		await reorderMapLayers();
	} catch (error) {
		if (request !== benchmarkLayerRequest) return;
		hideBenchmarkLegend();
		console.error('Unable to update the selected benchmarking layer:', error);
		mapStatus.textContent = layer
			? `Unable to load ${layer.name}. Check the local server and PMTiles file.`
			: 'Unable to update the benchmarking layers.';
		if (layer && loadRequest !== null) finishLayerLoad(layer.id, loadRequest);
	}
}

function selectBenchmarkLayer(layerId) {
	invalidateFeaturePopup();
	for (const layer of benchmarkingLayers) cancelLayerLoad(layer.id);
	activeBenchmarkLayerId = layerId;
	for (const layer of benchmarkingLayers) selectedLayers.delete(layer.id);
	if (layerId) selectedLayers.add(layerId);
	updateSelectedCounts();
	hideBenchmarkLegend();
	benchmarkColorExpressions.clear();
	benchmarkLayerRequest += 1;
	saveBenchmarkOptions();
	void syncSelectedBenchmarkLayer(benchmarkLayerRequest);
}

function selectBenchmarkColumn() {
	invalidateFeaturePopup();
	pendingBenchmarkColumn = '';
	selectedBenchmarkColumn = benchmarkColumnSelect.value;
	hideBenchmarkLegend();
	benchmarkColorExpressions.clear();
	benchmarkLayerRequest += 1;
	saveBenchmarkOptions();
	void syncSelectedBenchmarkLayer(benchmarkLayerRequest);
}

function selectBenchmarkTransform() {
	selectedBenchmarkTransform = benchmarkTransformSelect.value;
	saveBenchmarkOptions();
	if (!selectedBenchmarkColumn) return;
	hideBenchmarkLegend();
	benchmarkColorExpressions.clear();
	benchmarkLayerRequest += 1;
	void syncSelectedBenchmarkLayer(benchmarkLayerRequest);
}

function selectBenchmarkRamp() {
	selectedBenchmarkRamp = benchmarkRampSelect.value;
	saveBenchmarkOptions();
	if (!selectedBenchmarkColumn) return;
	hideBenchmarkLegend();
	benchmarkColorExpressions.clear();
	benchmarkLayerRequest += 1;
	void syncSelectedBenchmarkLayer(benchmarkLayerRequest);
}

benchmarkColumnSelect.addEventListener('change', selectBenchmarkColumn);
benchmarkTransformSelect.addEventListener('change', selectBenchmarkTransform);
benchmarkRampSelect.addEventListener('change', selectBenchmarkRamp);
benchmarkHideNullValuesControl.addEventListener('change', () => {
	saveBenchmarkOptions();
	const layer = benchmarkingLayers.find(candidate => candidate.id === activeBenchmarkLayerId);
	if (layer) updateBenchmarkNullValueFilter(layer);
});
document.querySelector('#benchmarking-none').addEventListener('change', event => {
	if (event.currentTarget.checked) selectBenchmarkLayer(null);
});
benchmarkColourInput.addEventListener('input', () => {
	benchmarkSharedStyle.color = benchmarkColourInput.value;
	const layer = benchmarkingLayers.find(candidate => candidate.id === activeBenchmarkLayerId);
	if (layer) updateMapLayerStyle(layer);
});
benchmarkColourInput.addEventListener('change', saveBenchmarkSharedStyle);
benchmarkOpacityInput.addEventListener('input', () => {
	const fillOpacity = Number(benchmarkOpacityInput.value);
	benchmarkSharedStyle.fillOpacity = fillOpacity;
	benchmarkOpacityValue.value = `${fillOpacity}%`;
	benchmarkOpacityValue.textContent = `${fillOpacity}%`;
	const layer = benchmarkingLayers.find(candidate => candidate.id === activeBenchmarkLayerId);
	if (layer) updateMapLayerStyle(layer);
});
benchmarkOpacityInput.addEventListener('change', saveBenchmarkSharedStyle);
benchmarkBorderWidthInput.addEventListener('input', () => {
	const borderWidth = Number(benchmarkBorderWidthInput.value);
	benchmarkSharedStyle.borderWidth = borderWidth;
	benchmarkBorderWidthValue.value = `${borderWidth.toFixed(1)} px`;
	benchmarkBorderWidthValue.textContent = `${borderWidth.toFixed(1)} px`;
	const layer = benchmarkingLayers.find(candidate => candidate.id === activeBenchmarkLayerId);
	if (layer) updateMapLayerStyle(layer);
});
benchmarkBorderWidthInput.addEventListener('change', saveBenchmarkSharedStyle);
void populateBenchmarkColumns();

function closeLayerStylePanels() {
	for (const list of layerLists) {
		for (const entry of list.querySelectorAll('.layer-entry')) {
			const settingsPanel = entry.querySelector('.layer-settings');
			const styleButton = entry.querySelector('.layer-swatch-button');
			if (!settingsPanel || !styleButton) continue;
			settingsPanel.hidden = true;
			styleButton.setAttribute('aria-expanded', 'false');
		}
	}
}

function createLayerControl(layer, layerList) {
	const entry = document.createElement('div');
	entry.className = 'layer-entry';
	entry.dataset.layerId = layer.id;

	const row = document.createElement('div');
	row.className = 'layer-row';
	if (benchmarkingLayerIds.has(layer.id)) {
		row.classList.add('benchmark-layer-row');
		row.innerHTML = `<input id="layer-${layer.id}" type="radio" name="benchmarking-layer" value="${layer.id}">`
			+ `<label class="layer-label" for="layer-${layer.id}">${layer.name}</label>`;
		entry.append(row);
		row.querySelector('input').addEventListener('change', event => {
			if (event.currentTarget.checked) selectBenchmarkLayer(layer.id);
		});
		layerList.append(entry);
		return;
	}

	const style = layerStyles[layer.id];
	row.draggable = true;
	row.title = 'Drag to change layer order';
	row.innerHTML = `<input id="layer-${layer.id}" type="checkbox">`
		+ `<button class="layer-swatch-button" type="button" aria-label="Style ${layer.name}" `
		+ `aria-controls="layer-settings-${layer.id}" aria-expanded="false">`
		+ `<span class="layer-swatch" style="--swatch-color:${style.color};--swatch-background:${style.color}20"></span>`
		+ '</button>'
		+ `<label class="layer-label" for="layer-${layer.id}">${layer.controlLabel ?? layer.name}</label>`;

	const settingsPanel = document.createElement('div');
	settingsPanel.id = `layer-settings-${layer.id}`;
	settingsPanel.className = 'layer-settings';
	settingsPanel.hidden = true;
	const opacityLabel = layer.geometry === 'point' ? 'Point opacity' : 'Fill opacity';
	settingsPanel.innerHTML = '<label class="layer-style-control">'
		+ '<span>Colour</span>'
		+ `<input class="layer-colour-input" type="color" value="${style.color}">`
		+ '</label>';
	if (layer.geometry !== 'point') {
		settingsPanel.insertAdjacentHTML(
			'beforeend',
			'<label class="layer-style-control">'
				+ `<span>${opacityLabel} <output class="layer-opacity-value">${style.fillOpacity}%</output></span>`
				+ `<input class="layer-opacity-input" type="range" min="0" max="100" step="1" value="${style.fillOpacity}">`
				+ '</label>',
		);
	}

	entry.append(row, settingsPanel);

	let rowDragAllowed = true;
	row.addEventListener('pointerdown', event => {
		rowDragAllowed = !(event.target instanceof Element && event.target.closest('button, input'));
	});
	row.addEventListener('dragstart', event => {
		if (!rowDragAllowed) {
			event.preventDefault();
			return;
		}
		draggedLayerEntry = entry;
		draggedLayerList = layerList;
		row.classList.add('is-dragging');
		dropTargetEntry = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', layer.id);
		}
	});
	row.addEventListener('dragover', event => {
		if (
			!draggedLayerEntry
			|| draggedLayerEntry === entry
			|| draggedLayerList !== layerList
		) return;
		event.preventDefault();
		dropTargetEntry?.querySelector('.layer-row')?.classList.remove('drop-before', 'drop-after');
		dropTargetEntry = entry;
		const bounds = row.getBoundingClientRect();
		dropBeforeTarget = event.clientY < bounds.top + bounds.height / 2;
		row.classList.add(dropBeforeTarget ? 'drop-before' : 'drop-after');
	});
	row.addEventListener('drop', event => {
		if (
			!draggedLayerEntry
			|| draggedLayerEntry === entry
			|| draggedLayerList !== layerList
		) return;
		event.preventDefault();
		layerList.insertBefore(
			draggedLayerEntry,
			dropBeforeTarget ? entry : entry.nextSibling,
		);
	});
	row.addEventListener('dragend', () => {
		row.classList.remove('is-dragging');
		dropTargetEntry?.querySelector('.layer-row')?.classList.remove('drop-before', 'drop-after');
		draggedLayerEntry = null;
		draggedLayerList = null;
		dropTargetEntry = null;
		void reorderMapLayers();
	});

	const styleButton = row.querySelector('.layer-swatch-button');
	styleButton.addEventListener('click', () => {
		const shouldOpen = settingsPanel.hidden;
		closeLayerStylePanels();
		if (shouldOpen) {
			settingsPanel.hidden = false;
			styleButton.setAttribute('aria-expanded', 'true');
		}
	});

	const swatch = styleButton.querySelector('.layer-swatch');
	const colorInput = settingsPanel.querySelector('.layer-colour-input');
	colorInput.addEventListener('input', () => {
		layerStyles[layer.id].color = colorInput.value;
		swatch.style.setProperty('--swatch-color', colorInput.value);
		swatch.style.setProperty('--swatch-background', `${colorInput.value}20`);
		updateMapLayerStyle(layer);
	});
	colorInput.addEventListener('change', saveLayerStyles);

	const opacityInput = settingsPanel.querySelector('.layer-opacity-input');
	if (opacityInput) {
		const opacityValue = settingsPanel.querySelector('.layer-opacity-value');
		opacityInput.addEventListener('input', () => {
			const fillOpacity = Number(opacityInput.value);
			layerStyles[layer.id].fillOpacity = fillOpacity;
			opacityValue.value = `${fillOpacity}%`;
			opacityValue.textContent = `${fillOpacity}%`;
			updateMapLayerStyle(layer);
		});
		opacityInput.addEventListener('change', saveLayerStyles);
	}

	const checkbox = row.querySelector('input[type="checkbox"]');
	checkbox.addEventListener('change', () => {
		if (checkbox.checked) {
			selectedLayers.add(layer.id);
		} else {
			selectedLayers.delete(layer.id);
		}

		void syncMapLayer(layer, checkbox);
		updateSelectedCounts();
	});

	layerList.append(entry);
}

for (const layer of benchmarkingLayers) {
	createLayerControl(layer, benchmarkingLayerOptions);
}
for (const layer of otherLayers) {
	createLayerControl(layer, otherLayerOptions);
}
for (const layer of bapLayers) {
	createLayerControl(layer, bapLayerOptions);
}
for (const layer of lnrsLayers) {
	createLayerControl(layer, lnrsLayerOptions);
}
for (const layer of recordLayers) {
	createLayerControl(layer, recordsLayerOptions);
}

document.addEventListener('pointerdown', event => {
	if (!(event.target instanceof Element)) return;
	if (event.target.closest('.layer-entry .layer-settings, .layer-entry .layer-swatch-button')) return;
	closeLayerStylePanels();
});

const coordinates = document.querySelector('#coordinates');
map.on('mousemove', event => {
	const latitude = Math.abs(event.latlng.lat).toFixed(2);
	const longitude = Math.abs(event.latlng.lng).toFixed(2);
	const northSouth = event.latlng.lat >= 0 ? 'N' : 'S';
	const eastWest = event.latlng.lng >= 0 ? 'E' : 'W';
	coordinates.textContent = `${latitude}° ${northSouth} · ${longitude}° ${eastWest}`;
});

for (const basemap of Object.values(basemaps)) {
	basemap.on('tileerror', () => {
		mapStatus.textContent = 'Basemap tiles could not be reached. Check your internet connection.';
	});
}

downloadMapButton.addEventListener('click', () => void downloadMapImage());

const workspace = document.querySelector('.workspace');
const mapViewButton = document.querySelector('#map-view-button');
const tableViewButton = document.querySelector('#table-view-button');
const tableView = document.querySelector('#table-view');
const benchmarkDatasetInputs = document.querySelectorAll('input[name="benchmark-dataset"]');
const benchmarkTableElement = document.querySelector('#benchmark-table');
const satTotalsReport = document.querySelector('#sat-totals-report');
const tableStatus = document.querySelector('#table-status');
const dataTableOptionsStorageKey = 'site-explorer.data-table-options.v1';
const speciesQualityRecalculateButton = document.querySelector('.species-quality-recalculate');
const speciesQualityDownloadButton = document.querySelector('#species-quality-download');
const speciesQualityUploadButton = document.querySelector('#species-quality-upload-button');
const speciesQualityUploadInput = document.querySelector('#species-quality-upload-input');
const speciesQualityUploadStatus = document.querySelector('#species-quality-upload-status');
const speciesQualityUseUploadedStatusInput = document.querySelector('#species-quality-use-uploaded-status');
const speciesQualityLancsRareCount = document.querySelector('#species-quality-lr-count');
const speciesQualityLancsScarceCount = document.querySelector('#species-quality-ls-count');
const speciesQualityLancsRareTotalCount = document.querySelector('#species-quality-total-count-lr');
const speciesQualityLancsScarceTotalCount = document.querySelector('#species-quality-total-count-ls');
const speciesQualityCalculationDialog = document.querySelector('#species-quality-calculation-dialog');
const speciesQualityProgress = document.querySelector('#species-quality-progress');
const speciesQualityProgressStatus = document.querySelector('#species-quality-progress-status');
const speciesQualityError = document.querySelector('#species-quality-error');
const speciesQualityInputs = [
	document.querySelector('#lancs-rare-threshold'),
	document.querySelector('#lancs-scarce-threshold'),
	document.querySelector('#lancs-scarce-score'),
	document.querySelector('#lancs-rare-score'),
	document.querySelector('#nationally-scarce-score'),
	document.querySelector('#nationally-rare-score'),
];
const highlightingHelpDialog = document.querySelector('#highlighting-help-dialog');
const highlightingHelpTitle = document.querySelector('#highlighting-help-title');
const highlightingHelpText = document.querySelector('#highlighting-help-text');
const highlightTopPercentInput = document.querySelector('#highlight-top-percent');
const highlightTopSiteQualityPercentInput = document.querySelector('#highlight-top-site-quality-percent');
const highlightNationalThresholdPercentInput = document.querySelector('#highlight-national-threshold-percent');
const useLernRatioInput = document.querySelector('#use-lern-ratio-for-threshold-percent');
const topSitesPercentLabel = document.querySelector('#top-sites-percent-label');
const topSiteQualityPercentLabel = document.querySelector('#top-site-quality-percent-label');
const topSatPercentReadouts = {
	metricLabel: document.querySelector('#top-sites-metric-label'),
	boundaryMetricLabel: document.querySelector('#top-sites-boundary-metric-label'),
	cutoffValue: document.querySelector('#lern-sat-taxa-at-n-percent-value'),
	boundaryOperator: document.querySelector('#lern-sat-taxa-boundary-operator'),
	boundaryValue: document.querySelector('#lern-sat-taxa-boundary-value'),
	highlightedCount: document.querySelector('#number-of-sites-at-lern-sat-taxa-boundary-value'),
};
const topSiteQualityPercentReadouts = {
	metricLabel: document.querySelector('#top-site-quality-metric-label'),
	boundaryMetricLabel: document.querySelector('#top-site-quality-boundary-metric-label'),
	cutoffValue: document.querySelector('#top-site-quality-at-n-percent-value'),
	boundaryOperator: document.querySelector('#top-site-quality-boundary-operator'),
	boundaryValue: document.querySelector('#top-site-quality-boundary-value'),
	highlightedCount: document.querySelector('#number-of-sites-at-top-site-quality-boundary-value'),
};
const pantheonThresholdValue = document.querySelector('#pantheon-threshold-value');
const calculatedThresholdValue = document.querySelector('#calculated-threshold-value');
const calculatedThresholdLabelValue = document.querySelector('#calculated-threshold-label-value');
const numberOfSitesHighlightedValue = document.querySelector('#number-of-sites-highlighted-value');
const topPantheonThresholdValue = document.querySelector('#top-pantheon-threshold-value');
const ratioPantheonSatTaxaValue = document.querySelector('#ratio-pantheon-sat-taxa-value');
const ratioLernSatTaxaValue = document.querySelector('#ratio-lern-sat-taxa-value');
const ratioLernToPantheonValue = document.querySelector('#ratio-lern-to-pantheon-value');
const highlightModeInputs = document.querySelectorAll('input[name="highlight-mode"]');
let benchmarkTable;
let benchmarkTableRequest = 0;
let loadedBenchmarkDataset = '';
let loadingBenchmarkDataset = '';
let activeSortField = '';
let loadedTableStatus = '';
let satThresholds;
let satThresholdsPromise;
let highlightingHelpPromise;
let speciesQualityScoresByDataset = new Map();
let uploadedLancashireStatuses = new Map();
let recordStatusByTvk = new Map();
let recordsTvksByStatus = new Map(['nr', 'ns', 'lr', 'ls'].map(status => [status, new Set()]));
let savedLancsThresholdValues;
let thresholdSpeciesQualityScoresByDataset;
let thresholdSpeciesQualityParameterSnapshot;
let thresholdSpeciesQualityClassificationCounts;
let lastCalculatedSpeciesQualityParameterSnapshot;
let uploadedStatusRevision = 0;
let speciesQualityCalculationInProgress = false;

function parseBenchmarkTableCsv(csvText) {
	const { headers, rows } = parseCsv(csvText);
	if (headers.some(header => !header)) throw new Error('The CSV file contains an empty column name.');
	if (new Set(headers).size !== headers.length) throw new Error('The CSV file contains duplicate column names.');
	const data = rows.map(record => Object.fromEntries(
		headers.map(header => {
			const value = record[header];
			if (header === 'site' || value.trim() === '') return [header, value];
			const numericValue = Number(value);
			return [header, Number.isFinite(numericValue) ? numericValue : value];
		}),
	));

	return { headers, data };
}

function getSelectedBenchmarkDataset() {
	const selectedDataset = document.querySelector('input[name="benchmark-dataset"]:checked');
	if (!selectedDataset) throw new Error('No benchmarking dataset is selected.');
	return selectedDataset;
}

function saveDataTableOptions() {
	try {
		localStorage.setItem(dataTableOptionsStorageKey, JSON.stringify({
			dataset: getSelectedBenchmarkDataset().value,
			highlightMode: document.querySelector('input[name="highlight-mode"]:checked')?.value,
			topPercent: highlightTopPercentInput.value,
			topSiteQualityPercent: highlightTopSiteQualityPercentInput.value,
			nationalThresholdPercent: highlightNationalThresholdPercentInput.value,
			useLernRatio: useLernRatioInput.checked,
			speciesQualityValues: speciesQualityInputs.map((input, index) => (
				index < 2 && speciesQualityUseUploadedStatusInput.checked && savedLancsThresholdValues
					? savedLancsThresholdValues[index]
					: input.value
			)),
		}));
	} catch (error) {
		console.error('Unable to save data table options:', error);
		tableStatus.textContent = 'Unable to save data table options in this browser.';
	}
}

function restoreDataTableOptions() {
	try {
		const storedValue = localStorage.getItem(dataTableOptionsStorageKey);
		if (storedValue === null) return;

		const options = JSON.parse(storedValue);
		const datasetValues = new Set([...benchmarkDatasetInputs].map(input => input.value));
		const highlightModes = new Set([...highlightModeInputs].map(input => input.value));
		if (
			!options
			|| typeof options !== 'object'
			|| Array.isArray(options)
			|| !datasetValues.has(options.dataset)
			|| !highlightModes.has(options.highlightMode)
			|| typeof options.topPercent !== 'string'
			|| (options.topSiteQualityPercent !== undefined && typeof options.topSiteQualityPercent !== 'string')
			|| typeof options.nationalThresholdPercent !== 'string'
			|| typeof options.useLernRatio !== 'boolean'
			|| !Array.isArray(options.speciesQualityValues)
			|| options.speciesQualityValues.length !== speciesQualityInputs.length
			|| options.speciesQualityValues.some(value => typeof value !== 'string')
		) {
			throw new Error('Saved data table options are invalid.');
		}

		for (const input of benchmarkDatasetInputs) input.checked = input.value === options.dataset;
		for (const input of highlightModeInputs) input.checked = input.value === options.highlightMode;
		highlightTopPercentInput.value = options.topPercent;
		if (typeof options.topSiteQualityPercent === 'string') {
			highlightTopSiteQualityPercentInput.value = options.topSiteQualityPercent;
		}
		highlightNationalThresholdPercentInput.value = options.nationalThresholdPercent;
		useLernRatioInput.checked = options.useLernRatio;
		speciesQualityInputs.forEach((input, index) => {
			input.value = options.speciesQualityValues[index];
		});
	} catch (error) {
		console.error('Unable to load saved data table options:', error);
		tableStatus.textContent = 'Unable to load saved data table options. Using defaults.';
	}
}

function updateSpeciesQualityProgress(message, value, state = '') {
	speciesQualityProgress.hidden = false;
	speciesQualityProgress.value = value;
	speciesQualityProgressStatus.hidden = false;
	speciesQualityProgressStatus.textContent = message;
	if (state) {
		speciesQualityProgressStatus.dataset.state = state;
	} else {
		delete speciesQualityProgressStatus.dataset.state;
	}
}

function updateSpeciesQualityClassificationCounts(counts) {
	speciesQualityLancsRareCount.textContent = counts.lr.toLocaleString();
	speciesQualityLancsScarceCount.textContent = counts.ls.toLocaleString();
	speciesQualityLancsRareTotalCount.textContent = counts.total.toLocaleString();
	speciesQualityLancsScarceTotalCount.textContent = counts.total.toLocaleString();
}

function getSpeciesQualityThresholdParameterSnapshot() {
	return JSON.stringify({
		thresholds: speciesQualityInputs.slice(0, 2).map(input => input.value),
		scores: speciesQualityInputs.slice(2).map(input => input.value),
	});
}

function getSpeciesQualityParameterSnapshot() {
	const usesUploadedStatuses = speciesQualityUseUploadedStatusInput.checked;
	return JSON.stringify({
		usesUploadedStatuses,
		thresholds: usesUploadedStatuses ? null : speciesQualityInputs.slice(0, 2).map(input => input.value),
		scores: speciesQualityInputs.slice(2).map(input => input.value),
		uploadedStatusRevision: usesUploadedStatuses ? uploadedStatusRevision : null,
	});
}

function updateSpeciesQualityRecalculateButtonState() {
	speciesQualityRecalculateButton.disabled = speciesQualityCalculationInProgress
		|| getSpeciesQualityParameterSnapshot() === lastCalculatedSpeciesQualityParameterSnapshot;
}

function setSpeciesQualityParameterControlsDisabled(disabled) {
	speciesQualityInputs.forEach((input, index) => {
		input.disabled = disabled || (index < 2 && speciesQualityUseUploadedStatusInput.checked);
	});
}

function setSpeciesQualityUploadedOverride(enabled) {
	const thresholdInputs = speciesQualityInputs.slice(0, 2);
	if (enabled) {
		if (!savedLancsThresholdValues) {
			savedLancsThresholdValues = thresholdInputs.map(input => input.value);
		}
		speciesQualityUseUploadedStatusInput.checked = true;
		thresholdInputs.forEach(input => {
			input.value = '';
			input.disabled = true;
		});
	} else {
		speciesQualityUseUploadedStatusInput.checked = false;
		if (savedLancsThresholdValues) {
			thresholdInputs.forEach((input, index) => {
				input.value = savedLancsThresholdValues[index];
			});
			savedLancsThresholdValues = undefined;
		}
		thresholdInputs.forEach(input => {
			input.disabled = speciesQualityCalculationInProgress;
		});
	}
	updateSpeciesQualityRecalculateButtonState();
}

function readSpeciesQualityInputValues(inputs) {
	const values = {};
	for (const [label, input, value] of inputs) {
		const validationInput = value === undefined ? input : input.cloneNode();
		if (value !== undefined) {
			validationInput.disabled = false;
			validationInput.value = value;
		}
		if (!validationInput.checkValidity() || !Number.isFinite(validationInput.valueAsNumber)) {
			if (value === undefined) input.reportValidity();
			throw new Error(`Enter a valid value for ${label}.`);
		}
		values[label] = validationInput.valueAsNumber;
	}
	return values;
}

function readLancsThresholds() {
	const [lancsRareThresholdInput, lancsScarceThresholdInput] = speciesQualityInputs;
	const useSavedValues = speciesQualityUseUploadedStatusInput.checked && savedLancsThresholdValues;
	const values = readSpeciesQualityInputValues([
		['Lancs rare threshold', lancsRareThresholdInput, useSavedValues ? savedLancsThresholdValues[0] : undefined],
		['Lancs scarce threshold', lancsScarceThresholdInput, useSavedValues ? savedLancsThresholdValues[1] : undefined],
	]);
	return {
		lancsRareThreshold: values['Lancs rare threshold'],
		lancsScarceThreshold: values['Lancs scarce threshold'],
	};
}

function readSpeciesQualityParameters() {
	const [, , lancsScarceScoreInput, lancsRareScoreInput,
		nationallyScarceScoreInput, nationallyRareScoreInput] = speciesQualityInputs;
	const thresholds = speciesQualityUseUploadedStatusInput.checked ? {} : readLancsThresholds();
	const values = readSpeciesQualityInputValues([
		['Lancs scarce', lancsScarceScoreInput],
		['Lancs rare', lancsRareScoreInput],
		['Nationally scarce', nationallyScarceScoreInput],
		['Nationally rare', nationallyRareScoreInput],
	]);
	return {
		...thresholds,
		lancsScarceScore: values['Lancs scarce'],
		lancsRareScore: values['Lancs rare'],
		nationallyScarceScore: values['Nationally scarce'],
		nationallyRareScore: values['Nationally rare'],
	};
}

function classifyLancashireStatus(gbstatus, tpercent, thresholds) {
	if (gbstatus === 'nr' || gbstatus === 'ns' || tpercent === null) return '';
	if (tpercent <= thresholds.lancsRareThreshold) return 'lr';
	if (tpercent <= thresholds.lancsScarceThreshold) return 'ls';
	return '';
}

async function loadSpeciesQualityCsv(fileName, requiredColumn) {
	const csvUrl = new URL(`./data/benchmarking/${fileName}`, import.meta.url);
	const response = await fetch(csvUrl);
	if (!response.ok) throw new Error(`Request for ${fileName} failed with status ${response.status}.`);
	return parseCsv(await response.text(), requiredColumn);
}

function escapeCsvField(value) {
	const text = String(value);
	return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function downloadLancsClassification() {
	let thresholds;
	try {
		thresholds = readLancsThresholds();
	} catch (error) {
		speciesQualityError.textContent = `Unable to download LR/LS classification: ${error.message}`;
		speciesQualityError.hidden = false;
		return;
	}

	speciesQualityError.hidden = true;
	speciesQualityError.textContent = '';
	speciesQualityDownloadButton.disabled = true;
	try {
		const fileName = 'lern-taxa-status.csv';
		const { headers, rows } = await loadSpeciesQualityCsv(fileName, 'tvk');
		requireCsvColumns(headers, ['gbstatus', 'tpercent'], fileName);
		const addedHeaders = ['lr-threshold', 'ls-threshold', 'lancstatus'];
		const duplicateHeaders = headers.filter(header => addedHeaders.includes(header));
		if (duplicateHeaders.length > 0) {
			throw new Error(`${fileName} already contains derived columns: ${duplicateHeaders.join(', ')}.`);
		}
		const headersWithoutGbstatus = headers.filter(header => header !== 'gbstatus');

		const seenTvks = new Set();
		const outputRows = rows.map(row => {
			const tvk = row.tvk.trim();
			if (!tvk) throw new Error(`${fileName} contains an empty TVK.`);
			if (seenTvks.has(tvk)) throw new Error(`${fileName} contains duplicate TVK "${tvk}".`);
			seenTvks.add(tvk);

			const tpercentValue = row.tpercent.trim();
			const tpercent = tpercentValue === '' ? null : Number(tpercentValue);
			if (tpercent !== null && !Number.isFinite(tpercent)) {
				throw new Error(`The tpercent value for "${tvk}" is not a number.`);
			}
			return [
				...headersWithoutGbstatus.map(header => row[header] ?? ''),
				String(thresholds.lancsRareThreshold),
				String(thresholds.lancsScarceThreshold),
				classifyLancashireStatus(row.gbstatus.trim().toLowerCase(), tpercent, thresholds),
				row.gbstatus,
			];
		});
		const csvContent = [
			[...headersWithoutGbstatus, ...addedHeaders, 'gbstatus'],
			...outputRows,
		].map(row => row.map(escapeCsvField).join(',')).join('\r\n') + '\r\n';
		const downloadUrl = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv;charset=utf-8' }));
		const downloadLink = document.createElement('a');
		downloadLink.href = downloadUrl;
		downloadLink.download = 'lern-taxa-status-lr-ls-classification.csv';
		document.body.append(downloadLink);
		downloadLink.click();
		window.setTimeout(() => {
			downloadLink.remove();
			URL.revokeObjectURL(downloadUrl);
		}, 1000);
		tableStatus.textContent = 'LR/LS classification CSV downloaded.';
	} catch (error) {
		console.error('Unable to download LR/LS classification:', error);
		speciesQualityError.textContent = `Unable to download LR/LS classification: ${error.message}`;
		speciesQualityError.hidden = false;
	} finally {
		speciesQualityDownloadButton.disabled = false;
	}
}

function updateSpeciesQualityUploadStatus(message, state) {
	speciesQualityUploadStatus.textContent = message;
	speciesQualityUploadStatus.dataset.state = state;
	speciesQualityUploadStatus.hidden = false;
}

async function importLancsClassification(file) {
	speciesQualityUploadButton.disabled = true;
	try {
		const { headers, rows } = parseCsv(await file.text(), '');
		if (new Set(headers).size !== headers.length) {
			throw new Error('The uploaded CSV contains duplicate column names.');
		}
		requireCsvColumns(headers, ['tvk', 'lancstatus'], file.name || 'uploaded CSV');

		const importedStatuses = new Map();
		let invalidStatusCount = 0;
		let missingTvkCount = 0;
		let duplicateTvkCount = 0;
		for (const row of rows) {
			const tvk = row.tvk.trim();
			if (!tvk) {
				missingTvkCount += 1;
				continue;
			}
			const status = row.lancstatus.trim().toLowerCase();
			if (status !== '' && status !== 'lr' && status !== 'ls') invalidStatusCount += 1;
			if (importedStatuses.has(tvk)) duplicateTvkCount += 1;
			importedStatuses.set(tvk, status === 'lr' || status === 'ls' ? status : '');
		}

		uploadedLancashireStatuses = importedStatuses;
		uploadedStatusRevision += 1;
		speciesQualityUseUploadedStatusInput.disabled = false;
		setSpeciesQualityUploadedOverride(true);
		speciesQualityError.hidden = true;
		speciesQualityError.textContent = '';
		const warnings = [];
		if (invalidStatusCount > 0) {
			warnings.push(`${invalidStatusCount.toLocaleString()} nonblank lancstatus values were not LR or LS and were ignored.`);
		}
		if (missingTvkCount > 0) {
			warnings.push(`${missingTvkCount.toLocaleString()} rows with no TVK were ignored.`);
		}
		if (duplicateTvkCount > 0) {
			warnings.push(`${duplicateTvkCount.toLocaleString()} duplicate TVK rows were found; the last value was used.`);
		}
		updateSpeciesQualityUploadStatus(
			`Loaded ${importedStatuses.size.toLocaleString()} TVK statuses. Uploaded classifications are enabled.${warnings.length > 0 ? ` ${warnings.join(' ')}` : ''}`,
			warnings.length > 0 ? 'warning' : 'success',
		);
		void recalculateSpeciesQuality();
	} catch (error) {
		console.error('Unable to upload LR/LS classification:', error);
		updateSpeciesQualityUploadStatus(`Unable to upload LR/LS classification: ${error.message}`, 'error');
	} finally {
		speciesQualityUploadButton.disabled = false;
		speciesQualityUploadInput.value = '';
	}
}

function requireCsvColumns(headers, requiredColumns, fileName) {
	const missingColumns = requiredColumns.filter(column => !headers.includes(column));
	if (missingColumns.length > 0) {
		throw new Error(`${fileName} is missing required columns: ${missingColumns.join(', ')}.`);
	}
}

async function applySpeciesQualityScoresToViews(scoresByDataset) {
	const benchmarkHeaders = await addSpeciesQualityMetricsToBenchmarkCsvs(scoresByDataset);
	const columns = benchmarkHeaders.filter(column => column !== 'site' && column !== 'siteId');
	const previousSelectedColumn = selectedBenchmarkColumn;
	const pendingColumn = pendingBenchmarkColumn;
	const savedSelectedColumn = loadBenchmarkOptions().column;
	setBenchmarkColumnOptions(columns);
	selectedBenchmarkColumn = columns.includes(previousSelectedColumn)
		? previousSelectedColumn
		: columns.includes(pendingColumn)
			? pendingColumn
			: columns.includes(savedSelectedColumn)
				? savedSelectedColumn
				: '';
	benchmarkColumnSelect.value = selectedBenchmarkColumn;
	if (pendingColumn && selectedBenchmarkColumn === pendingColumn) {
		pendingBenchmarkColumn = '';
		saveBenchmarkOptions();
	}
	if (speciesQualityMetricColumns.includes(selectedBenchmarkColumn)) {
		benchmarkColorExpressions.clear();
		benchmarkLayerRequest += 1;
		void syncSelectedBenchmarkLayer(benchmarkLayerRequest);
	}
	speciesQualityScoresByDataset = scoresByDataset;
	const selectedFile = getSelectedBenchmarkDataset().value;
	if (speciesQualityScoresByDataset.has(selectedFile)) await loadBenchmarkDataset();
}

async function recalculateSpeciesQuality() {
	let parameters;
	try {
		parameters = readSpeciesQualityParameters();
	} catch (error) {
		speciesQualityError.textContent = `Unable to calculate species quality scores: ${error.message}`;
		speciesQualityError.hidden = false;
		updateSpeciesQualityRecalculateButtonState();
		return;
	}

	speciesQualityError.hidden = true;
	speciesQualityError.textContent = '';
	speciesQualityCalculationInProgress = true;
	updateSpeciesQualityRecalculateButtonState();
	if (!speciesQualityCalculationDialog.open) speciesQualityCalculationDialog.showModal();
	setSpeciesQualityParameterControlsDisabled(true);
	speciesQualityProgress.max = benchmarkingLayers.length;
	updateSpeciesQualityProgress('Loading taxon status and site links...', 0);

	try {
		await new Promise(resolve => window.requestAnimationFrame(resolve));
		const [{ headers: statusHeaders, rows: statusRows }, { headers: siteTaxaHeaders, rows: siteTaxaRows }] =
			await Promise.all([
				loadSpeciesQualityCsv('lern-taxa-status.csv', 'tvk'),
				loadSpeciesQualityCsv('site-taxa.csv', 'site'),
			]);
		requireCsvColumns(statusHeaders, ['tvk', 'gbstatus', 'tpercent'], 'lern-taxa-status.csv');
		requireCsvColumns(siteTaxaHeaders, ['site', 'tvk'], 'site-taxa.csv');

		const statusByTvk = new Map();
		for (const row of statusRows) {
			const tvk = row.tvk.trim();
			if (!tvk) throw new Error('lern-taxa-status.csv contains an empty TVK.');
			if (statusByTvk.has(tvk)) throw new Error(`lern-taxa-status.csv contains duplicate TVK "${tvk}".`);
			const tpercentValue = row.tpercent.trim();
			const tpercent = tpercentValue === '' ? null : Number(tpercentValue);
			if (tpercent !== null && !Number.isFinite(tpercent)) {
				throw new Error(`The tpercent value for "${tvk}" is not a number.`);
			}
			statusByTvk.set(tvk, { gbstatus: row.gbstatus.trim().toLowerCase(), tpercent });
		}

		const lancashireStatusByTvk = new Map();
		const classificationCounts = { lr: 0, ls: 0, total: statusRows.length };
		for (const [tvk, status] of statusByTvk) {
			const lancstatus = speciesQualityUseUploadedStatusInput.checked
				? uploadedLancashireStatuses.get(tvk) ?? ''
				: classifyLancashireStatus(status.gbstatus, status.tpercent, parameters);
			lancashireStatusByTvk.set(tvk, lancstatus);
			if (status.gbstatus === 'nr' || status.gbstatus === 'ns') continue;
			if (lancstatus === 'lr') classificationCounts.lr += 1;
			if (lancstatus === 'ls') classificationCounts.ls += 1;
		}

		recordStatusByTvk = statusByTvk;
		updateRecordStatusFilters(parameters);

		const taxaBySite = new Map();
		for (const row of siteTaxaRows) {
			const siteId = row.site.trim();
			const tvk = row.tvk.trim();
			if (!siteId || !tvk) throw new Error('site-taxa.csv contains an empty site ID or TVK.');
			const siteTaxa = taxaBySite.get(siteId) ?? [];
			siteTaxa.push(tvk);
			taxaBySite.set(siteId, siteTaxa);
		}

		const scoresByDataset = new Map();
		let taxaWithoutStatusCount = 0;
		for (let datasetIndex = 0; datasetIndex < benchmarkingLayers.length; datasetIndex += 1) {
			const layer = benchmarkingLayers[datasetIndex];
			const fileName = layer.statisticsCsv;
			const { headers, rows } = await loadBenchmarkCsv(layer);
			requireCsvColumns(headers, ['siteId'], fileName);
			const scores = [];
			const seenSiteIds = new Set();
			for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
				const siteId = rows[rowIndex].siteId.trim();
				if (!siteId) throw new Error(`${fileName} contains an empty siteId.`);
				if (seenSiteIds.has(siteId)) throw new Error(`${fileName} contains duplicate siteId "${siteId}".`);
				seenSiteIds.add(siteId);

				let nr = 0;
				let ns = 0;
				let lr = 0;
				let ls = 0;
				for (const tvk of taxaBySite.get(siteId) ?? []) {
					const status = statusByTvk.get(tvk);
					if (!status) {
						taxaWithoutStatusCount += 1;
						continue;
					}
					const lancstatus = lancashireStatusByTvk.get(tvk) ?? '';
					if (status.gbstatus === 'nr') {
						nr += 1;
					} else if (status.gbstatus === 'ns') {
						ns += 1;
					} else if (lancstatus === 'lr') {
						lr += 1;
					} else if (lancstatus === 'ls') {
						ls += 1;
					}
				}
				const score = nr * parameters.nationallyRareScore
					+ ns * parameters.nationallyScarceScore
					+ lr * parameters.lancsRareScore
					+ ls * parameters.lancsScarceScore;
				if (!Number.isFinite(score)) throw new Error(`The score for siteId "${siteId}" is not finite.`);
				scores.push({ siteId, nr, ns, lr, ls, score });

				if ((rowIndex + 1) % 100 === 0 || rowIndex === rows.length - 1) {
					const progress = datasetIndex + (rowIndex + 1) / rows.length;
					updateSpeciesQualityProgress(
						`Calculating ${layer.name} scores (${(rowIndex + 1).toLocaleString()} of ${rows.length.toLocaleString()} sites; dataset ${datasetIndex + 1} of ${benchmarkingLayers.length})...`,
						progress,
					);
					await new Promise(resolve => window.requestAnimationFrame(resolve));
				}
			}
			scoresByDataset.set(fileName, scores);
			if (rows.length === 0) {
				updateSpeciesQualityProgress(
					`Calculated ${layer.name} scores (dataset ${datasetIndex + 1} of ${benchmarkingLayers.length}).`,
					datasetIndex + 1,
				);
			}
		}

		await applySpeciesQualityScoresToViews(scoresByDataset);
		updateSpeciesQualityClassificationCounts(classificationCounts);
		if (!speciesQualityUseUploadedStatusInput.checked) {
			thresholdSpeciesQualityScoresByDataset = scoresByDataset;
			thresholdSpeciesQualityParameterSnapshot = getSpeciesQualityThresholdParameterSnapshot();
			thresholdSpeciesQualityClassificationCounts = classificationCounts;
		}
		lastCalculatedSpeciesQualityParameterSnapshot = getSpeciesQualityParameterSnapshot();
		updateSpeciesQualityProgress(
			taxaWithoutStatusCount === 0
				? 'Species quality scores calculated for all SAT-site datasets.'
				: `Species quality scores calculated for all SAT-site datasets. ${taxaWithoutStatusCount.toLocaleString()} site/taxon links had no matching status record and were not scored.`,
			benchmarkingLayers.length,
		);
	} catch (error) {
		console.error('Unable to recalculate species quality scores:', error);
		const message = `Unable to calculate species quality scores: ${error.message}`;
		updateSpeciesQualityProgress(message, speciesQualityProgress.value, 'error');
		speciesQualityError.textContent = message;
		speciesQualityError.hidden = false;
		tableStatus.textContent = message;
	} finally {
		if (speciesQualityCalculationDialog.open) speciesQualityCalculationDialog.close();
		speciesQualityCalculationInProgress = false;
		setSpeciesQualityParameterControlsDisabled(false);
		updateSpeciesQualityRecalculateButtonState();
	}
}

async function restoreThresholdSpeciesQuality() {
	if (
		!thresholdSpeciesQualityScoresByDataset
		|| thresholdSpeciesQualityParameterSnapshot !== getSpeciesQualityThresholdParameterSnapshot()
	) {
		void recalculateSpeciesQuality();
		return;
	}

	const wasOverrideControlDisabled = speciesQualityUseUploadedStatusInput.disabled;
	speciesQualityCalculationInProgress = true;
	setSpeciesQualityParameterControlsDisabled(true);
	speciesQualityUseUploadedStatusInput.disabled = true;
	updateSpeciesQualityRecalculateButtonState();
	try {
		await applySpeciesQualityScoresToViews(thresholdSpeciesQualityScoresByDataset);
		updateSpeciesQualityClassificationCounts(thresholdSpeciesQualityClassificationCounts);
		updateRecordStatusFilters(readLancsThresholds());
		lastCalculatedSpeciesQualityParameterSnapshot = getSpeciesQualityParameterSnapshot();
		speciesQualityError.hidden = true;
		speciesQualityError.textContent = '';
		updateSpeciesQualityProgress(
			'Restored the previously calculated threshold-based Site Quality scores.',
			benchmarkingLayers.length,
		);
	} catch (error) {
		console.error('Unable to restore threshold-based species quality scores:', error);
		const message = `Unable to restore threshold-based species quality scores: ${error.message}`;
		speciesQualityError.textContent = message;
		speciesQualityError.hidden = false;
		tableStatus.textContent = message;
		updateSpeciesQualityProgress(message, speciesQualityProgress.value, 'error');
	} finally {
		speciesQualityCalculationInProgress = false;
		setSpeciesQualityParameterControlsDisabled(false);
		speciesQualityUseUploadedStatusInput.disabled = wasOverrideControlDisabled;
		updateSpeciesQualityRecalculateButtonState();
	}
}

function loadHighlightingHelp() {
	if (!highlightingHelpPromise) {
		const helpUrl = new URL('./data/benchmarking/highlighting-help.json', import.meta.url);
		highlightingHelpPromise = fetch(helpUrl)
			.then(response => {
				if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
				return response.json();
			})
			.catch(error => {
				highlightingHelpPromise = undefined;
				throw error;
			});
	}
	return highlightingHelpPromise;
}

async function showHighlightingHelp(key) {
	try {
		const help = await loadHighlightingHelp();
		const content = help[key];
		if (!content || typeof content.title !== 'string' || typeof content.text !== 'string') {
			throw new Error(`No highlighting help is defined for "${key}".`);
		}
		highlightingHelpTitle.textContent = content.title;
		highlightingHelpText.textContent = content.text;
		highlightingHelpDialog.showModal();
	} catch (error) {
		console.error('Unable to load highlighting help:', error);
		tableStatus.textContent = `Unable to load highlighting help: ${error.message}`;
	}
}

function parseSatThresholds(csvText) {
	const { headers, rows } = parseCsv(csvText, 'sat');
	const satField = headers.find(header => header.trim() === 'sat');
	const panNField = headers.find(header => header.trim() === 'panN');
	const lernNField = headers.find(header => header.trim() === 'lernN');
	const thresholdField = headers.find(header => header.trim() === 'natThreshold');
	if (!satField || !panNField || !lernNField || !thresholdField) {
		throw new Error('The SAT threshold file is missing required columns.');
	}

	const thresholds = new Map();
	const seenSats = new Set();
	for (const record of rows) {
		const sat = record[satField]?.trim();
		const panNValue = record[panNField]?.trim();
		const lernNValue = record[lernNField]?.trim();
		const thresholdValue = record[thresholdField]?.trim();
		if (!sat) throw new Error('The SAT threshold file contains an empty SAT name.');
		if (!panNValue || !lernNValue) throw new Error(`The panN or lernN value for "${sat}" is missing.`);
		if (thresholdValue === undefined) throw new Error(`The SAT threshold for "${sat}" is missing.`);
		if (seenSats.has(sat)) throw new Error(`The SAT threshold file contains duplicate entries for "${sat}".`);
		seenSats.add(sat);

		const panN = Number(panNValue);
		const lernN = Number(lernNValue);
		if (!Number.isFinite(panN) || !Number.isFinite(lernN)) {
			throw new Error(`The panN or lernN value for "${sat}" is not a number.`);
		}
		let natThreshold = null;
		if (thresholdValue !== '') {
			natThreshold = Number(thresholdValue);
			if (!Number.isFinite(natThreshold)) {
				throw new Error(`The SAT threshold for "${sat}" is not a number.`);
			}
		}
		thresholds.set(sat, { panN, lernN, natThreshold });
	}
	if (![...thresholds.values()].some(threshold => threshold.natThreshold !== null)) {
		throw new Error('The SAT threshold file contains no usable thresholds.');
	}
	return thresholds;
}

function loadSatThresholds() {
	if (!satThresholdsPromise) {
		satThresholdsPromise = (async () => {
			const thresholdsUrl = new URL('./data/benchmarking/sat-thresholds.csv', import.meta.url);
			const response = await fetch(thresholdsUrl);
			if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
			satThresholds = parseSatThresholds(await response.text());
			return satThresholds;
		})().catch(error => {
			satThresholdsPromise = undefined;
			throw error;
		});
	}
	return satThresholdsPromise;
}

function updateNationalThresholdPercentFromRatio(thresholdData) {
	if (!useLernRatioInput.checked || !thresholdData || thresholdData.panN <= 0) return false;
	const percentage = Math.round(thresholdData.lernN / thresholdData.panN * 100);
	const value = String(percentage);
	if (highlightNationalThresholdPercentInput.value === value) return false;
	highlightNationalThresholdPercentInput.value = value;
	saveDataTableOptions();
	return true;
}

function updateThresholdPercentControlState() {
	const isTotalsReport = getSelectedBenchmarkDataset().value.endsWith('.txt');
	const selectedMode = document.querySelector('input[name="highlight-mode"]:checked')?.value;
	const isNationalThresholdSelected = selectedMode === 'national-threshold';
	highlightTopPercentInput.disabled = isTotalsReport || selectedMode !== 'top-percent';
	highlightTopSiteQualityPercentInput.disabled = isTotalsReport || selectedMode !== 'top-site-quality';
	useLernRatioInput.disabled = isTotalsReport || !isNationalThresholdSelected;
	highlightNationalThresholdPercentInput.disabled = isTotalsReport
		|| !isNationalThresholdSelected
		|| useLernRatioInput.checked;
}

function formatThresholdValue(value) {
	return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function getTopPercentSortValue(row) {
	const value = row.getData()[activeSortField];
	return value === null || value === undefined
		|| (typeof value === 'string' && value.trim() === '')
		? 0
		: value;
}

function updateTopPercentLabel(input, label) {
	label.textContent = input.value;
}

function clearThresholdModeReadouts() {
	pantheonThresholdValue.textContent = '—';
	calculatedThresholdValue.textContent = '—';
	calculatedThresholdLabelValue.textContent = '—';
	numberOfSitesHighlightedValue.textContent = '—';
}

function clearTopPercentReadouts() {
	topPantheonThresholdValue.textContent = '—';
	clearTopPercentBoundaryReadouts(topSatPercentReadouts, 'SAT taxa');
	clearTopPercentBoundaryReadouts(topSiteQualityPercentReadouts, 'site quality score');
}

function clearTopPercentBoundaryReadouts(readouts, metricLabel) {
	readouts.metricLabel.textContent = metricLabel;
	readouts.boundaryMetricLabel.textContent = metricLabel;
	readouts.cutoffValue.textContent = '—';
	readouts.boundaryOperator.textContent = '>=';
	readouts.boundaryValue.textContent = '—';
	readouts.highlightedCount.textContent = '—';
}

function updateTopPercentBoundaryReadouts(input, metricLabel, readouts) {
	readouts.metricLabel.textContent = metricLabel;
	readouts.boundaryMetricLabel.textContent = metricLabel;
	if (!input.checkValidity() || !benchmarkTable) {
		readouts.cutoffValue.textContent = '—';
		readouts.boundaryOperator.textContent = '>=';
		readouts.boundaryValue.textContent = '—';
		readouts.highlightedCount.textContent = '—';
		return;
	}

	const rows = benchmarkTable.getRows('active');
	const highlightCount = Math.ceil(rows.length * input.valueAsNumber / 100);
	const lastHighlightedRow = rows[highlightCount - 1];
	const value = lastHighlightedRow
		? getTopPercentSortValue(lastHighlightedRow)
		: undefined;
	readouts.cutoffValue.textContent = typeof value === 'number'
		? formatThresholdValue(value)
		: '—';
	if (typeof value !== 'number') {
		readouts.boundaryOperator.textContent = '>=';
		readouts.boundaryValue.textContent = '—';
		readouts.highlightedCount.textContent = '—';
		return;
	}

	const hasZeroCutoff = value === 0;
	readouts.boundaryOperator.textContent = hasZeroCutoff ? '>' : '>=';
	readouts.boundaryValue.textContent = formatThresholdValue(value);
	const sitesAtOrAbove = rows.reduce((count, row) => {
		const rowValue = getTopPercentSortValue(row);
		return typeof rowValue === 'number'
			&& (hasZeroCutoff ? rowValue > 0 : rowValue >= value)
			? count + 1
			: count;
	}, 0);
	readouts.highlightedCount.textContent = sitesAtOrAbove.toLocaleString();
}

function clearRatioReadouts() {
	ratioPantheonSatTaxaValue.textContent = '—';
	ratioLernSatTaxaValue.textContent = '—';
	ratioLernToPantheonValue.textContent = '—';
}

function clearHighlightReadouts() {
	clearThresholdModeReadouts();
	clearTopPercentReadouts();
	clearRatioReadouts();
}

async function updateThresholdReadouts() {
	const selectedMode = document.querySelector('input[name="highlight-mode"]:checked')?.value;
	if (!['top-percent', 'top-site-quality', 'national-threshold'].includes(selectedMode)
		|| !activeSortField
		|| !isHighlightableSortColumn(selectedMode, activeSortField)) {
		clearHighlightReadouts();
		return;
	}
	if (selectedMode === 'top-percent' || selectedMode === 'top-site-quality') {
		clearThresholdModeReadouts();
		clearRatioReadouts();
	}

	if (selectedMode === 'top-site-quality') {
		clearTopPercentReadouts();
		updateTopPercentBoundaryReadouts(
			highlightTopSiteQualityPercentInput,
			speciesQualityHighlightMetricLabels.get(activeSortField),
			topSiteQualityPercentReadouts,
		);
		return;
	}
	clearTopPercentReadouts();

	try {
		const thresholds = satThresholds ?? await loadSatThresholds();
		if (document.querySelector('input[name="highlight-mode"]:checked')?.value !== selectedMode) {
			void updateThresholdReadouts();
			return;
		}
		const thresholdData = thresholds.get(activeSortField);
		const ratioChanged = selectedMode === 'national-threshold'
			&& updateNationalThresholdPercentFromRatio(thresholdData);
		if (ratioChanged && selectedMode === 'national-threshold') updateTopSortedColumnHighlights();
		if (selectedMode === 'top-percent') {
			topPantheonThresholdValue.textContent = thresholdData && thresholdData.natThreshold !== null
				? formatThresholdValue(thresholdData.natThreshold)
				: '—';
			if (!thresholdData) {
				return;
			}
			updateTopPercentBoundaryReadouts(
				highlightTopPercentInput,
				'SAT taxa',
				topSatPercentReadouts,
			);
			return;
		}

		ratioPantheonSatTaxaValue.textContent = thresholdData
			? thresholdData.panN.toLocaleString()
			: '—';
		ratioLernSatTaxaValue.textContent = thresholdData
			? thresholdData.lernN.toLocaleString()
			: '—';
		ratioLernToPantheonValue.textContent = thresholdData && thresholdData.panN > 0
			? `${Math.round(thresholdData.lernN / thresholdData.panN * 100)}%`
			: '—';
		const hasNationalThreshold = thresholdData && thresholdData.natThreshold !== null;
		pantheonThresholdValue.textContent = hasNationalThreshold
			? formatThresholdValue(thresholdData.natThreshold)
			: '—';
		if (!hasNationalThreshold) {
			calculatedThresholdValue.textContent = '—';
			calculatedThresholdLabelValue.textContent = '—';
			numberOfSitesHighlightedValue.textContent = '0';
			return;
		}
		if (!highlightNationalThresholdPercentInput.checkValidity()) {
			calculatedThresholdValue.textContent = '—';
			calculatedThresholdLabelValue.textContent = '—';
			numberOfSitesHighlightedValue.textContent = '—';
			return;
		}

		const calculatedThreshold = Math.ceil(
			thresholdData.natThreshold * highlightNationalThresholdPercentInput.valueAsNumber / 100,
		);
		const formattedThreshold = formatThresholdValue(calculatedThreshold);
		calculatedThresholdValue.textContent = formattedThreshold;
		calculatedThresholdLabelValue.textContent = formattedThreshold;
		let highlightedSites = 0;
		for (const row of benchmarkTable.getRows('active')) {
			const value = row.getData()[activeSortField];
			if (typeof value === 'number' && value >= calculatedThreshold) highlightedSites += 1;
		}
		numberOfSitesHighlightedValue.textContent = highlightedSites.toLocaleString();
	} catch (error) {
		console.error('Unable to load SAT threshold data:', error);
		if (document.querySelector('input[name="highlight-mode"]:checked')?.value !== selectedMode) {
			void updateThresholdReadouts();
			return;
		}
		if (selectedMode === 'top-percent') {
			clearTopPercentReadouts();
		} else {
			clearThresholdModeReadouts();
			clearRatioReadouts();
		}
		if (loadedTableStatus) tableStatus.textContent = `Unable to load SAT threshold data: ${error.message}`;
	}
}

function updateTopSortedColumnHighlights() {
	void updateThresholdReadouts();
	if (!benchmarkTable) return;

	benchmarkTableElement.querySelectorAll('.top-sort-highlight').forEach(cell => {
		cell.classList.remove('top-sort-highlight');
	});
	const selectedMode = document.querySelector('input[name="highlight-mode"]:checked')?.value;
	if (!isHighlightableSortColumn(selectedMode, activeSortField)) return;

	const rows = benchmarkTable.getRows('active');
	if (selectedMode === 'top-percent' || selectedMode === 'top-site-quality') {
		const topPercentInput = selectedMode === 'top-site-quality'
			? highlightTopSiteQualityPercentInput
			: highlightTopPercentInput;
		if (!topPercentInput.checkValidity()) {
			return;
		}
		const highlightCount = Math.ceil(rows.length * topPercentInput.valueAsNumber / 100);
		const boundaryRow = rows[highlightCount - 1];
		if (!boundaryRow) return;
		const boundaryValue = getTopPercentSortValue(boundaryRow);
		if (typeof boundaryValue !== 'number') return;
		const hasZeroCutoff = boundaryValue === 0;
		for (const row of rows) {
			const value = getTopPercentSortValue(row);
			if (typeof value !== 'number'
				|| (hasZeroCutoff ? value <= 0 : value < boundaryValue)) continue;
			const sortedCell = row.getCell(activeSortField);
			const siteNameCell = row.getCell('site');
			if (sortedCell) sortedCell.getElement().classList.add('top-sort-highlight');
			if (siteNameCell) siteNameCell.getElement().classList.add('top-sort-highlight');
		}
		return;
	}

	if (selectedMode !== 'national-threshold'
		|| !highlightNationalThresholdPercentInput.checkValidity()
		|| !satThresholds) return;
	const nationalThreshold = satThresholds.get(activeSortField)?.natThreshold;
	if (nationalThreshold === undefined || nationalThreshold === null) return;
	const minimumValue = nationalThreshold * highlightNationalThresholdPercentInput.valueAsNumber / 100;
	for (const row of rows) {
		const value = row.getData()[activeSortField];
		if (typeof value !== 'number' || value < minimumValue) continue;
		const sortedCell = row.getCell(activeSortField);
		const siteNameCell = row.getCell('site');
		if (sortedCell) sortedCell.getElement().classList.add('top-sort-highlight');
		if (siteNameCell) siteNameCell.getElement().classList.add('top-sort-highlight');
	}
}

async function loadBenchmarkDataset() {
	const selectedDataset = getSelectedBenchmarkDataset();
	const fileName = selectedDataset.value;
	const label = selectedDataset.parentElement.textContent.trim();
	const request = ++benchmarkTableRequest;
	activeSortField = '';
	void updateThresholdReadouts();
	loadedTableStatus = '';
	const isTotalsReport = fileName.endsWith('.txt');
	for (const input of highlightModeInputs) input.disabled = isTotalsReport;
	updateThresholdPercentControlState();
	loadingBenchmarkDataset = fileName;
	loadedBenchmarkDataset = '';
	if (benchmarkTable) {
		benchmarkTable.destroy();
		benchmarkTable = undefined;
	}
	benchmarkTableElement.replaceChildren();
	benchmarkTableElement.hidden = true;
	satTotalsReport.textContent = '';
	satTotalsReport.hidden = true;
	tableStatus.textContent = `Loading ${label}...`;

	try {
		const csvUrl = new URL(`./data/benchmarking/${fileName}`, import.meta.url);
		const response = await fetch(csvUrl);
		if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);

		const responseText = await response.text();
		if (request !== benchmarkTableRequest) return;
		if (fileName.endsWith('.txt')) {
			satTotalsReport.textContent = responseText;
			satTotalsReport.hidden = false;
			loadedBenchmarkDataset = fileName;
			loadedTableStatus = 'SAT totals report loaded.';
			tableStatus.textContent = loadedTableStatus;
			return;
		}

		const { headers, data } = parseBenchmarkTableCsv(responseText);

		const datasetScores = speciesQualityScoresByDataset.get(fileName);
		if (datasetScores) {
			const scoreBySiteId = new Map(datasetScores.map(site => [site.siteId, site]));
			for (const row of data) {
				const siteScore = scoreBySiteId.get(String(row.siteId));
				if (!siteScore) {
					throw new Error(`No calculated species quality metrics were found for siteId "${row.siteId}".`);
				}
				row.score = siteScore.score;
				row.nr = siteScore.nr;
				row.ns = siteScore.ns;
				row.lr = siteScore.lr;
				row.ls = siteScore.ls;
			}
		}

		const displayHeaders = headers.filter(
			field => field !== 'siteId' && !speciesQualityMetricColumns.includes(field),
		);
		displayHeaders.splice(displayHeaders.indexOf('site') + 1, 0, ...speciesQualityMetricColumns);
		const columnDefinitions = displayHeaders.map(field => ({
			title: getBenchmarkColumnLabel(field),
			field,
			width: field === 'site' ? 210 : 120,
			minWidth: field === 'site' ? 210 : 120,
			...(field === 'site'
				? {
					frozen: true,
					headerFilter: 'input',
					headerFilterPlaceholder: 'Filter sites',
				}
				: {
					sorter: 'number',
					headerSortStartingDir: 'desc',
				}),
			...(speciesQualityMetricColumns.includes(field)
				? {
					formatter: cell => {
						const value = cell.getValue();
						return value === 0 ? '' : value;
					},
				}
				: {}),
		}));
		const siteColumn = columnDefinitions.find(column => column.field === 'site');
		if (!siteColumn) throw new Error('The CSV does not contain a site column.');
		const columns = [
			siteColumn,
			{
				title: 'Site Quality',
				columns: columnDefinitions.filter(column => speciesQualityMetricColumns.includes(column.field)),
			},
			{
				title: 'Species Assemblage Types',
				columns: columnDefinitions.filter(
					column => column.field !== 'site'
						&& !speciesQualityMetricColumns.includes(column.field)
						&& !siteSummaryColumns.includes(column.field),
				),
			},
			{
				title: 'Site SAT and record summaries',
				columns: columnDefinitions.filter(column => siteSummaryColumns.includes(column.field)),
			},
		];

		benchmarkTableElement.hidden = false;
		benchmarkTable = new Tabulator(benchmarkTableElement, {
			data,
			columns,
			height: '100%',
			layout: 'fitData',
			initialSort: [{ column: 'site', dir: 'asc' }],
			pagination: true,
			paginationSize: 50,
			paginationSizeSelector: [25, 50, 100],
			paginationCounter: 'rows',
			placeholder: 'No rows in this dataset.',
		});
		benchmarkTable.on('dataSorted', sorters => {
			activeSortField = sorters[0]?.field ?? '';
			updateTopSortedColumnHighlights();
		});
		benchmarkTable.on('dataFiltered', updateTopSortedColumnHighlights);
		benchmarkTable.on('renderComplete', updateTopSortedColumnHighlights);
		loadedBenchmarkDataset = fileName;
		loadedTableStatus = `${data.length.toLocaleString()} rows · ${displayHeaders.length.toLocaleString()} columns`;
		tableStatus.textContent = loadedTableStatus;
	} catch (error) {
		if (request !== benchmarkTableRequest) return;
		console.error(`Unable to load benchmarking dataset "${fileName}":`, error);
		tableStatus.textContent = `Unable to load ${label}: ${error.message}`;
	} finally {
		if (request === benchmarkTableRequest) loadingBenchmarkDataset = '';
	}
}

async function handleHighlightModeChange() {
	const selectedMode = document.querySelector('input[name="highlight-mode"]:checked')?.value;
	updateThresholdPercentControlState();
	if (selectedMode === 'national-threshold') {
		try {
			await loadSatThresholds();
		} catch (error) {
			console.error('Unable to load SAT threshold data:', error);
			if (document.querySelector('input[name="highlight-mode"]:checked')?.value === 'national-threshold') {
				tableStatus.textContent = `Unable to load SAT threshold data: ${error.message}`;
			}
			return;
		}
	} else if (loadedTableStatus) {
		tableStatus.textContent = loadedTableStatus;
	}
	updateTopSortedColumnHighlights();
}

function setupHighlightPercentInput(input) {
	input.addEventListener('input', () => {
		input.setCustomValidity('');
		saveDataTableOptions();
		if (input === highlightTopPercentInput) updateTopPercentLabel(input, topSitesPercentLabel);
		if (input === highlightTopSiteQualityPercentInput) {
			updateTopPercentLabel(input, topSiteQualityPercentLabel);
		}
		if (input === highlightNationalThresholdPercentInput) void updateThresholdReadouts();
		updateTopSortedColumnHighlights();
	});
	input.addEventListener('change', () => {
		saveDataTableOptions();
		const percentage = input.valueAsNumber;
		if (!input.checkValidity() || !Number.isInteger(percentage)) {
			input.setCustomValidity(`Enter a whole number from ${input.min} to ${input.max}.`);
			input.reportValidity();
			return;
		}
		input.setCustomValidity('');
		updateTopSortedColumnHighlights();
	});
}

function setActiveView(view) {
	const isTableView = view === 'table';
	workspace.dataset.view = view;
	tableView.hidden = !isTableView;
	mapViewButton.setAttribute('aria-pressed', String(!isTableView));
	tableViewButton.setAttribute('aria-pressed', String(isTableView));

	if (isTableView) {
		const selectedDataset = getSelectedBenchmarkDataset().value;
		if (loadedBenchmarkDataset !== selectedDataset && loadingBenchmarkDataset !== selectedDataset) {
			void loadBenchmarkDataset();
		}
	} else {
		window.requestAnimationFrame(() => map.invalidateSize());
	}
}

mapViewButton.addEventListener('click', () => setActiveView('map'));
tableViewButton.addEventListener('click', () => setActiveView('table'));
for (const datasetInput of benchmarkDatasetInputs) {
	datasetInput.addEventListener('change', () => {
		saveDataTableOptions();
		void loadBenchmarkDataset();
	});
}
for (const modeInput of highlightModeInputs) {
	modeInput.addEventListener('change', () => {
		saveDataTableOptions();
		void handleHighlightModeChange();
	});
}
useLernRatioInput.addEventListener('change', () => {
	saveDataTableOptions();
	updateThresholdPercentControlState();
	updateTopSortedColumnHighlights();
});
for (const helpButton of document.querySelectorAll('[data-highlighting-help]')) {
	helpButton.addEventListener('click', () => void showHighlightingHelp(helpButton.dataset.highlightingHelp));
}
setupHighlightPercentInput(highlightTopPercentInput);
setupHighlightPercentInput(highlightTopSiteQualityPercentInput);
setupHighlightPercentInput(highlightNationalThresholdPercentInput);
for (const input of speciesQualityInputs) {
	input.addEventListener('input', () => {
		saveDataTableOptions();
		updateSpeciesQualityRecalculateButtonState();
	});
	input.addEventListener('change', () => {
		saveDataTableOptions();
		updateSpeciesQualityRecalculateButtonState();
	});
}
speciesQualityCalculationDialog.addEventListener('cancel', event => event.preventDefault());
speciesQualityRecalculateButton.addEventListener('click', () => void recalculateSpeciesQuality());
speciesQualityDownloadButton.addEventListener('click', () => void downloadLancsClassification());
speciesQualityUploadButton.addEventListener('click', () => speciesQualityUploadInput.click());
speciesQualityUploadInput.addEventListener('change', () => {
	const file = speciesQualityUploadInput.files?.[0];
	if (file) void importLancsClassification(file);
});
speciesQualityUseUploadedStatusInput.addEventListener('change', () => {
	if (speciesQualityUseUploadedStatusInput.checked) {
		setSpeciesQualityUploadedOverride(true);
	} else {
		setSpeciesQualityUploadedOverride(false);
	}
	updateSpeciesQualityUploadStatus(
		speciesQualityUseUploadedStatusInput.checked
			? 'Using uploaded classifications; threshold values are ignored for LR/LS.'
			: 'Using calculated thresholds. The uploaded file is retained for later use.',
		'success',
	);
	if (speciesQualityUseUploadedStatusInput.checked) {
		void recalculateSpeciesQuality();
	} else {
		void restoreThresholdSpeciesQuality();
	}
});
restoreDataTableOptions();
updateTopPercentLabel(highlightTopPercentInput, topSitesPercentLabel);
updateTopPercentLabel(highlightTopSiteQualityPercentInput, topSiteQualityPercentLabel);
setActiveView('table');
void handleHighlightModeChange();
void recalculateSpeciesQuality();
