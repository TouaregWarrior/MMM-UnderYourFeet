# MMM-UnderYourFeet

A location-aware geology module for [MagicMirror²](https://magicmirror.builders/) by TouaregWarrior.

## Example

![Representative Triassic landscape](art/triassic.webp)

Example of the bundled deep-history artwork. The module rotates between geology, deep history, boreholes and mining slides.

## Features

- BGS regional bedrock, formation, age and superficial deposits.
- Schematic layers, geological period context and age ranges in millions of years.
- Nearby borehole records on a single independently rotating slide.
- Nearby mines and collieries from Wikidata (optional OpenStreetMap historic sites, shafts and adits), independently rotated and filtered by distance.
- Multiple locations, cached readings and configurable rotation.

## Requirements

MagicMirror², Node.js 20+, internet access. No API key or additional npm dependencies.

## Installation

Extract the ZIP into `~/MagicMirror/modules` so that `MMM-UnderYourFeet.js` is inside `~/MagicMirror/modules/MMM-UnderYourFeet/`.Restart MagicMirror.

Alternatively, once the repository is published:

```bash
cd ~/MagicMirror/modules
git clone https://github.com/TouaregWarrior/MMM-UnderYourFeet.git
```

No npm installation or API key is required. Add the configuration below and restart MagicMirror.

## Updating

Replace the module files with the latest ZIP or, if installed via Git:

```bash
cd ~/MagicMirror/modules/MMM-UnderYourFeet
git pull
```

Restart MagicMirror (`pm2 restart MagicMirror` if applicable).

## Configuration

```js
{
  module: "MMM-UnderYourFeet",
  position: "top_right",
  config: {
    latitude: 53.524959,
    longitude: -1.132399,
    locationName: "Doncaster",
    showGeology: true,
    showDeepHistory: true,
    showBoreholes: true,
    showMining: true
  }
},
```

Version 1.0.0 uses four configurable slides per location by default: Geology, Deep history, Borehole and Historic mining. Geological ages include the mapped period range when known; the deep history slide shows it once as its heading (e.g. Triassic (201–252 Ma)). Remove the obsolete `showTimeline` and all fossil-related options from older configurations; they are no longer used. Fossil discovery and archaeology are intended for separate modules. When upgrading from earlier releases, replace the old module directory (rather than extracting over it) to remove unused fossil files and superseded SVG artwork; preserve your MagicMirror config. The old fossil cache is no longer read and can be removed separately if desired. The existing mining cache is unchanged.

Find coordinates by right-clicking a location in Google Maps. Use six decimal places if available; coordinates are not rounded by the module. Keep private home coordinates in your local config only. Use decimal degrees, with negative longitude west of Greenwich.

## Configuration Options

| Option | Default | Description |
|---|---|---|
| fontSize | 14px | Body font size |
| lineHeight | 1.25 | Unitless body line height multiplier |
| minContentHeight | 280px | Minimum content height; use 0px to disable |
| showSourceDetails | false | Show regional scale on geology and source name on boreholes; attribution always remains visible |
| width | 400px | Module width |
| header | Under Your Feet | Custom heading |
| latitude | 53.5228 | Latitude |
| longitude | -1.1285 | Longitude |
| locationName | Doncaster | Display label |
| locations | [] | Optional array of objects containing latitude, longitude and locationName; overrides single location |
| updateInterval | 86400000 | Refresh in ms, minimum 60000 |
| rotationInterval | 20000 | Rotation in ms, minimum 3000 |
| showGeology | true | Geology screen |
| showDeepHistory | true | History screen |
| showMining | true | Enable historic mining screen |
| miningProvider | wikidata | wikidata (bundled data with optional refresh) or overpass (OpenStreetMap) |
| miningAutoUpdate | true | Enable low-frequency Wikidata refresh; false uses saved/bundled data only |
| miningUpdateInterval | 2592000000 | Wikidata refresh interval in milliseconds (default 30 days; minimum 7 days) |
| miningSearchRadiusKm | 5 | Search radius, 0.1–20 km |
| maxMiningRecords | 5 | Maximum records per location, 1–20 |
| miningRotationInterval | 10000 | Mining record rotation in ms, minimum 1000 |
| miningSortBy | nearest | nearest, farthest, name or type |
| miningOverpassUrl | https://overpass-api.de/api/interpreter | Optional Overpass endpoint; used only when miningProvider is overpass |
| showBoreholes | true | Single rotating borehole screen per location |
| boreholeSearchRadiusKm | 5 | Search radius, 0.1–20 km |
| maxBoreholes | 5 | Maximum records per location, 1–20 |
| minBoreholeDepth | 10 | Minimum recorded depth in metres |
| boreholeSortBy | nearest | nearest, deepest, oldest or newest |
| boreholeRotationInterval | 10000 | Internal rotation in ms, minimum 1000 |
| showBoreholeLogDetails | false | Show scanned and digital log availability separately |
| showBoreholeDirection | true | Show compass direction from configured location |
| showBoreholeDepthGraphic | false | Show optional total depth graphic |
| showIllustrations | true | Schematic layers and locally bundled geological period illustrations |
| showUpdateTime | true | Last successful refresh in header |
| showPageCounter | true | Page count in header |
| displayMode | detailed | compact hides illustrations |
| useColour | true | Coloured geological layers |

## Data Sources and Attribution

Data is regional, not property-level or a measured depth profile. Missing superficial deposits do not prove their absence. Historical context is global. The twelve bundled AI-generated paleoart illustrations are artistic interpretations of typical period environments, not site-specific or scientifically validated reconstructions. No external image requests are made. BGS data cache is in memory and resets on restart. BGS and bundled datasets cover the UK. Contains British Geological Survey materials © UKRI 2026, under the Open Government Licence. [BGS acknowledgement requirements](https://www.bgs.ac.uk/bgs-intellectual-property-rights/open-government-licence/) require attribution to accompany reproduced BGS materials, so the notice remains visible. [BGS service](https://www.bgs.ac.uk/technologies/web-map-services-wms/web-map-services-geology-625k/).

Borehole screens use the [BGS SOBI API](https://ogcapi.bgs.ac.uk/collections/onshoreboreholeindex). Records are sorted by the configured sort mode after filtering; searches are capped at 20 API pages. The index includes shafts and wells. Total depth is reported without inferred rock layers; log availability is indicated but logs are not parsed. Borehole refreshes are cached independently.

### Historic mining

The default provider uses a bundled [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access) snapshot of 1,791 distinct UK mines and mining-related sites (including quarries), downloaded on 21 December 2026. The source query is in `data/uk-mines.sparql`. Structured data is licensed under [CC0](https://creativecommons.org/publicdomain/zero/1.0/); attribution is not required on the display. The snapshot is a selected set of named entities with UK country statements and coordinates, not an exhaustive list of mine entries. Some mines may still be active. Established/dissolved, opened/closed, shaft-sinking and merger years appear only when recorded; these events are distinguished rather than treated as equivalent. Generic mine labels are refined to Coal mine for explicitly named collieries or a recorded coal resource. No depth or safety information is inferred.

Version 0.4.3 adds independently researched dates and a short historical fact for seven Doncaster-area collieries, stored by stable Wikidata entity ID in `data/mining-history.json`. The facts are original summaries of historical records from the [Northern Mine Research Society](https://nmrs.org.uk/mines-map/coal-mining-in-the-british-isles/yorkshire-coalfield/doncaster/), [Durham Mining Museum](https://www.dmm.org.uk/colliery/b208.htm) and [Markham Main Colliery history](https://en.wikipedia.org/wiki/Markham_Main_Colliery). Individual source links are included in the JSON file. This supplement is local to those seven records, is shipped with the module, and requires no additional network requests; further entries can be added in future releases. Where a year or fact is absent, the slide omits it. Dates refer to documented events, not necessarily continuous operation. The displayed record counter distinguishes the rotating subset from the total known sites within the radius. Internal record identifiers remain available for merging but are no longer displayed.

The slide first searches the local snapshot and any newer saved records, without making a network request. After the snapshot or location cache reaches the configured age (30 days by default), a lightweight geographic query requests directly classified mines from [Wikidata Query Service](https://query.wikidata.org/), without traversing its subclass graph. The returned mine records are combined with the broader snapshot; quarries and other subclasses in the snapshot remain available. This is an incremental overlay, not a full authoritative reconciliation (historic records removed upstream may remain in the snapshot). A new module release can ship an updated snapshot. The local cache resides in `$XDG_CACHE_HOME/MMM-UnderYourFeet/mining-v1.json` or `~/.cache/MMM-UnderYourFeet/mining-v1.json` and survives restarts. Successful background refreshes are limited to one request across locations per day; failures trigger a minimum one-day cooldown or seven days for HTTP 403, honoring longer Retry-After headers. This cooldown survives restarts too. Set `miningAutoUpdate: false` for fully offline use. Offline search retains configured radius, sort order and limit. The date/time in the header represents the snapshot or last successful live refresh, not each local search.

Optional provider `overpass` uses community-mapped OpenStreetMap data under the [Open Database Licence](https://www.openstreetmap.org/copyright). © OpenStreetMap contributors. Its attribution remains on screen only when records are displayed, following OSM's [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines). Sites may be approximate feature centres. 

Both sources are for general interest, never for mining risk assessment, property decisions or accessing mine workings. Coverage varies. Coordinates are sent to the selected public data service. The optional Overpass provider retains the previous in-memory refresh behaviour; Wikidata uses the persistent cache described above.

The [Mining Remediation Authority Coal Mine Entry dataset](https://www.data.gov.uk/dataset/aa8b7478-6c90-4314-95ab-6b69a309955f/coal-mine-entry) is listed under the Open Government Licence, but its listed WMTS service provides map tiles, not individual records. On 21 December 2026, the former BGS ArcGIS service returned 404, the authority's MineEntries FeatureServer returned 499 (token required), and a published limited service returned 403. This release does not query those services or claim to use official MRA records. For authoritative advice see the [official mine entries guide](https://www.gov.uk/government/publications/coal-mining-data-mine-entries/mine-entries-dataset-user-guide). Wikidata replaced Overpass as the default after Overpass returned HTTP 502. On a test Raspberry Pi the live subclass query returned HTTP 403 with a Wikimedia message about WDQS instability, so v0.4.2 makes local data the primary source and delays low-frequency refreshes. The Wikidata endpoint was successfully queried for named mines near central Doncaster on 21 December 2026; public service availability can still vary. Parser, request and UI tests also use fixtures. Test on the mirror before relying on the feed. If unsupported or unwanted set `showMining: false`.

## Notifications

No public notifications. Internal socket messages: UYF_FETCH, UYF_RESULT, UYF_BOREHOLES, UYF_BOREHOLE_RESULT, UYF_MINING and UYF_MINING_RESULT.

## Development

Run `npm test` for request and parser tests. Live service and MagicMirror rendering require integration testing.

## Support

If you find this module useful, please consider buying me a coffee to support its continued development.

All my MagicMirror modules are developed and maintained in my spare time.

[![Buy Me a Coffee](https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png)](https://buymeacoffee.com/touaregwarrior)

## License

[MIT](LICENSE). BGS, Wikidata and OpenStreetMap data retain their own licences.

## Changelog

[CHANGELOG.md](CHANGELOG.md)
