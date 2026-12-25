# SocietySphere

Residential society management platform: **frontend-only demonstration**. There is no backend, database, real login, payment, SMS or email. All data is sample data stored in your browser.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # type check + production build
```

## Demo accounts (password `Demo@123`)

| Role | Email |
|---|---|
| Super Admin | superadmin@demo.in |
| Society Admin | admin@demo.in |
| Resident (flat A-101) | resident@demo.in |
| Security Guard | guard@demo.in |
| Maintenance Staff | staff@demo.in |
| Accountant | accounts@demo.in |

Registration invitation code: `GVR2026`. Restore the sample data from **Settings → Reset demo data**.

## Architecture

```
pages / modules / three-d      screens
        ↓
context + hooks                auth, theme, language, toasts
        ↓
services/api.ts, auth.ts       async actions and workflows
        ↓
services/store.ts              localStorage mock store ← mock-data/seed.ts
```

| Folder | Contents |
|---|---|
| `modules/shared/resources.ts` | Configuration for the table-based modules |
| `modules/*` | Modules with their own screens |
| `routes/permissions.ts` | Which role can see and change what |
| `i18n/locales` | English, Hindi, Marathi |
| `three-d` | 3D scenes built from simple shapes, loaded on demand |

## Connecting a backend later

Replace the functions in `services/` with API calls and load data from the server instead of `store.ts`. Screens read the store directly through `useDb()`, so those reads will also need a loading layer. Enforce every permission on the server.
