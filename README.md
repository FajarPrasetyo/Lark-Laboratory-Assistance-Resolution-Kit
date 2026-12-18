# LARK

Laboratory Assistance & Resolution Kit is a workstation helpdesk demo. The project entry is dated December 2025.

- / shows the student ticket demo and link to the assistant portal.
- /student/ opens the student dashboard.
- /assistant/ opens the assistant dashboard and PDF export.
- Both dashboards share simulated tickets within the same browser profile and origin. Assistant accounts and sessions are server-side. Ticket data is still client-side simulation and Veyon does not open a live session.

Use Node.js 22.15 or later. Run npm ci, then npm run dev. For a server deployment, run npm run build and npm run start. This version requires a Node.js host with persistent storage; a GitHub Pages static export cannot run the assistant portal.

Copy .env.example to .env.local. Set LARK_PUBLIC_URL to the full application URL and LARK_INVITE_CODE to a long random code shared only with authorized assistants. A seeded assistant invite in SQLite takes precedence over LARK_INVITE_CODE. Use HTTPS outside localhost. The SQLite database lives in .lark-data by default (override with LARK_DATA_DIR). Keep the database, generated credentials, and .env.local private and persistent.

To enable email reset, set the SMTP host, port, sender, and provider credentials. Use implicit TLS for port 465 or STARTTLS with port 587. Reset links expire after 30 minutes; using a link invalidates existing sessions. For local mail capture only, you can point SMTP to an isolated localhost mail catcher and set LARK_SMTP_REQUIRE_TLS=false.

The report contains all tickets, workstation identifiers, categories, statuses, methods, solution notes, and a management review section. It is labeled as simulated data.

## Room and workstation demo

J6-0601 and J6-0606 each have PC-01 to PC-40 for students and two assistant master PCs. Only the 80 student stations have ticket form URLs. Set a shortcut for each desk, for example /student/J6-0601/05/. The student form fixes the workstation to that URL. Existing simulated tickets created before room support are shown under J6-0601.

The URL and local storage are editable by the visitor. The separate routes are demo views. For a real installation, enroll each lab workstation with managed device identity, assign its room and station on the server, and derive ticket ownership from its server session. Require assistant sign-in and server-side authorization for every assistant operation, including report download.
