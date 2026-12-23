# VideoNest — Educational Course Library

VideoNest is a small, full-stack educational website for discovering and bookmarking curated YouTube video lessons. It is not a video-hosting platform: playback uses YouTube's privacy-enhanced embedded player, and the original creators retain ownership of their videos.

## Features

- Responsive homepage, subject navigation, search, filters and paginated video listings
- Individual video pages, YouTube embed and a link to the original video
- Student registration, sign-in, sign-out and personal saved-video library
- Admin dashboard with simple video and subject management, plus content/student counts
- Django password hashing, authenticated server-side MongoDB sessions, CSRF checks, role-based permissions, validated inputs and environment-based configuration

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Bootstrap, Axios, React Router |
| Backend | Python, Django 5.2 LTS, Django REST Framework |
| Database | MongoDB via the official PyMongo driver |
| Authentication | Django password hashing + opaque, expiring MongoDB-backed sessions |
| Production server | Gunicorn + WhiteNoise + Docker |
| Hosting configuration | Render web service + MongoDB Atlas |

Django REST Framework uses function-based views and serializers. We intentionally use PyMongo instead of the Django relational ORM: every application record (users, sessions, categories, videos and saved video IDs) is stored in MongoDB. There is no SQLite or Node.js/Express backend. Node is required only for compiling the React frontend.

## Project structure

```
VideoNest/
├── backend/
│   ├── manage.py
│   ├── config/               # Django config, URLs, WSGI
│   ├── library/              # REST views, serializers, permissions, auth, db
│   │   ├── management/commands/
│   │   └── tests.py
│   ├── requirements.txt
│   └── requirements-dev.txt
├── src/
│   ├── components/            # Shared UI and protected-route wrapper
│   ├── pages/                 # Home, explore, watchlist, auth, admin
│   ├── services/              # Axios and authentication context
│   ├── types.ts
│   ├── App.tsx
│   └── index.css
├── public/
├── .env.example
├── Dockerfile
├── render.yaml
├── package.json
└── vite.config.ts
```

## Local setup (Windows CMD)

Prerequisites: Python 3.12 or 3.13 recommended, Node.js 22 LTS (22.12 or later), npm, and a running local MongoDB Community Server or an Atlas cluster. Open the **VideoNest** folder in VS Code.

### 1. Install dependencies

```cmd
python -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r backend\requirements.txt
npm ci
```

### 2. Configure environment

```cmd
copy .env.example .env
```

The example is configured for local MongoDB (`mongodb://127.0.0.1:27017`) and database `videonest`. Start your MongoDB service before running the commands below. For Atlas, replace `MONGODB_URI` in the private `.env` file with your connection string.

Do not commit `.env`. No real passwords, secrets, or old database records are included in the project.

### 3. Populate your library

```cmd
python backend\manage.py seed_demo
python backend\manage.py create_admin --username admin --email admin@example.com --name "VideoNest Admin"
```

The first command adds five subjects and seven curated public courses. It can be run repeatedly without creating duplicates. The second command prompts for a password privately: choose a strong password (minimum 10 characters). Do not use a default shared password. Use the same sign-in page for admin and student accounts.

**If you have videos from the old Express app:** optionally import them instead of (or in addition to) the demo data:

```cmd
python backend\manage.py import_legacy_content --source-db video-project
```

The command reads the previous `tblcategories` and `tblvideos` collections on the configured MongoDB cluster and copies valid YouTube videos into the new schema, without modifying the source. Existing duplicates are skipped and invalid URLs are reported. The uploaded archive did not contain the MongoDB data itself. Old plaintext-password user/admin records and likes, views/comments are intentionally not migrated; remaining users should register new accounts.

### 4. Start both services

Terminal 1 (activate the virtual environment if needed):

```cmd
.venv\Scripts\activate.bat
python backend\manage.py runserver 127.0.0.1:8000
```

Terminal 2:

