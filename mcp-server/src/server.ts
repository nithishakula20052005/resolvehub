import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { ResolveHubClient } from './apiClient.js';
import { registerResolveHubTools } from './tools.js';

dotenv.config();

const PORT = Number.parseInt(process.env.PORT || '4000', 10);
const MCP_AUTH_TOKEN = process.env.MCP_AUTH_TOKEN?.trim();

function createResolveHubMcpServer() {
  const server = new McpServer(
    {
      name: 'resolvehub-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        logging: {},
      },
    }
  );

  const apiClient = new ResolveHubClient();
  registerResolveHubTools(server, apiClient);
  return server;
}

function verifyBearerToken(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (!MCP_AUTH_TOKEN) {
    return next();
  }
  const auth = req.headers.authorization || '';
  if (auth !== `Bearer ${MCP_AUTH_TOKEN}`) {
    return res.status(401).json({
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: 'Unauthorized: invalid or missing Bearer token',
      },
      id: null,
    });
  }
  return next();
}

const app = express();
app.use(
  cors({
    origin: process.env.CORS_ORIGIN === '*' ? true : process.env.CORS_ORIGIN || true,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Mcp-Session-Id',
      'Last-Event-ID',
      'Accept',
    ],
    exposedHeaders: ['Mcp-Session-Id'],
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/', (_req, res) => {
  res.json({
    success: true,
    name: 'ResolveHub MCP Server',
    transport: 'Streamable HTTP (stateless)',
    mcpEndpoint: '/mcp',
    healthEndpoint: '/health',
    tools: [
      'create_complaint',
      'get_complaints',
      'get_complaint_by_id',
      'update_complaint',
      'assign_complaint',
      'update_complaint_status',
      'create_agent',
      'get_support_analytics',
    ],
  });
});

app.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'ResolveHub MCP Server',
    transport: 'streamable-http-stateless',
    endpoint: '/mcp',
    toolsCount: 8,
    backendApiUrl: process.env.RESOLVEHUB_API_URL || 'http://localhost:5000',
    timestamp: new Date().toISOString(),
  });
});

// Stateless Streamable HTTP POST handler (survives server restarts & free-tier sleep cleanly)
app.post('/mcp', verifyBearerToken, async (req, res) => {
  const mcpServer = createResolveHubMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    mcpServer.close().catch(() => {});
  });

  try {
    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[ResolveHub MCP] Error handling POST /mcp:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      });
    }
  }
});

// Browser-friendly status on GET /mcp, 405 JSON-RPC for stateless SSE probes per MCP spec
app.get('/mcp', verifyBearerToken, (req, res) => {
  if (req.headers.accept?.includes('text/html')) {
    res.status(200).json({
      success: true,
      service: 'ResolveHub MCP Server (Streamable HTTP)',
      message: 'Connect an MCP client (Claude Desktop, Claude Web, or mcp-remote) to this /mcp endpoint via POST.',
      health: '/health',
    });
    return;
  }
  res.status(405).json({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Method not allowed.',
    },
    id: null,
  });
});

app.delete('/mcp', verifyBearerToken, (_req, res) => {
  res.status(405).json({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Method not allowed.',
    },
    id: null,
  });
});

app.listen(PORT, () => {
  console.log(
    `[ResolveHub MCP] Stateless Streamable HTTP server listening on http://localhost:${PORT}/mcp`
  );
});
