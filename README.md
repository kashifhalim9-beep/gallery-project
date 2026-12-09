# Folio Photo Gallery

A calm, personal photo gallery built with React, Vite, Express, and MongoDB Atlas. Admins can upload, rename, preview, and delete photos; uploaded images are stored in MongoDB GridFS.

<p align="center">
  <a href="#screenshots">Screenshots</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#commands">Commands</a> ·
  <a href="#features-and-storage">Features</a>
</p>

<details>
<summary><strong>Contents</strong></summary>

- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Commands](#commands)
- [Features and storage](#features-and-storage)
- [Security notes](#security-notes)

</details>

## Screenshots

Open a section to preview that part of the app. Screenshots use the built-in sample photo; personal uploads are excluded.

<details>
<summary>Sign-in page</summary>
<br>
<img src="docs/screenshots/login.png" alt="Folio user and admin sign-in screen" width="100%">
</details>

<details>
<summary>User gallery</summary>
<br>
<img src="docs/screenshots/gallery.png" alt="Folio photo gallery" width="100%">
</details>

<details>
<summary>Admin dashboard</summary>
<br>
<img src="docs/screenshots/admin-dashboard.png" alt="Folio admin dashboard and gallery statistics" width="100%">
</details>

<details>
<summary>Admin photo management</summary>
<br>
<img src="docs/screenshots/admin-photos.png" alt="Admin photo search, preview, edit, and delete controls" width="100%">
</details>

## Quick start

### 1. Configure MongoDB

Create a MongoDB Atlas cluster and database user. Allow your development machine's IP address in Atlas Network Access.

Copy the example environment file from the repository root:

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server\.env` and set your Atlas connection string, admin email, a private admin password of at least 12 characters, and a random session secret of at least 32 characters. Keep this file private; Git ignores it.

Generate a session secret with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 2. Install dependencies

```powershell
npm install --prefix server
npm install --prefix client
```

### 3. Start the app

Open two terminals at the repository root.

**Terminal 1 — API server:**

```powershell
npm run server
```

**Terminal 2 — frontend:**

```powershell
npm run client
```

Open the local URL printed by Vite. The API listens on port `3001`, and the frontend proxies `/api` requests to it. Both processes must be running for admin sign-in and database-backed photo management.

## Configuration

| Variable | Required | Description |
| --- | :---: | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `ADMIN_EMAIL` | Yes | Admin sign-in email |
| `ADMIN_PASSWORD` | Yes | Private password, at least 12 characters |
| `ADMIN_SESSION_SECRET` | Yes | Random session-signing secret, at least 32 characters |
| `MONGODB_DATABASE` | No | Database name; defaults to `folio_gallery` |
| `PORT` | No | API port; defaults to `3001` |

## Commands

Run commands from the repository root:

| Command | Purpose |
| --- | --- |
| `npm run client` | Start the Vite frontend |
| `npm run server` | Start the API in watch mode |
| `npm run build` | Build the frontend for production |
| `npm run start:server` | Start the API and serve `client\dist` if built |
| `npm run preview` | Preview the production frontend build |
| `npm run lint` | Lint the frontend |

The aliases `npm run dev` and `npm run dev:server` are also available.

For production, build the client before starting the server:

```powershell
npm run build
npm run start:server
```

## Features and storage

- **User demo sign-in:** accepts any valid email and password. User accounts and favorites are not persisted.
- **Admin sign-in:** authenticated by the server using the credentials in `server\.env`.
- **Photo management:** admins can upload images, rename titles, preview photos, and delete photos.
- **Persistent storage:** uploaded image files are stored in MongoDB GridFS; photo records, title changes, and deletions are stored in MongoDB.
- **Upload limits:** up to 10 images per request, with a 10 MB maximum per image.
- **Sample gallery:** starter images use their existing remote image URLs.

## Security notes

- Never commit or share `server\.env`; it contains database and admin credentials.
- Do not use a public or demo password in a deployed environment.
- Admin credentials are configured on the server and are not included in the frontend bundle.