```cmd
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` to Django at port 8000. Visit **http://127.0.0.1:8000/api/health/** to check the database. No CORS or separately configured frontend API URL is necessary.

### 5. Check and test

```cmd
npm run lint
npm run build
python backend\manage.py check
python -m pip install -r backend\requirements-dev.txt
python backend\manage.py test library
```

The integration suite uses an isolated MongoDB mock by default. To test against a real standalone MongoDB server, set `VIDEONEST_TEST_MONGODB_URI` to a dedicated development/test instance (the tests create and delete randomly named `videonest_test_*` databases; never use a production server). Django REST Framework does not require ORM migrations for this application.

To preview the production frontend build locally, run `npm run build` and then the Django development server. Open **http://127.0.0.1:8000**. Django serves the built frontend and API on the same origin.

## How the application works

```mermaid
flowchart LR
    U[React student or admin] -->|HTTPS /api| D[Django REST Framework]
    D --> S[Serializers, permissions, session authentication]
    S --> M[(MongoDB Atlas)]
    U -->|Embedded player| Y[YouTube]
```

1. React fetches categories and lessons using its single Axios instance.
2. DRF validates request data and converts MongoDB records to JSON. PyMongo reuses a connection pool; unique indexes enforce usernames, emails, categories and YouTube video IDs.
3. Registration hashes the password using Django and creates a student account. Login verifies the password on the server, creates a random expiring session, and returns only an HttpOnly cookie and safe profile information. Only the session-token hash is saved in MongoDB. Logout revokes the server-side session. A CSRF cookie protects state-changing requests.
4. Authentication middleware resolves the session and current role on each request. Students can manage only their own saved videos; admins can create, edit and delete videos and subjects. Admin rights cannot be assigned by public registration.
5. The player uses a verified-format YouTube ID to construct the embeddable URL. Videos remain on YouTube, and availability/embedding permissions are controlled by their owners.

## REST API reference

All routes are prefixed with `/api/`; POST/PUT request bodies are JSON. Mutations require a CSRF token (Axios handles the header automatically) and authentication where specified.

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `health/` | Public database health |
| GET | `auth/csrf/` | Public |
| POST | `auth/register/` | Public |
| POST | `auth/login/` | Public |
| GET | `auth/me/` | Public, returns current user or null |
| POST | `auth/logout/` | Public with CSRF; revokes session |
| GET | `categories/` | Public |
| POST | `categories/` | Admin |
| PUT, DELETE | `categories/:id/` | Admin (empty category deletion only) |
| GET | `videos/?q=&category=&page=&page_size=` | Public |
| POST | `videos/` | Admin |
| GET | `videos/:id/` | Public |
| PUT, DELETE | `videos/:id/` | Admin |
| GET | `watchlist/` | Signed-in user |
| PUT, DELETE | `watchlist/:id/` | Signed-in user |
| GET | `admin/stats/` | Admin |

## Deployment — Render with MongoDB Atlas

One web service serves both Django and the built React application. This avoids cross-origin cookies, separate frontend deployments, and SPA rewrite issues.

### A. MongoDB Atlas

1. Create a cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write access to the application database only (default: `videonest`).
3. Add the IP addresses needed for secure access: your current IP for running seed/admin commands, and the Render service's documented outbound IP ranges (see [Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses)). Do not expose production credentials; avoid unrestricted network access wherever possible.
4. Obtain the Drivers connection string, substitute the database user's password (URL-encode special characters), and configure it as `MONGODB_URI`. Connect from your local machine using this private value to seed the data and create an administrator, as above. If Atlas is currently unreachable from your IP, add it to the allowlist first.

### B. GitHub

The archive is a clean replacement source tree, not a Git history. Keep a backup of your existing repository and work on a new branch. Copy the new source tree into your local Git repository (preserve the existing `.git` folder and private `.env`; do not overwrite a real secret). Remove the obsolete Node `server/` directory and old frontend files that are no longer present; replace `src/`, `public/`, package files and configuration with the new versions. Verify `git status` and check that no private credentials or generated files are staged.

