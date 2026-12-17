# Mechanical STL/DXF Generator

Svelte/Vite app for building mechanical part STL/DXF files and checking pulley, gear, and tractor drive ratios.

## Local Development

```sh
npm install
npm run dev
```

The main app runs at `/`, with calculators at `/#rpm-calculator` and `/#tractor`.

## Adding a historical manual

Each folder under `public/library/` creates one listing and one permanent reference page. Use `public/library/webster-magneto/manual.json` as the example.

1. Make a folder with a short lowercase name such as `example-igniter`. Keep the name stable after publication. Readers will link to `/manuals/example-igniter`.
2. Put only public release files there. Include the credited PDF, a preview image and `manual.json`. Everything in this folder is served publicly. Keep working files elsewhere.
3. Enter the maker, category, model numbers, description, image description and sources. List the main PDF first in `files`. Page numbers in `sections` refer to the file's page count, starting at 1. Keep section IDs stable for citations. Remove `figure`, `viewer` and `viewerLabel` if unused. For the Webster release, copy the filenames already listed from `Webster sample/Crankin Cramers/` when replacing the PDFs and artwork.
4. Run `node --test test/manuals.test.js`, then `npm run build`. Review the result at `/manuals` before publishing. The build creates the catalog, individual HTML pages, structured data, search entries and sitemap. A category selector appears once there are two categories.

## Production

```sh
npm run build
npm run start
```

`server.js` serves the built `dist` folder and listens on `process.env.PORT`, which is required for Railway.

## Railway

Railway uses `railway.json`:

- Builder: `RAILPACK`
- Build command: `npm run build`
- Start command: `npm run start`
- Healthcheck path: `/`

Deploy from the repository root.

## Visit and download totals

The two small numbers in the footer belong to the selected generator or calculator, with visits first and downloads second. Flat belt pulleys, V-belt pulleys, sprockets, battery boxes, and the other projects each have separate totals. A visit is counted once per project per browser page load; returning to a project in the same loaded page does not count again. Battery enclosure STL files and label PDFs count toward the battery project's downloads. Counts do not store IP addresses or visitor identifiers.

`GET /api/counts/:pageKey` reads that project's totals. Empty `POST` requests to `/api/counts/:pageKey/visit` and `/api/counts/:pageKey/download`, with `X-Counter-Event: 1`, record events. Only page keys from `src/lib/counter-pages.js` are accepted. Page healthchecks and file generation alone do not increment these endpoints. The browser records downloads when it starts a file download, so a cancelled browser save can still count.

Each project's counters start at zero when tracking begins. Past activity cannot be reconstructed or divided among projects without historical records. An older counter file containing only site totals is preserved as aggregate history; those numbers are never assigned to a project. `GET /api/counts` still reads the aggregate, which includes that history and new events from every project.

For a local preview with working totals, run `npm run build` followed by `npm start`. Totals also work with `npm run dev` and `npm run preview`. Each uses `data/counts.json`, which is ignored by Git. Run one local server at a time, or set a different `COUNTER_FILE` for each server.

Before deploying counters on Railway, attach a persistent volume to this service, for example at `/app/data`. Railway supplies `RAILWAY_VOLUME_MOUNT_PATH`, and the server automatically uses `counts.json` inside that volume. Without a volume, Railway's local filesystem will not preserve totals across replacement deployments. See the [Railway volume documentation](https://docs.railway.com/volumes).

This file-backed store supports one server process. Keep the service at one replica; use a shared database before scaling to multiple instances. Invalid or unwritable counter files make only the counter API unavailable, leaving the generator usable. Back up the counter file with the volume if the totals need to be retained.

Run the counter checks with `node --test test/*.test.js`.
