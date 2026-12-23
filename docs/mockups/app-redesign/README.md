# App and dashboard redesign mockups

Clickable mockups from December 2026. We chose not to redesign everything: only the 3D site view and the
worker characters were built, in the web dashboard (`apps/web/src/pages/today`). The rest is kept here for later.

## Open them

```bash
cd docs/mockups/app-redesign
npm install --ignore-scripts
npm start          # http://localhost:5196
```

They need internet for the maps. All names, numbers and sites are made up.

- **Phone app**: 18 screens for workers and owners, on the real map (the chosen direction, "Daylight").
- **Web dashboard**: 13 screens in the same style.
- **Old: Living map, Daylight, Big colour**: the first three ideas.
- `/real.html`: the worker's home in Pune, Delhi and Wai, side by side.

## Decisions so far

- Streets come from OpenFreeMap, building outlines from Overture. OpenStreetMap alone has very few buildings in India.
- Building heights are mostly guesses from each building's size.
- The drawing inside a site is decoration. The idea is to let the owner pick "What's being built?" for each site.
- On maps of the whole country, no borders are drawn.

## Next ideas

1. Save "What's being built?" for each site, so the dashboard shows the right building. Needs a small database change.
2. Try the moving 3D map on a cheap Android phone before redesigning the app.
3. Host our own copy of the map data before many customers use it.

## Demo data for the real dashboard

`demo-data.py` prints SQL with 5 sites and 30 workers for today. **It deletes all sites, workers and attendance first**,
so only use it on a database made for this. From the repo root, with the database running:

```bash
docker compose exec db psql -U onplot -d postgres -c "create database onplot_demo"
export DATABASE_URL=postgres://onplot:onplot@localhost:5433/onplot_demo
pnpm --filter @onplot/api db:migrate
ADMIN_PASSWORD='choose-a-long-password' pnpm --filter @onplot/api seed:admin --email demo@example.com --name "Demo Owner"
python3 docs/mockups/app-redesign/demo-data.py | docker compose exec -T db psql -U onplot -d onplot_demo
pnpm --filter @onplot/api dev      # and in another terminal: pnpm --filter @onplot/web dev
```
