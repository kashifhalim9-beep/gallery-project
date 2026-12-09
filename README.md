# Folio Photo Gallery

Folio is a photo gallery with a React/Vite client and an Express API backed by MongoDB. Admins can upload, rename, and delete photos. The API stores uploaded images in MongoDB GridFS.

## Requirements

- Node.js and npm
- A MongoDB database (local or hosted)

## Configure the server

From the repository root, copy the example environment file:

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server\.env` and set:

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection URI |
| `ADMIN_EMAIL` | Yes | Email used for admin sign-in |
| `ADMIN_PASSWORD` | Yes | Password used for admin sign-in |
| `ADMIN_SESSION_SECRET` | Yes | Unique random secret, at least 32 characters |
| `MONGODB_DATABASE` | No | Database name; defaults to `folio_gallery` |
| `PORT` | No | API port; defaults to `3001` |

You can generate a session secret with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep `server\.env` private; it is excluded from Git.

## Install dependencies

Run these commands from the repository root:

```powershell
npm install --prefix server
npm install --prefix client
```

## Run in development

Start the API from the repository root in one terminal:

```powershell
npm run server
```

Start the Vite client from the repository root in a second terminal:

```powershell
npm run client
```

Open the local URL printed by Vite. The client proxies `/api` requests to the API on port `3001`. Both processes need to be running for admin sign-in and server-backed photo operations.

## Sign in

- **Admin:** Select **Admin** on the login screen and use the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values from `server\.env`.
- **User demo:** Select **User** and enter any valid email and a password. User authentication is currently a demo flow; user uploads are kept in the browser and are not saved to MongoDB.

Admin sessions are authenticated by the server. Admin photo uploads, title changes, and deletions are stored in MongoDB.

## Build and run the production server

Build the client, then start the server:

```powershell
npm run build
npm run start:server
```

When `client\dist` exists, the server serves the built client as well as the API.

## Other commands

```powershell
npm run lint
npm run build
npm run start:server
```

`npm run dev` and `npm run dev:server` remain available as aliases for `npm run client` and `npm run server`.
