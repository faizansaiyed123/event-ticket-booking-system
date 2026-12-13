# Frontend — Event Ticket Booking System

React + TypeScript + Tailwind CSS Single-Page Application built with Vite.

## Local Development

```bash
npm install
npm run dev
```

In development, Vite proxies `/api` requests to `http://localhost:8000` (configurable via `VITE_API_PROXY_TARGET`). See `.env.example` for `VITE_API_BASE_URL`.

## Build & Run with Docker

Build the production container image from the `frontend/` directory:

```bash
docker build -t event-ticket-frontend ./frontend
```

Run the container and expose port `80` (for example on `http://localhost:5173`):

```bash
docker run --rm -p 5173:80 --name event-ticket-frontend event-ticket-frontend
```

### Connecting to the Backend API

By default, the built frontend sends API requests to `/api`, and the Nginx server inside the container proxies `/api/` to `http://host.docker.internal:8000`.

- **Override the runtime Nginx proxy target** (for example when running on a shared Docker network or different host/port):

  ```bash
  docker run --rm -p 5173:80 \
    -e API_PROXY_TARGET=http://host.docker.internal:8000 \
    event-ticket-frontend
  ```

  *(On Linux hosts where `host.docker.internal` is not defined automatically, pass `--add-host=host.docker.internal:host-gateway` or set `API_PROXY_TARGET` to your backend container/host URL.)*

- **Override `VITE_API_BASE_URL` at build time** (if serving the API from an external origin instead of proxying `/api`):

  ```bash
  docker build \
    --build-arg VITE_API_BASE_URL=https://api.example.com/api \
    -t event-ticket-frontend ./frontend
  ```
