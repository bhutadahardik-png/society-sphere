# SocietySphere

Residential society management platform (React + a small Node server + Postgres).

## Run

```bash
npm install
npm run dev     # app and server on http://localhost:5173
npm test        # tests
npm start       # production build and server on http://localhost:4173
```

The first run creates `.env`. It holds the first Secretary login (`ADMIN_EMAIL`, `ADMIN_PASSWORD`)
and the code new members type to register (`INVITE_CODE`). Keep this file private.

## Database (Neon)

1. Create a free project at https://neon.tech.
2. Press **Connect** and copy the connection string.
3. Put it in `.env` as `DATABASE_URL=...` and restart. The tables are created automatically.

While `DATABASE_URL` is empty, a local Postgres database is kept in `.data/`.
Moving to Neon starts with an empty society; local records are not copied.

## First steps

Members register with the invitation code and the Secretary approves them.
Approving a resident marks their flat as occupied.

## Structure

| Path | Contents |
|---|---|
| `src/` | Screens. `services/api.ts` calls the server |
| `src/services/logic.ts` | Workflow rules (run on the server) |
| `server/rules.ts` | Who may see and do what |
| `server/db.ts` | Tables, loading and saving |

## Limits

- Run one server per database: data is cached in memory, so restart after editing rows in Neon.
- No payment gateway, email or SMS. Residents record payments and the Treasurer verifies them.
- `vercel.json` hosts only the screens; the server needs a Node host.
