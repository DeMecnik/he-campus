# HE Campus

HE Campus is a student and centre management platform for HOPE EMPIRE INTL. It includes role-based staff access, student registration, tutor progress and attendance records, centre finances, and live dashboards.

The app also includes per-user settings and in-app notifications, tutor-managed assignments, and a student portal for approved learners to check in, submit work, and review tutor feedback.

## Stack

- React, TypeScript, Vite, Tailwind CSS, and Recharts
- Laravel JSON API, Sanctum tokens, and Spatie Laravel Permission
- SQLite for local development
- Render Postgres for the temporary hosted test environment

## Start the app

From the project root in PowerShell, run:

```powershell
& "C:\Program Files\nodejs\npm.cmd" run dev
```

This starts Laravel and Vite together and opens `http://127.0.0.1:5173`. Keep the terminal open; press `Ctrl+C` to stop both. Dashboard and tutor charts read persisted API data and show zero/empty states until records are entered.

## First-time database setup

From `backend\app`, migrate and seed only the course catalog and available staff roles. No student, attendance, payment, income, or expense demo records are created.

```powershell
$phpDir = "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\PHP.PHP.8.3_Microsoft.Winget.Source_8wekyb3d8bbwe"
& "$phpDir\php.exe" -c ..\php.ini artisan migrate --seed
```

Create the first administrator from the same `backend\app` directory. The command prompts for a password and creates the only bootstrap administrator:

```powershell
& "$phpDir\php.exe" -c ..\php.ini artisan hecampus:create-admin "Centre Administrator" "admin@hopeempire.local"
```

Other staff can sign up from the app. Staff selecting Administrator submit an approval request; an existing administrator must approve it, and the platform enforces a maximum of two administrators.

Students must choose Student at sign-up and use the same name and email saved by an administrator in Student registration. Their portal remains locked until an administrator approves the request from **Staff & roles**. Assign tutors to their courses in that same page; new tutor accounts receive a default course mapping from their role, which admins can change. Student check-ins, tutor attendance records, assignment scores, and performance history share the same database records.

To update an existing local database after pulling application changes, run this from `backend\app` on this machine. The new tables store user preferences and notifications, course assignments, and student submissions.

```powershell
& "C:\xampp\php\php.exe" artisan migrate --force
```

`backend/php.ini` enables the extensions needed by Laravel and SQLite on this machine. On another machine, copy `backend/php.ini.example` to `backend/php.ini` and set `extension_dir` to that PHP installation's `ext` directory.

## Temporary online test deployment

The deployment setup matches the current React/Vite + Laravel architecture while keeping local development on SQLite. The hosted backend uses Render Postgres because a SQLite file on a free Render web service disappears whenever the service sleeps, restarts, or deploys. Render's free Postgres is also temporary: it expires after 30 days. Use this only for a short-lived test, not real student records or business finances.

1. Push this repository to a Git provider account you control.
2. In Render, create a **Blueprint** from that repository and approve the `render.yaml` resources. It creates the Laravel API and a free Postgres database. The first build runs migrations and seeds only the course catalog and roles.
3. In the Render API service's **Environment** settings, temporarily add `HE_BOOTSTRAP_ADMIN_NAME`, `HE_BOOTSTRAP_ADMIN_EMAIL`, and `HE_BOOTSTRAP_ADMIN_PASSWORD`. Use the intended first admin and a unique password of at least 10 characters. Save to redeploy; the startup command creates the first admin only when no administrator exists. After it succeeds, remove all three bootstrap variables and redeploy. Do not put credentials in Git or share them in chat.
4. In Cloudflare Pages, connect the same repository. Set root directory to `frontend`, build command to `npm run build`, output directory to `dist`, and build variable `VITE_API_BASE_URL` to `https://<your-render-service>.onrender.com/api`. React/Vite uses these standard Pages build settings. [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
5. Copy the public Cloudflare Pages origin (for example, `https://he-campus.pages.dev`) into the Render API service's `CORS_ALLOWED_ORIGINS`, replacing `http://localhost:5173`. This allows the deployed browser app to call the API. Keep the allowed origin exact; don't use `*`.

The Render free API sleeps after 15 minutes without traffic, so its first request can take about a minute to wake. Free Render Postgres is limited and expires after 30 days; export any test data you need to keep before then. [Render free service and database limits](https://render.com/docs/free)
