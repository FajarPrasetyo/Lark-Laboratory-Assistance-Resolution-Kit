# LARK

Laboratory Assistance & Resolution Kit is a public-ready workstation helpdesk demo. The project entry is dated December 2025.

- / shows the interactive two-panel demo.
- /student/ opens the student dashboard.
- /assistant/ opens the assistant dashboard and PDF export.
- Both dashboards share simulated tickets within the same browser profile and origin. The demo has no service authentication, shared database, or live Veyon session.

Run npm ci, then npm run dev. Run npm run build to generate the static site in out/. When serving under a GitHub Pages repository path, set NEXT_PUBLIC_BASE_PATH to that path (for example /lark-lab) before the build.

The report contains all tickets, workstation identifiers, categories, statuses, methods, solution notes, and a management review section. It is labeled as simulated data.

## Room and workstation demo

J6-0601 and J6-0606 each have PC-01 to PC-40 for students and two assistant master PCs. Only the 80 student stations have ticket form URLs. Set a shortcut for each desk, for example /student/J6-0601/05/. The student form fixes the workstation to that URL. Existing simulated tickets created before room support are shown under J6-0601.

The URL and local storage are editable by the visitor. The separate routes are demo views. For a real installation, enroll each lab workstation with managed device identity, assign its room and station on the server, and derive ticket ownership from its server session. Require assistant sign-in and server-side authorization for every assistant operation, including report download.
