## YouTube-GIF-Generator

Turn any YouTube clip into a GIF. Paste a video URL, pick a start/end second,
and the app downloads the segment, converts it to GIF, and serves the result
back to you — all through a small `Next.js → API → RabbitMQ → worker` pipeline.

![Create a GIF job](docs/screenshots/home.png)

![Finished GIF](docs/screenshots/job-result.png)

**Full details:** [https://brandnolandev.com](https://brandnolandev.com/projects/66170b1fb9a84beea9458d4c)

## Quick start (Docker)

Prerequisites: Docker with the Compose plugin.

```bash
git clone https://github.com/brandalx/YouTube-GIF-Generator.git
cd YouTube-GIF-Generator
docker compose up -d --build
```

Then open:

| What | URL |
| --- | --- |
| Web app | http://localhost:3000 |
| API docs (Swagger) | http://localhost:3002/api-docs |
| RabbitMQ management | http://localhost:15672 (`guest` / `guest`) |

The backend listens on container port `3001` and is mapped to host port
**3002** in `docker-compose.yml` — change the left-hand side of
`3002:3001` if that port is taken on your machine.

> Booting takes a moment: the backend and worker compile their TypeScript at
> container start (`npm start` runs `tsc` first), so wait ~30 s before the
> first request.

## Without Docker

Install MongoDB and RabbitMQ locally, rename `.env.example` to `.env` in each
service folder and fill the values, then in each folder run `npm run dev`:

1. `next-client` — http://localhost:3000
2. `node-backend` — http://localhost:3001
3. `node-worker` — consumes jobs from RabbitMQ, no HTTP port

## How it works

1. You submit a YouTube URL + start/end seconds on the web page.
2. The backend checks the video (via `yt-dlp`) — videos longer than 8 minutes
   and GIF ranges longer than 30 seconds are rejected.
3. The job is saved to MongoDB (`pending`) and published to the RabbitMQ queue
   `ytgif-jobs`.
4. The worker downloads the segment with `yt-dlp` (best format up to 720p,
   merging split audio/video with ffmpeg), converts the range to GIF with
   ffmpeg, and stores the file.
5. The job status flips to `done` with a `gifUrl`, which the job page displays.

## Services

| Service | Stack | Role |
| --- | --- | --- |
| `next-client` | Next.js 10 / React 17 (Node 14) | Form, preview, and job-result pages |
| `node-backend` | Express + TypeORM (Node 20) | REST API (`/api/v1/jobs`), validation, RabbitMQ publisher |
| `node-worker` | Node 20 + `yt-dlp` + ffmpeg + deno | Downloads segments and renders GIFs |
| `mongo` | MongoDB 4.4 | Job documents |
| `rabbitmq` | RabbitMQ 3 (management) | Job queue `ytgif-jobs` |

## GIF storage

By default (`docker-compose.yml`) GIFs are written to the shared `gif_data`
Docker volume and served by the backend at
`http://localhost:3002/gifs/ytgif/gifs/<jobId>.gif` — no cloud account needed
to try the app.

To store GIFs in Google Cloud Storage instead, fill the worker credentials in
`node-worker/.env` (all three required) and recreate the worker:

```env
GCS_PROJECT_ID=
GCS_CLIENT_EMAIL=
GCS_PRIVATE_KEY=
GCS_BUCKET=this-or-that   # optional, this is the default
```

```bash
docker compose up -d --build node-worker
```

## Environment variables (Docker)

These are wired in `docker-compose.yml`; override values there if needed.

| Variable | Service | Meaning |
| --- | --- | --- |
| `NODE_ENV=production` | backend, worker | Selects the `*_PROD` connection strings |
| `DATABASE_URL_PROD=mongodb://mongo:27017/ytgif` | backend, worker | MongoDB |
| `RABBITMQ_PROD=amqp://rabbitmq` | backend, worker | RabbitMQ |
| `NEXT_PUBLIC_BASE_URL=http://localhost:3002` | frontend (build arg) | Backend URL used by the browser |
| `LOCAL_GIF_DIR=/data/gifs` | backend, worker | Where local GIF files live |
| `GIF_PUBLIC_BASE_URL=http://localhost:3002` | worker | Base URL written into each job's `gifUrl` |

## Notes

- The frontend **must** stay on Node 14 (Next 10 breaks on Node ≥ 17); the
  backend and worker run on Node 20.
- `ytdl-core` was dropped in favour of the actively maintained `yt-dlp`
  binary (installed in the backend/worker images at build time). Rebuild the
  images from time to time to pick up YouTube-side fixes:
  `docker compose up -d --build node-worker`.
- Handy commands: `docker compose ps`, `docker compose logs -f node-worker`,
  `docker compose down` (add `-v` to wipe the database and generated GIFs).
