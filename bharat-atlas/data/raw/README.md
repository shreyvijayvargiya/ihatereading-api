# Raw inputs (never overwritten by the pipeline)

- `geo/gadm-india-states.geojson` — state boundaries (GADM-derived, from github.com/geohacker/india). Pre-2014 boundaries
  (Telangana inside Andhra Pradesh, Ladakh inside Jammu & Kashmir) — matches Census 2011. Ignored by git (23 MB); re-download with `npm run geo:build`.
- `kaggle/` — put the files of the Kaggle dataset `shreyvijayvargiya/india-citiesstatesplaces-locations-dataset` here
  (Kaggle was not reachable from the build sandbox). `npm run ingest:geo` inspects whatever is in this folder.
