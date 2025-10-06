# Mastra Template

## Overview

This repository provides a reference implementation of a Mastra project that combines agents, workflows, tools, Model Context Protocol (MCP) servers, and observability in a single deployment. The default setup ships with a weather planning scenario that demonstrates how Mastra composes an AI agent with reusable tools, persistent memory, and workflow automation.

Key building blocks include:

- A central `Mastra` instance that wires workflows, agents, MCP servers, storage, logging, and observability exporters.
- A weather agent backed by OpenRouter models, shared tools, and LibSQL-backed memory.
- Workflow steps that orchestrate forecast retrieval and activity planning via reusable tools and the agent runtime.
- Observability adapters that default to console tracing locally and switch to Langfuse in production.

## Prerequisites

- **Node.js 22 or newer** (matching the `engines` field).
- **npm** (ships with Node.js). All commands shown below use npm scripts defined in `package.json`.

## Getting Started (Local Development)

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Copy the environment template** and adjust the values for your environment:
   ```bash
   cp .env.dist .env
   ```
3. **Start the development server**
   ```bash
   npm run dev
   ```
   The `mastra dev` command launches the Mastra development runtime with hot reloading.

Additional npm scripts are available for linting, type checks, running tests, and producing a production build.

## Production Environment Configuration

Production deployments require real API credentials and database access. Populate the `.env` file (or your secret manager) with the following values:

### OpenRouter (Model Provider)

1. Create or sign in to an OpenRouter account at [https://openrouter.ai](https://openrouter.ai).
2. Generate an API key under **Dashboard → API Keys**.
3. Define an application name and URL that identify your integration.
4. Set the variables:
   - `OPENROUTER_API_KEY`: the API token generated above.
   - `OPENROUTER_APP_URL`: the public URL of your deployment for rate-limiting context.
   - `OPENROUTER_APP_NAME`: a human-readable identifier for your app.

### Langfuse (Observability)

1. Create a Langfuse project at [https://cloud.langfuse.com](https://cloud.langfuse.com) or use a self-hosted instance.
2. Navigate to **Project Settings → API Keys** and generate public and secret keys.
3. Set the variables:
   - `LANGFUSE_PUBLIC_KEY`
   - `LANGFUSE_SECRET_KEY`
   - `LANGFUSE_BASE_URL` (omit or keep the default for Langfuse Cloud).
4. Ensure `NODE_ENV=production` so Mastra selects the Langfuse exporter automatically.

### Turso / LibSQL (Persistent Storage)

1. Sign in to Turso at [https://app.turso.tech](https://app.turso.tech/) and create a database.
2. In the database dashboard, retrieve the **Connection URL** and **Authentication Token** (or create a new token under **Auth Tokens**).
3. Set the variables:
   - `DATABASE_URL`: the LibSQL connection URL for your Turso database.
   - `DATABASE_AUTH_TOKEN`: the Turso auth token used in production.
4. Optionally configure `LOG_LEVEL` to control production logging verbosity.

Mastra uses the in-memory LibSQL driver during local development and switches to your Turso database when `NODE_ENV` is `production` and the database variables are present.

### Authentication Tokens Recap

| Service    | How to obtain                   | Environment variables                        |
| ---------- | ------------------------------- | -------------------------------------------- |
| Turso      | Dashboard → **Auth Tokens**     | `DATABASE_AUTH_TOKEN`                        |
| OpenRouter | Dashboard → **API Keys**        | `OPENROUTER_API_KEY`                         |
| Langfuse   | Project Settings → **API Keys** | `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` |

## Deployment Workflow

1. Run the production build locally to verify the bundle:
   ```bash
   npm run build
   ```
2. Start the compiled server (for example in a container or VM):
   ```bash
   npm run start
   ```
3. Configure your hosting provider (e.g., Vercel via the built-in `VercelDeployer`) with the environment variables listed above.

## Mastra Building Blocks

### Agents

Agents encapsulate conversation state, tool usage, and memory. The weather agent uses an OpenRouter-backed model, registers the weather tool, and persists conversations through LibSQL storage.

### Workflows and Steps

Workflows compose deterministic steps for structured automation. The weather workflow validates input via Zod schemas, fetches a forecast with a tool step, and delegates activity planning to the weather agent.

### Tools

Tools wrap reusable capabilities that agents and workflows can invoke. The weather and forecast tools call the Open-Meteo APIs to retrieve current conditions and forecast metrics, enforcing strong input/output schemas.

### Model Context Protocol (MCP)

The included MCP server exposes the weather tool through the MCP interface so external clients (e.g., IDE integrations) can access the same capability catalog.

### Observability

Mastra emits traces through the configured observability exporters. Locally it uses the default console exporter, while production can stream traces to Langfuse for analysis, sampling every request by default.

### Storage and Memory

LibSQL storage underpins both workflow persistence and the agent memory layer. When running locally Mastra falls back to an in-memory database; in production it connects to Turso using the credentials described above.

## Troubleshooting

- **Missing credentials**: Mastra will throw runtime errors if required environment variables (OpenRouter, Langfuse, Turso) are absent in production mode. Double-check your `.env` file or deployment secrets.
- **Database connectivity**: Ensure the Turso auth token has the correct permissions and that your deployment can reach the LibSQL endpoint.
- **Observability**: If traces are not visible in Langfuse, confirm that `NODE_ENV` is set to `production` and that the keys/base URL are correct.

With the prerequisites satisfied and configuration in place, you can extend the template by adding new agents, workflows, and tools tailored to your use case while reusing the existing observability and deployment patterns.
