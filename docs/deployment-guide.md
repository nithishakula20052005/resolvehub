# ResolveHub Production Deployment Guide (MongoDB Atlas + Render + Vercel)

## 1. Database — MongoDB Atlas
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access from Render (`0.0.0.0/0` or Render outbound IPs).
3. Copy your connection string:
   `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/resolvehub?retryWrites=true&w=majority`
4. Seed initial demo data from your local machine:
   ```bash
   MONGODB_URI="mongodb+srv://..." npm --prefix ResolveHub/backend run seed
   ```

---

## 2. Backend API — Render Web Service
- **Root Directory:** `ResolveHub/backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment Variables:**
  - `PORT=5000` (or Render default)
  - `MONGODB_URI=<Atlas URI>`
  - `CORS_ORIGIN=https://your-resolvehub.vercel.app`
  - `API_KEY=<generate-strong-secret-optional>`

Verify deployment: `GET https://your-resolvehub-api.onrender.com/health`

---

## 3. MCP Server — Render Web Service (Streamable HTTP)
- **Root Directory:** `ResolveHub/mcp-server`
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment Variables:**
  - `RESOLVEHUB_API_URL=https://your-resolvehub-api.onrender.com`
  - `RESOLVEHUB_API_KEY=<same API_KEY if enabled on backend>`
  - `MCP_AUTH_TOKEN=<optional bearer token for Claude connector>`
  - `CORS_ORIGIN=*`

Verify deployment: `GET https://your-resolvehub-mcp.onrender.com/health`
MCP Endpoint: `https://your-resolvehub-mcp.onrender.com/mcp`

---

## 4. Frontend Dashboard — Vercel
- **Root Directory:** `ResolveHub/frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:**
  - `VITE_API_URL=https://your-resolvehub-api.onrender.com`
  - `VITE_MCP_URL=https://your-resolvehub-mcp.onrender.com/mcp`
- Add `vercel.json` rewrite if using SPA client-side routing (already included in `frontend/vercel.json`).
