# ResolveHub — AI-Powered Customer Complaint & Support Management Platform

**Tagline:** *Every complaint deserves a resolution.*

ResolveHub is a centralized SaaS platform for tracking customer complaints, routing work to support teams, enforcing SLA deadlines, monitoring agent workloads, and integrating natively with **Claude via Model Context Protocol (MCP)** over Streamable HTTP.

---

## Architecture

```
ResolveHub/
├── frontend/     # React + Vite + Tailwind CSS + Recharts SaaS Dashboard
├── backend/      # Node.js + Express + Mongoose (MongoDB Atlas / Local)
├── mcp-server/   # TypeScript MCP Server (Streamable HTTP Transport)
└── docs/         # Claude MCP setup, deployment guide, and 5-min business pitch
```

- **Claude** handles natural-language understanding and structured tool invocation.
- **ResolveHub MCP Server** validates inputs with Zod, enforces confirmation on destructive transitions, and calls the ResolveHub REST API.
- **ResolveHub Backend & MongoDB** serves as the source of truth for complaints, support agents, SLA deadlines, and audit logs.
- **ResolveHub Web App** gives support managers and agents full CRUD, SLA timers, workload balancing, and Recharts analytics.

---

## Quick Start (Local Development)

### 1. Backend API (`http://localhost:5000`)
```bash
cd ResolveHub/backend
cp .env.example .env
npm install
npm run seed      # Seeds 5 support agents & 10 realistic complaints
npm run dev
```

### 2. MCP Server (`http://localhost:4000/mcp`)
```bash
cd ResolveHub/mcp-server
cp .env.example .env
npm install
npm run build
npm start         # Or: npm run dev
```

### 3. Frontend Dashboard (`http://localhost:5173`)
```bash
cd ResolveHub/frontend
npm install
npm run dev
```

### 4. Demo Sign-In Credentials
| Role | Username | Email | Password |
|---|---|---|---|
| Admin | `nithin.admin` | `admin@resolvehub.io` | `Resolve#2026` |
| Team Lead | `priya.fin` | `priya.sharma@resolvehub.io` | `Finance@4821` |
| Agent | `arjun.tech` | `arjun.mehta@resolvehub.io` | `TechSup!9042` |

---

## The 8 MCP Tools

| Tool | Purpose | Validation & Safety |
|---|---|---|
| `create_complaint` | Register a new complaint | Zod schema + priority-based or custom SLA deadline |
| `get_complaints` | Search & filter complaints | Supports status, priority, team, overdueOnly, keyword |
| `get_complaint_by_id` | View full ticket details | Accepts MongoDB ID or ticket code (e.g. `CMP-1001`) |
| `update_complaint` | Edit complaint details | Updates fields, SLA deadline, and appends audit log |
| `assign_complaint` | Assign a support agent | Resolves agent by ID, code (`AGT-101`), or name + capacity warning |
| `update_complaint_status` | Transition ticket status | Requires `confirm: true` to close an unresolved complaint |
| `create_agent` | Register a support agent | Validates unique email, team, role, and ticket capacity |
| `get_support_analytics` | Retrieve support KPIs | Resolution rates, SLA compliance, trends, agent metrics |

---

## Documentation
- [Claude + MCP Setup Guide](docs/claude-mcp-setup.md)
- [Production Deployment Guide (Vercel + Render + MongoDB Atlas)](docs/deployment-guide.md)
- [5-Minute Business Pitch Script](docs/business-pitch.md)
