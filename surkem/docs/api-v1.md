# Death Reports API v1

The documented API v1 is served by the Next.js Route Handlers at
`http://localhost:3000/api/v1`. The Express backend also retains its existing
versioned routes; this OpenAPI contract describes the Next.js handlers. The
legacy `/api/reports` routes remain available and are not changed.
No Prisma schema or migration changes are required.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/reports` | List reports; accepts `page` (default 1), `limit` or `batas` (default 25, max 50), and optional `status`. |
| POST | `/api/v1/reports` | Create a report. Requires the existing report fields and `consent: true`. |
| GET | `/api/v1/reports/{registrationNumber}` | Read a report by registration number. |
| PATCH | `/api/v1/reports/{registrationNumber}` | Update one or more of status, signature, issuance, or notes. |
| DELETE | `/api/v1/reports/{registrationNumber}` | Delete a report; returns 204 with no body. |
| GET | `/api/v1/reports/{registrationNumber}/reporter-profile` | Read the linked profile's `nama` and `phone`. |

`PUT` is not implemented. Request and response schemas, constraints, headers,
and status codes are described in [openapi.yaml](./api/openapi.yaml). The
generated interactive reference is [index.html](./api/index.html).

## Error format

Errors use `application/problem+json` with the RFC 9457 core members:
`type`, `title`, `status`, `detail`, and `instance`. Invalid inputs additionally
include an `errors` array. Each error has a JSON Pointer-like `pointer` beginning
with `/body`, `/path`, or `/query`, plus a human-readable `detail`. Rejected
values are not copied into the response. Malformed JSON and invalid path/query
values return 400; valid JSON with invalid body fields returns 422.

## Data and compatibility

The API uses the existing `DeathReport` Prisma delegate and its unique
`registrationNumber`; it does not change the Prisma schema. NIK values continue
to be encrypted before persistence and decrypted in report responses, matching
the current API behavior. The relation endpoint only returns `nama` and
`phone`, not the complete profile row.

The report's Prisma primary key is a string CUID, and the API's public detail
path uses the string `registrationNumber`. No integer coercion is applied to
that path. The related `WargaProfile.id` and `reporterProfileId` are `Int`, but
they are not accepted as report path identifiers.

The current application does not enforce authentication or role authorization
on the existing report routes. The v1 routes deliberately retain that behavior
for compatibility; they contain personal data and must not be exposed to
untrusted networks until access control is designed and applied.

## Verification

Run the backend's isolated route and unit tests from `backend`:

```powershell
npm test
```

The v1 route tests inject a fake Prisma client and synthetic data; they do not
connect to PostgreSQL. For manual API verification, use a local dummy database
only. Keep its connection configuration private; do not paste or commit
`.env` contents. Seed data is synthetic, but run seeding only after confirming
the configured database is the intended local dummy database.

### Manual test checklist

Run all 13 cases against the local dummy database. The acceptance target is at
least 12 passing cases (90% or more); record outcomes rather than marking
untested cases as passed.

| # | Request | Expected result | Outcome |
| --- | --- | --- | --- |
| 1 | `GET /api/v1/reports?page=1&limit=10` | 200; report array and pagination metadata. | Not run |
| 2 | `GET /api/v1/reports?page=0&limit=51` | 400 Problem Details with a query pointer. | Not run |
| 3 | `POST /api/v1/reports` with valid synthetic data and consent | 201; report returned; NIK is encrypted in storage. | Not run |
| 4 | `POST /api/v1/reports` with missing required fields | 422 Problem Details with body pointers. | Not run |
| 5 | `GET /api/v1/reports/{existing-registrationNumber}` | 200; matching report returned. | Not run |
| 6 | `GET /api/v1/reports/{unknown-registrationNumber}` | 404 Problem Details. | Not run |
| 7 | `PATCH /api/v1/reports/{existing-registrationNumber}` with a valid status | 200; updated status returned. | Not run |
| 8 | `PATCH /api/v1/reports/{existing-registrationNumber}` with invalid status | 422 Problem Details. | Not run |
| 9 | `DELETE /api/v1/reports/{existing-registrationNumber}` | 204; no response body. | Not run |
| 10 | `DELETE /api/v1/reports/{unknown-registrationNumber}` | 404 Problem Details. | Not run |
| 11 | `GET /api/v1/reports/{linked-registrationNumber}/reporter-profile` | 200; only linked profile `nama` and `phone`. | Not run |
| 12 | `GET /api/v1/reports/{unlinked-registrationNumber}/reporter-profile` | 404 Problem Details. | Not run |
| 13 | `PATCH /api/v1/reports/{existing-registrationNumber}` with an empty JSON object | 422; at least one editable field is required. | Not run |
