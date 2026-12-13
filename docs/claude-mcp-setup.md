# Connecting Claude to ResolveHub (MCP Streamable HTTP)

ResolveHub implements the official **Model Context Protocol (MCP) TypeScript SDK v1** using **Streamable HTTP transport** at `/mcp`.

---

## 1. Start the ResolveHub Services

1. Start MongoDB (local `mongod` or MongoDB Atlas URI in `backend/.env`).
2. Start the Backend API:
   ```bash
   cd ResolveHub/backend
   npm run dev
   ```
3. Start the MCP Server:
   ```bash
   cd ResolveHub/mcp-server
   npm run dev
   ```
   Verify health at `http://localhost:4000/health`.

---

## 2. Connect via Claude Desktop

Open your Claude Desktop configuration file:
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`
- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`

Add the `resolvehub` MCP server (using `mcp-remote` for local or hosted Streamable HTTP):

```json
{
  "mcpServers": {
    "resolvehub": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://localhost:4000/mcp"]
    }
  }
}
```

For a **deployed Render MCP server**, replace the URL with your HTTPS endpoint:
```json
{
  "mcpServers": {
    "resolvehub": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://your-resolvehub-mcp.onrender.com/mcp"]
    }
  }
}
```

Restart Claude Desktop and look for the tools icon showing the 8 ResolveHub tools.

---

## 3. Connect via Claude Web / Claude Code (Native Streamable HTTP)

In Claude's remote MCP connector settings or `.mcp.json`:

```json
{
  "mcpServers": {
    "resolvehub": {
      "type": "http",
      "url": "https://your-resolvehub-mcp.onrender.com/mcp"
    }
  }
}
```

If you set `MCP_AUTH_TOKEN` in `mcp-server/.env`, include:
```json
"headers": {
  "Authorization": "Bearer YOUR_MCP_AUTH_TOKEN"
}
```

---

## 4. Demo Conversation Flow

1. **Intake via Claude:**
   > "Create a high-priority complaint for customer Rahul. The payment was deducted twice, but the order was not placed. Assign it to the Finance Support team and set a resolution deadline of 24 hours."
   - Claude calls `create_complaint` with `priority: "high"`, `team: "Finance Support"`, `deadlineHours: 24`, `channel: "claude_mcp"`.

2. **Triage & Assignment:**
   > "Assign Rahul's complaint to Priya Sharma."
   - Claude calls `assign_complaint` (`agentName: "Priya Sharma"`).

3. **Human-in-the-Loop Operations:**
   - Open ResolveHub Dashboard (`http://localhost:5173`), view the new complaint in **Complaints**, inspect its live SLA countdown, edit notes, or reassign.

4. **Executive Report:**
   > "Give me an executive support report with overdue complaints and agent SLA compliance."
   - Claude calls `get_complaints` (`overdueOnly: true`) and `get_support_analytics`.
