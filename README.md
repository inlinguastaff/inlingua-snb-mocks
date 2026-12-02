# SNB RN Mock Exams

Practice website for the Singapore Nursing Board Registered Nurse Licensure Examination.

- **Mock 1** is free and public (`mock1.json`): anyone can take it, no account.
- **Mocks 2+** live only in the Supabase database. Visitors sign up (email + password); the administrator unlocks mocks per person on `admin.html`.
- Scores of signed-in users are saved in Supabase; anonymous scores stay in the visitor's browser.

## Files
| File | What it is |
|---|---|
| `index.html`, `app.js` | The public site: mock list, sign up / sign in, timed exam, results and review |
| `admin.html`, `admin.js` | Admin page: approve people, see scores, download CSV, upload new mocks |
| `common.js`, `style.css` | Shared code and styles |
| `config.js` | Supabase project URL and **publishable** key (public by design) |
| `privacy.html` | PDPA privacy notice |
| `supabase/setup.sql` | Database tables and access rules (run once in Supabase SQL Editor; safe to re-run) |
| `supabase/make-admin.sql` | Makes the owner's account the administrator (run after signing up) |

The locked mocks are **not** in this repository. They are loaded into Supabase from a private file, or uploaded on the admin page (JSON list of `{c, s, o, a, r}`: test-plan code, stem, 4 options, answer index 0–3, rationale).

## Supabase settings
- Authentication → Sign In / Providers → Email: enabled, **Confirm email: off** (the free Supabase email sender cannot email the public). Turn it back on after adding a custom SMTP sender.
- Authentication → URL Configuration → Site URL: this site's address.

## Security model
Row-level security in `setup.sql`: anyone may list mock titles; only admins and people granted a mock can read its questions; people can read only their own profile and attempts and cannot change their own access; only admins (by account id in `admins`) can change access or upload mocks.
