# LARK

Laboratory Assistance & Resolution Kit is a public-ready workstation helpdesk demo. The project entry is dated December 2025.

- / shows the interactive two-panel demo.
- /student/ opens the student dashboard.
- /assistant/ opens the assistant dashboard and PDF export.
- Both dashboards share simulated tickets within the same browser profile and origin. The demo has no service authentication, shared database, or live Veyon session.

Run npm ci, then npm run dev. Run npm run build to generate the static site in out/. When serving under a GitHub Pages repository path, set NEXT_PUBLIC_BASE_PATH to that path (for example /lark-lab) before the build.

The report contains all tickets, workstation identifiers, categories, statuses, methods, solution notes, and a management review section. It is labeled as simulated data.
