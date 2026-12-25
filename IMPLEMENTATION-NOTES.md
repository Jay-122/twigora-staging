# Twigora beta: behavior-only update

The existing Home/Focus layout, progress ring, separator, sidebar, typography, colors, visual assets and stylesheet were kept. This is an update to the supplied standalone code, not a redesign or a deployment. Production project images, screenshots and live user data are not part of the test fixture.

## What changed

- One Weekly Focus card. The original dropdown and weekly default are kept; Today is now an option. Today and This week use independent completion percentages and checklist entries. View all follows the selected period. Last week / All time remain available as history. Existing checklist items are assigned to their creation week using Twigora’s previous India-time default.
- New accounts start without sample projects, notes or chats. Existing content is untouched. Deleting the last project does not recreate samples. General chats do not need a project.
- Project notes can be written and edited directly. Upload file is separate (TXT/Markdown/CSV/JSON). PDF bytes and OCR are not implemented; the UI offers a paste-text alternative.
- Ask AI opens a separate chat attached to that note; real AI, once configured, takes the selected note and chat history as context. AI text is never written automatically. Use Save to note, review/edit the selection, then append it to the existing note. Older drafts cannot silently overwrite a newer saved version.

## Local UI preview (no keys required)

Use Node.js 22 or newer.

```sh
npm ci
npm exec -- vite --config qa/local-fixture.ts --host 127.0.0.1 --port 4173 --strictPort
```

Visit http://127.0.0.1:4173/ and sign in with `tester@example.test` / `TwigoraFixture123`. They are dummy credentials. Demo auth, data and AI responses are synthetic; data clears on restart. Do not share the fixture server over the network or use real notes or credentials there. Regular `npm run dev` is unchanged.

## Checks and limits

- The API fixture exercised 17 scenarios including fresh startup, daily/weekly independence, note create/edit, note-only context with an offline model response, explicit reply append and deleting the final project without reseeding.
- Date helper tests cover local midnight, beginning of week, daylight saving and period filtering.
- A local PostgreSQL runtime exercised the fresh schema and upgrade migrations with existing fixtures, migration preservation, and append permissions. This was not a hosted Supabase test.
- No production deployment or live AI call. See the delivery message for browser verification.

## Deploy only after staging

On a fresh Supabase project, use `supabase/schema.sql`. On an existing database, back up and apply just the unapplied migration files in numeric order before deploying the corresponding app. Validate two authorized staging accounts and check what note/file content goes to the AI provider. Rate limits, AI spending caps and full cross-entity account isolation remain separate launch checks.

### Project workspace update

Expand a project in the sidebar without navigating away. Projects list named AI chats, editable notes, and uploaded text files. Both New menus offer New AI chat, New note, and Upload file. Dedicated Analyze with AI conversations use only the selected item. Save to note explicitly appends a reviewed reply. Supported uploads are TXT, Markdown, CSV, and JSON (up to 60,000 characters); PDF binaries are not supported. Provider requests include up to 12,000 characters of source text. The private demo runs locally in your browser with excerpts and sample replies, not a real AI provider.

Existing Supabase projects: apply `20261220061200_project_file_analysis.sql` before deploying this version. Use the full schema for a new database. Deleting an uploaded file also removes its dedicated analysis chat.

### 22 Dec parity update

Profile/name base retained. Added the parity features above, public `/help`,
archived-chat view, JSON export without AI keys, and confirmed account deletion.
Local fixture tests: 29 pass. Playwright desktop/mobile click E2E passed for
Stop, TXT/PDF attach, regenerate, read-aloud click, pin/archive/unarchive,
Help, custom instructions, download, mobile overflow, and disposable-account
deletion. PDF worker is lazy-loaded only when a PDF is attached.
