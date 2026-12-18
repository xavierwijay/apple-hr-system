# PeopleFlow

PeopleFlow is a workforce dashboard and searchable directory built with React, Tailwind CSS, Vite, Express and MongoDB. It includes a responsive sidebar, light and dark themes, employee profiles, CSV transfers and a persistent activity history.

## Start locally

Use Node.js 22.13 or newer and npm. Run these commands from the repository root.

```sh
npm run setup
# Only for a new installation without backend/.env
cp -n backend/.env.example backend/.env
npm run dev
```

Setup runs the locked workspace install and adds the optional Recharts 3.5.0 and React Is 19.3.1 peers. Run setup before building to include Recharts. With only the base install (`npm ci`), Vite selects the local SVG and CSS charts. The Lucide icon subset includes its license in frontend/src/icons.js.

Open the Local address printed by Vite. Port 5173 proxies API requests to Express on 5000. The managed database downloads MongoDB 8.0.17 on first use and persists data in backend/.mongodb. Stop the development processes with Ctrl+C.

**Upgrading an existing installation** — Keep backend/.env, the database name, and the local data directory unchanged. Existing credentials and records remain usable. The original database name remains the fallback when no URI is supplied. The example configuration selects a separate peopleflow database. No migration or reseed is required. Missing employment status displays as Active and missing joining dates stay unknown.

In a second terminal, with MongoDB running, use the following commands only in the intended database.

```sh
npm run accounts
npm run seed
```

The first command creates admin@peopleflow.example and user@peopleflow.example if absent. Save the generated passwords privately when displayed. The seed adds 36 fictional employees by unique employee ID and leaves existing records unchanged. Use a separate demo database for a public portfolio.

### Access

| Action | Staff (user) | HR administrator (admin) |
|---|---|---|
| View profiles, hiring trends, department and location counts | Yes | Yes |
| Change own password, sign out | Yes | Yes |
| View salaries and monthly payroll | No | Yes |
| Create, edit or delete employees | No | Yes |
| Preview, import or export CSV and view audit history | No | Yes |

Provision a specific account or reset a password from a trusted server terminal.

```sh
npm run accounts -- admin manager@example.org "Dana Hart"
npm run accounts -- user staff@example.org "Robin Lee"
npm run accounts -- reset staff@example.org
```

Each session lasts eight hours. Password changes and resets revoke existing sessions. Five failed attempts per email and IP in one minute trigger a temporary HTTP 429. Use account settings to change a password to a different value of 12–128 characters.

## API

The base path is `/api/v1`. Use same-origin requests and the cookie returned by login. Send JSON for POST and PUT requests. All routes except login and the separate `GET /api/health` require a session. The Postman collection in postman/PeopleFlow.postman_collection.json uses the cookie jar. Keep passwords in local variables.

| Method and path | Contract |
|---|---|
| POST /auth/login | Send email and password. Returns data with id, name, email and role, plus expiresAt and an HttpOnly cookie |
| GET /auth/me | Current account and expiry |
| POST /auth/refresh | Send {} to rotate an active session |
| POST /auth/logout | Send {} to end the current session, returns 204 |
| PUT /auth/password | Send password and newPassword, returns 204 |
| GET /analytics | Total, departments, locations and hires by YYYY-MM. Admins also receive monthlyPayroll in USD, the sum of annual salaries across all records divided by 12, rounded to cents |
| GET /employees | Returns data, total, page and limit |
| GET /employees/:id | Profile by MongoDB ObjectId. Salary is omitted for staff |
| POST /employees | Admin only. Create a record, returns 201 |
| PUT /employees/:id | Admin only. Replace required fields and optionally change status and joining date |
| DELETE /employees/:id | Admin only. Delete a record, returns 204 |
| POST /employees/import | Admin only. Send csv as a string and confirm as false for a preview. Resubmit the same csv with confirm true to validate again and insert |
| GET /employees/export | Admin only. Stream the full directory as CSV |
| GET /audit | Admin only. Latest 100 events, newest first |

Example query — `GET /api/v1/employees?search=lee&department=Design&location=Remote&status=Active&sort=nama&order=asc&page=1&limit=10`.

Search is case-insensitive literal matching across the five text fields. Filters are exact. Sort by a text field, status, joining_date, created_at (default), or salary (admin only). Order accepts asc or desc (default). Pages start at 1 with 10 records by default and a maximum of 100. The dashboard displays the last twelve calendar months in UTC. Records without a joining date are excluded from hiring trends.

### Employee fields and CSV

```csv
employee_id,nama,role_title,team_division,location,salary,status,joining_date
PF-9001,"Lee, Robin",Analyst,Finance,Remote,85000,Active,2025-03-12
```

The first five fields are required text up to 255 characters. employee_id must be unique. Salary is a required nonnegative whole number in USD. Optional status accepts Active, On leave or Inactive. Optional joining_date accepts YYYY-MM-DD or an empty value. JSON uses the same field names and numeric salary.

Use UTF-8 CSV with a header and up to 500 rows. The browser accepts files up to 1.5 MB and the API accepts 2 MB of JSON for imports. Preview returns data containing row, data and issues. Fix all errors before confirming. Existing and repeated IDs are rejected. Inserts use upserts that cannot overwrite concurrent additions. Review the inserted count. Bulk operations are not transactional. Exports quote fields and prepend an apostrophe to spreadsheet formula prefixes.

Errors include message and, where applicable, errors per field or data per CSV row. Common statuses include 400 invalid query or JSON, 401 missing or expired session, 403 forbidden, 404 missing record, 413 oversized body, 415 wrong content type, 422 invalid fields, 429 throttled and 503 database unavailable.

## Verification

```sh
npm test
npm run build
```

Integration tests start isolated MongoDB processes and Express on loopback ports. Provide a compatible MongoDB binary or allow its initial download. No Atlas connection is needed for tests. The older JSON importer is available via `npm run import:employees --workspace=backend -- /absolute/path/employees.json`.

## Deployment

1. Provision MongoDB and a dedicated database user with read/write and index creation privileges for the target database. In Atlas, allow the server's outbound IP. Include the database name in the connection URI and percent-encode credentials.
2. Configure private runtime variables from backend/.env.example. Set LOCAL_MONGODB=false, MONGODB_URI, NODE_ENV=production, HOST (typically 0.0.0.0 inside a container) and the platform PORT. Keep credentials out of source control and frontend variables.
3. Install with `npm run setup` including development dependencies in the build environment, then run `npm run build`. Keep frontend/dist alongside backend. Run `npm start` from the root. Express serves both the static app and API.
4. Terminate HTTPS at the platform or reverse proxy. Keep the API on the same origin. Production cookies require HTTPS. Configure health checks on /api/health. Provision named accounts privately and verify each role before sharing access.
5. Back up the database, including auditLogs. The audit history stores action codes, timestamps and account or record identifiers only. Restrict database access and set a retention policy appropriate to your environment.

If Atlas reports MongoServerSelectionError, verify the network access list, DNS, outbound connectivity, cluster availability and URI. Avoid sharing credentials in screenshots or logs.
