# AI-181 — Duplicate Document Uploads (Frontend Design)

## Purpose

Show trainers which uploads match existing documents and let them open the exact version returned by the backend. This behavior applies to both Materials and syllabus unit uploads.

## Upload results

The client preserves response order and reads the per-file `duplicate`, `document`, and `error` fields.

| Batch outcome | UI behavior |
|---|---|
| New file | Add the new document to the relevant list, update the count, and refresh related data. |
| Duplicate | Show the selected filename, explain that it already exists, and offer **Open existing**. |
| Error | Show the filename and the API error. In Materials, keep failed files in the selection so the trainer can retry. |

## Open an existing document

**Open existing** opens a dialog for the version returned by the backend. It works when the document is on another page, hidden by a filter, or linked to another unit. The dialog shows the filename, version, status, and unit when available. Downloads use that version's ID and the trainer's session token. Superseded versions still show their details.

## Replace a document

Standard uploads use the API defaults. The explicit **Replace** action sends `replace=true` and creates a pending version for trainer approval under AI-39. A duplicate result from a syllabus unit upload preserves the existing unit assignment and unit material counts.
