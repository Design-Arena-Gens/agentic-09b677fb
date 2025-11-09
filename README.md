# n8n Agent Console

A web-native command center for n8n automations. This Next.js application provides a single-pane agent experience to inspect workflows, trigger manual runs, and monitor execution history without leaving your browser.

## Features

- Live workflow discovery with search across names, IDs, and tags
- Manual execution trigger with custom JSON payload support
- Recent execution timeline with status, mode, and timestamps
- Server-side proxy that keeps your n8n API key off the client
- Tailwind-powered UI optimised for Vercel deployments

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure credentials

Copy the environment template and fill in the connection details for your n8n instance:

```bash
cp .env.example .env.local
```

| Variable | Description |
| -------- | ----------- |
| `N8N_BASE_URL` | Base URL for your n8n deployment, e.g. `https://automation.example.com` |
| `N8N_API_KEY`  | Personal access token from **Settings → Personal** in n8n |

> The frontend never sees your API key. Requests are proxied through Next.js API routes.

### 3. Run locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to explore the console.

## Scripts

- `npm run dev` – start the local development server
- `npm run build` – create a production build
- `npm start` – run the built app
- `npm run lint` – lint the codebase

## Deployment

The app is ready for Vercel. Ensure the environment variables above are configured in your project settings, then run:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-09b677fb
```

## Notes

- The executions table pulls the 20 most recent runs for the selected workflow.
- Manual triggers rely on the `/rest/workflows/:id/run` endpoint. Older n8n versions fall back to `/rest/workflows/run`.
- To surface the base URL client-side, optionally set `NEXT_PUBLIC_N8N_BASE_URL`, though it is not required.
