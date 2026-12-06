# Expedition Galway

Project submission site for the Hack Club Expedition in-person hackathon at PorterShed, Galway, Dec 5 and 6, 2026. The public program site is [expedition.hackclub.com](https://expedition.hackclub.com). Ireland details are at [expedition.hackclub.com/ireland](https://expedition.hackclub.com/ireland).

Project submissions are saved in Postgres. Teens sign in with Hack Club Auth before the form. There is no GitHub username field and no Hackatime ID field. Johnny reviews at `/admin` (there is no link to it on the site). The Airtable helper in `src/airtable.js` runs only when he approves and `SYNC_APPROVED_TO_AIRTABLE=true`. The old sign-up form is not used. There is no Slack integration.

## Stack

Node 22, Express, server-rendered HTML, and `pg`. One process. `npm start` listens on `PORT` (default 3000). On boot, if `DATABASE_URL` is set, the app runs an idempotent migration. It creates the old `signups` table and `submissions` if they are missing, then adds `hackclub_id`, `reviewer_email`, and a `review_events` table. It does not drop or rewrite existing rows. `changes_requested` is added to the status check.

## Pages

- `/` and `/submit` ask the teen to sign in with Hack Club, then show the project form. Screenshot upload or a public image URL. The project is saved in Postgres with their Hack Club id.
- `/auth/login` sends the browser to Hack Club Auth. Someone without an account makes one on that same flow.
- `/auth/callback` is the OAuth redirect URI.
- `/submit/thanks` confirms the project was saved and that an organiser will review it.
- `/admin` is the review queue (pending, needs changes, approved, rejected, or all). Oldest first, with search. `/admin/submissions/<id>` is one project: every answer, the code and demo links, and approve / needs changes / reject. A short reason is required. A later decision replaces the current one and is kept in `review_events`. Unsigned visitors are sent to Hack Club sign-in. Anyone signed in as a different account gets a 404 that does not mention review.
- Any other public path redirects to `/submit`.

## Environment

Copy `.env.example` to `.env` for local development.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required for submissions and review. Postgres connection string. The old `signups` table is left in place and is not used. |
| `AIRTABLE_API_KEY` | Token that can create records in this base and nowhere else. |
| `AIRTABLE_BASE_ID` | `appInkJZdtOT67t8l` |
| `AIRTABLE_TABLE` | `YSWS Project Submission` (table id `tbloBMHxgUSH9zrkg`) |
| `PORT` | Set by Orchard. Local default is `3000`. |
| `HCA_CLIENT_ID` | Hack Club Auth client id. |
| `HCA_CLIENT_SECRET` | Hack Club Auth client secret. |
| `HCA_REDIRECT_URI` | Must match a redirect URI on the Hack Club Auth app exactly. Production: `https://galway.hackclub.com/auth/callback`. |
| `SESSION_SECRET` | Signs the session cookie. Falls back to `HCA_CLIENT_SECRET` when unset. |
| `SYNC_APPROVED_TO_AIRTABLE` | Set to `true` to send an approval to the YSWS table. Off when unset. |
| `HCA_SCOPES` | Optional override. Leave unset. The default is `openid email name profile phone birthdate address verification_status slack_id`. |

`/submit` does not call Airtable. It stores the form, and any uploaded screenshot (PNG, JPEG, WebP, or GIF, 5 MB, checked by magic bytes, memory only), in `submissions` with status `pending`. Only `/admin` and `/admin/submissions/<id>` read submissions back. An approval writes to Airtable only when `SYNC_APPROVED_TO_AIRTABLE=true`, and a later decision does not create a second Airtable row.

A project name is optional; a blank one uses the name from the code link. Name, email, phone, birthday, address, Slack ID, and verification status come from the Hack Club Auth profile. A missing address or birthday does not block the project. Verification status is shown on the review page and does not block a submission. Phone and Slack ID stay in Postgres. They are not new Airtable columns.

Register this redirect URI on the Hack Club Auth app, character for character:

`https://galway.hackclub.com/auth/callback`

The sign-in request asks for `openid email name profile phone birthdate address verification_status slack_id`. Those are the scopes enabled on the galway Hack Club Auth app. Name, email, phone, birthday, address, Slack ID, and verification status are read from that profile and stored with the project. The form does not ask for them. If `HCA_SCOPES` is set, it replaces that list, so production should leave it unset.

On approve, the writer sends these fields and no others:

- Code URL, Playable URL, First Name, Last Name, Email, Description, GitHub Username, Birthday
- Address (Line 1), Address (Line 2), City, State / Province, Country, ZIP / Postal Code, when present
- Screenshot, either as an uploaded attachment or `[{ url }]` when the student pasted a link and did not upload a file
- Optional - Override Hours Spent (the approved hours)
- Optional - Override Hours Spent Justification:

```
Expedition Galway review: Approved (<project name>)
Reviewer: <reviewer name>
Reviewed at: <M/D/YYYY, h:mm:ss AM/PM>
Feedback to participant: <reviewer feedback>
```

Reviewed at uses Europe/Dublin.

- Justification - Hackatime Project Name(s) + Date Range(s), when a line is generated: `<project>, Expedition Galway, Dec 5 and 6 2026`
- Justification - Submitter Hackatime ID, when present
- Justification - Lapse Links, comma-separated
- Justification - Specific Technical Features
- Justification - Deflation Justification
- Justification - Alternate Tracking Method, when a line is generated: `In-person attendance at Expedition Galway, PorterShed, Dec 5 and 6 2026`
- Justification - Additional Justification: team members. How did you hear about this?, What are we doing well?, and How can we improve? are written only when an older row still has an answer.

It does not write Automation - Unified Justification (a formula Airtable fills from the other fields), Automation - Submit to Unified YSWS, Automation - Error, Automation - First Submitted At, Automation - Last Updated At, Automation - YSWS Record ID, or any Loops field. It does not create tables or fields, and it does not read or write any other base.

## Local

```bash
npm install
npm test
npm start
```

Submit and review need `DATABASE_URL`. Approve also needs the Airtable variables. Remote Postgres (including Orchard) is connected with TLS; `sslmode` in the URL is handled by the app. The migration can run again safely. It does not drop tables.

## Deploy on Hack Club Orchard

Orchard builds this repository from GitHub with Railpack. Node 22 is pinned in `package.json` (`engines`) and `.node-version`.

1. Push the repository to GitHub and create one Orchard service from it. Start command: `npm start`. The process listens on `0.0.0.0` and `PORT`.
2. Set `DATABASE_URL`, `AIRTABLE_API_KEY`, `AIRTABLE_BASE_ID=appInkJZdtOT67t8l`, `AIRTABLE_TABLE=YSWS Project Submission`.
3. Deploy. The migration runs on boot and can run again safely. It does not drop tables.
4. Open the service URL. The YSWS table is https://airtable.com/appInkJZdtOT67t8l/tbloBMHxgUSH9zrkg

Rate limits are in memory, which matches a single service. Paths other than the form and its thanks page redirect to `/submit`.
