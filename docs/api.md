# API Documentation

Although the Thesis Repository System primarily serves server-rendered pages, several JSON endpoints support AJAX flows such as draft saving, file uploads, and administrative actions. All API routes require authentication unless otherwise noted.

## Authentication

- Sessions are established via Passport.js local strategy.
- CSRF tokens are required for state-changing requests. Include the hidden field from `partials/csrf.ejs` or the `X-CSRF-Token` header.
- Rate limiting applies to login attempts and download endpoints.

## Response Envelope

Unless documented otherwise, success responses follow the pattern:

```json
{
  "success": true,
  "data": { ... }
}
```

Errors include an `error` key and, for validation failures, a `details` array describing per-field issues.

## Endpoints

### Student Submission

| Method & Path | Description | Auth |
| --- | --- | --- |
| `GET /student/draft` | Fetches the student’s current thesis draft. | Student |
| `POST /student/draft` | Saves draft data (steps 1–3 payload). Expects JSON body following the validation schema. | Student |
| `POST /student/submit` | Finalises thesis submission. Validates all steps, persists files, and transitions status to `PENDING`. | Student |

Example request for saving a draft:

```http
POST /student/draft
Content-Type: application/json
X-CSRF-Token: <token>

{
  "title": "Sistem Rekomendasi Skripsi Berbasis ML",
  "studentId": "190234567",
  "departmentId": 1,
  "graduationYear": 2024,
  "abstractId": "...",
  "abstractEn": "...",
  "keywords": "machine learning, recommendation"
}
```

### File Uploads

| Method & Path | Description | Auth |
| --- | --- | --- |
| `POST /upload/thesis-file` | Uploads a single PDF for the current draft. Form-data fields: `fileType`, `file`. Admins may supply `thesisId` in the request body to upload on behalf of a student. Returns file metadata (`filename`, `size`, `checksum`, `tempPath`). | Student, Admin |
| `DELETE /upload/thesis-file/:filename` | Removes a previously uploaded draft file from temporary storage. Admins must include `thesisId` as a query parameter to target a specific thesis. | Student, Admin |

### Review Workflow (Admin)

| Method & Path | Description | Auth |
| --- | --- | --- |
| `POST /admin/review/:id/approve` | Approves and publishes a thesis. | Admin |
| `POST /admin/review/:id/request-changes` | Returns the thesis to draft with reviewer notes. Body: `{ "notes": "..." }`. | Admin |
| `POST /admin/review/:id/reject` | Rejects a thesis permanently. Body: `{ "notes": "..." }`. | Admin |
| `POST /admin/review/:thesisId/files/:fileId/embargo` | Updates embargo settings for a file. Body: `{ accessLevel, embargoUntil?, embargoReason? }`. | Admin |
| `GET /admin/review/:thesisId/download/:fileId` | Streams a thesis file for review (counts as download). | Admin |
| `GET /admin/theses/create` | Render form to create a new thesis on behalf of a student. | Admin |
| `POST /admin/theses` | Persist the thesis metadata submitted from the admin form. | Admin |
| `GET /admin/theses/:id/files` | Manage (upload/replace/delete) thesis files from the admin dashboard. | Admin |

### Embargo Management

| Method & Path | Description | Auth |
| --- | --- | --- |
| `POST /admin/embargo/release-expired` | Manually triggers the embargo release service. Returns `{ releasedCount }`. | Admin |

### Statistics

| Method & Path | Description | Auth |
| --- | --- | --- |
| `GET /admin/statistics/export` | Exports statistics as CSV or JSON. Query params: `format=csv|json`, `start`, `end`, `eventType`, `facultyId`, `departmentId`. | Admin |

### Public

| Method & Path | Description | Auth |
| --- | --- | --- |
| `GET /search` | Returns HTML but also exposes `window.__SEARCH__` JSON for progressive enhancement. Supports query params `q`, `faculty`, `department`, `year`, `sort`, `page`. | Public |
| `GET /thesis/:id/export/ris` | Downloads RIS citation (counts as metadata export). | Public |
| `GET /thesis/:id/files/:fileId/preview` | Streams PDF for in-browser preview. Access controlled by embargo settings. | Public |
| `GET /thesis/:id/files/:fileId/download` | Downloads PDF. Access controlled by embargo settings and rate limiting. | Public |

## Error Codes

| Code | Meaning |
| --- | --- |
| `401` | Authentication required or session expired. |
| `403` | Access denied (role mismatch, embargo active, or CSRF failure). |
| `404` | Resource not found (missing thesis/file or invalid route). |
| `409` | Conflict (duplicate entries, e.g., faculty name). |
| `422` | Validation error (detailed messages supplied). |
| `429` | Rate limit exceeded. |
| `500` | Unexpected server error. See logs for stack trace. |

## Versioning & Stability

The API is currently unversioned and tailored to the EJS front-end. If you plan to build third-party integrations, consider introducing versioned REST or GraphQL endpoints and update this documentation accordingly.
