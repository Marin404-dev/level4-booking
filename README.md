# Level 4 Pickleball booking app

Customers book two pickleball courts online. Staff check GCash payments and manage bookings at `/staff`.

The design is in `docs/superpowers/specs/`, and the build plan is in `docs/superpowers/plans/`.

## Start it

You need Node 24 and Docker Desktop, with Docker running.

1. `npm install`
2. `npm run db:start` starts a local database. The first time, it downloads several files.
3. `npm run db:reset` creates the tables and rules.
4. Copy `.env.example` to `.env.local` and fill in the keys that `npx supabase status` prints.
5. Put any email and password in `LOCAL_STAFF_EMAIL` and `LOCAL_STAFF_PASSWORD` in `.env.local`, then run `npm run staff:add`. That account works on this computer only. The database and browser tests remove it, so run this again after them.
6. `npm run dev`, then open http://localhost:3000/staff

## Check it

| Command | What it checks |
| --- | --- |
| `npm run lint` | Code style |
| `npm run typecheck` | Types |
| `npm run test:unit` | Dates, money and other small pieces |
| `npm run test:db` | The booking rules, in the local database |
| `npm run test:e2e` | The screens, in a browser |
| `npm run build` | The app builds |
| `npm run check:access` | The public key can read and run nothing |
| `npm run try:receipts -- --folder <path>` | How well receipts are read |

`test:db` and `test:e2e` empty the local database, so don't run them at the same time. They refuse to run against any database that isn't on this computer.

After changing the database, run `npm run db:types`.

## Run it live

`docs/running-the-app.md` covers staff accounts, backups, going live and the import from the Google Sheet.
