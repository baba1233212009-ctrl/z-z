
# Simple Web Messenger

This is a minimal, fully working web messenger using Node.js + Express + Socket.IO and SQLite.
It includes registration & login (JWT), responsive UI, and realtime messages (Socket.IO) without page reloads.

## Features
- Register / Login (passwords hashed with bcrypt)
- JWT authentication for HTTP and WebSocket
- Realtime messaging via Socket.IO
- SQLite database file (default `./data/chat.db`) so you can run DB on your PC
- Static frontend served from `/public` (single-page app)
- Responsive design (works on mobile)

## How to run locally (recommended for using DB on your PC)
1. Install Node.js (v18+).
2. Unzip the project and in the project root run:
   ```bash
   npm install
   npm start
   ```
3. The server runs on `http://localhost:3000` by default. The SQLite DB file will be created at `./data/chat.db`.

## Deploying to Render
- If you deploy to Render, the app will run in the cloud and will use the SQLite file inside the container (not your PC).
- If you *must* keep the DB on your PC while the app runs on Render, you need a public endpoint or VPN/tunnel (e.g., `ssh -R` or `ngrok`) to expose your DB — **this is insecure** and not recommended.
- Instead, recommended options for Render:
  - Use Render's managed Postgres and set `DATABASE_URL` environment variable, then adapt the server to use Postgres (not included here).
  - Or run the app locally (best if you want DB on your PC).

## Files included
- `server.js` — backend server (Express + Socket.IO)
- `public/` — frontend static files (HTML, CSS, JS)
- `.env.example` — example environment variables
- `package.json` — dependencies & scripts

## Notes & limitations
- This project uses SQLite for simplicity. For production on Render, a managed database (Postgres) is recommended.
- User avatars, file uploads, message delivery receipts, typing indicators, and encryption at-rest are out of scope for this minimal package but can be added.

## Support
If you want, I can adapt this to use PostgreSQL, Docker, or a more robust auth flow. Tell me which and I'll modify the package.


## Docker / Docker Compose


You can run the app with Docker and docker-compose. This keeps the SQLite file in a mounted `./data` folder on your machine.

Build & run:
```bash
docker-compose up --build -d
```
The app will be available at http://localhost:3000. The SQLite DB file will be stored in `./data/chat.db` on your machine.

There's also a `Dockerfile` so you can build an image and run it directly. For Render, the `render.yaml` is provided as a starting point (it configures a Docker web service).
