<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

Use the wali kelas teacher record's private `spesimen-ttd` image in monthly attendance PDF exports, matching by NIP (or an unambiguous exact name) and embedding downloaded data URLs; this avoids exposing private file links and signing the wrong teacher's name.

Compute daily KBM input completeness from paginated reports in a dedicated authenticated read, independently of the limited recap list; this prevents recorded periods being mislabeled as missing.

Use the shared role registry and primary-role selector for account validation, menu settings, and profile display; this keeps new roles consistent without granting administrator privileges.

Keep PJJ reports owned by the signed-in creator with RLS-enforced reads and private storage evidence; input lists are always owner-scoped, while only admin/superadmin recap reads span owners.
Use Agenda Guru's authenticated teacher and daily schedule reads for PJJ class selection, and validate the selected slot when saving; this keeps classes, subjects, and periods consistent with teaching assignments.

Use narrowly projected database RPCs with the anonymous client for public voice submission, secret-token status lookup, and admin-approved publication; never grant anonymous table reads or expose sender identity and tokens in the public catalog.
Moderate public voices only through authenticated admin-checked server functions and admin-only RLS; publication is separate from follow-up status so responding does not automatically expose a submission.
Generate new public-voice receipt codes in the database with cryptographic randomness, a unique short-code index, and collision retries; preserve legacy token lookup so existing receipts remain valid.
Render downloadable receipt PNGs locally in the browser using semantic theme colors; tokens must not be sent to external image services.
Dashboard Nilai scope: privileged roles see all; other users see their own teaching assignments plus every assignment in rombels where they are wali kelas (matched by NIP), so wali kelas can spot missing grades.
Every column used to filter or join hot tables (attendance, KBM agenda, roles, schedules, grades) must have an index; dashboards fetched at login depend on them under school-wide concurrent load.