```cmd
git switch -c django-migration
git add .
git commit -m "Migrate VideoNest to Django REST Framework and redesign learning library"
git push -u origin django-migration
```

Review the branch and merge it to `main` when ready.

### C. Deploy on Render

1. In the Render dashboard, create a **New Web Service** connected to the GitHub repository. Choose the Docker runtime, the repository root, and the branch you want to deploy. Alternatively select **Blueprint** and use the provided `render.yaml`.
2. Set the following environment variables in the service dashboard (never in source control):

| Variable | Production value |
| --- | --- |
| `DJANGO_DEBUG` | `0` |
| `DJANGO_SECRET_KEY` | Long random secret (generate using the command below) |
| `MONGODB_URI` | Private Atlas connection string |
| `MONGODB_DB` | `videonest` (or the database you seeded) |
| `WEB_CONCURRENCY` | `2` (adjust for the service's memory) |

Generate a secret locally:

```cmd
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Set the health check path to `/api/health/`. Render sets `PORT` and `RENDER_EXTERNAL_HOSTNAME`; Django automatically uses the assigned hostname and trusts the Render HTTPS proxy. If you attach a custom domain, set `DJANGO_ALLOWED_HOSTS` and `DJANGO_CSRF_TRUSTED_ORIGINS` to that specific domain and HTTPS origin. Do not use wildcard hosts. The supplied Dockerfile compiles React in a Node stage, installs Python dependencies, and runs Gunicorn as a non-root user; Node/Express is not part of the runtime.

3. Check your Render plan/limits and deploy. Confirm that the service's outbound network is allowed in Atlas. Wait for a healthy deployment, then open the Render HTTPS URL.
4. Verify the homepage, a direct refresh at `/explore`, sign-in and registration, saving/removing a video, administrator operations, and embedded YouTube playback. Verify an anonymous user and a student cannot create or edit content.
5. Add your deployed URL to the GitHub repository and resume once it is actually live.

The included production settings enable secure cookies, HTTPS redirection, HSTS, host checking, and a restrictive content security policy. Login/register throttling is best-effort per process; for higher-traffic or public commercial applications, use a shared rate limiter and monitoring. This is a deliberately small portfolio deployment, not a commercial LMS.

## Sample resume entry (after deployment)

**VideoNest — Educational Video Library** | React, TypeScript, Django REST Framework, MongoDB

- Built a responsive educational video platform featuring curated YouTube lessons, subject-based discovery, search, and personalized watchlists.
- Developed REST APIs using Django REST Framework and PyMongo, with hashed passwords, server-side session authentication, CSRF protection and role-based authorization.
- Implemented admin content management and prepared a Docker-based single-service deployment for Render with MongoDB Atlas.

## Credits

The optional demo catalogue links to publicly available programming lessons on YouTube, primarily from freeCodeCamp.org. Course videos and thumbnails belong to their respective creators. No videos are downloaded or distributed, and VideoNest is not affiliated with YouTube or freeCodeCamp.

## Validation performed for this release

- TypeScript/Vite production build and ESLint: passed.
- Django application check and production deployment check: passed.
- 12 automated DRF integration tests: passed against both mongomock and a real temporary MongoDB 7.0.29 instance.
- Browser smoke tests using the built React frontend with the running Django API and MongoDB: student registration/login, search, detail player URL, saved-video add/remove, logout, administrator sign-in/category/video CRUD and mobile navigation passed.
- Legacy content import: checked with test documents, including invalid links, duplicate imports and preservation of source records.
- `npm audit --omit=dev`: reported zero production dependency vulnerabilities at validation time.
- Docker/Render configuration is included, but Docker image build and live Render/Atlas deployment have not been executed. Complete deployment with your own credentials, then verify YouTube playback (external thumbnails fell back to subject artwork in the test browser; embed URLs were validated but video playback was not confirmed).
