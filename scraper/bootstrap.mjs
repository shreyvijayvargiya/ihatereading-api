// Ensures the generated data layer exists so any script can be run first. Idempotent; only builds what is missing.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const run = (f) => execFileSync(process.execPath, [f], { stdio: 'inherit' });
if (!fs.existsSync('data/india/geo/states.geojson')) run('scraper/build-geometry.mjs');
if (!fs.existsSync('data/india/states/states.json')) run('scraper/seed-states.mjs');
if (!fs.existsSync('data/india/cities') || fs.readdirSync('data/india/cities').length === 0) run('scraper/ingest-geo.mjs');
