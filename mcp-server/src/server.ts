import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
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

// Session store for stateful Streamable HTTP connections
const transports = new Map<string, StreamableHTTPServerTransport>();

app.get('/', (_req, res) => {
  res.json({
    success: true,
    name: 'ResolveHub MCP Server',
    transport: 'Streamable HTTP',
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
    transport: 'streamable-http',
    endpoint: '/mcp',
    toolsCount: 8,
    activeSessions: transports.size,
    backendApiUrl: process.env.RESOLVEHUB_API_URL || 'http://localhost:5000',
    timestamp: new Date().toISOString(),
  });
});

// Streamable HTTP POST handler (client -> server JSON-RPC)
app.post('/mcp', verifyBearerToken, async (req, res) => {
  try {
    const sessionId = req.headers['mcp-session-id'] as string | undefined;

    if (sessionId && transports.has(sessionId)) {
      const transport = transports.get(sessionId)!;
      await transport.handleRequest(req, res, req.body);
      return;
    }

    if (!sessionId && isInitializeRequest(req.body)) {
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (newSessionId) => {
          transports.set(newSessionId, transport);
        },
      });

      transport.onclose = () => {
        if (transport.sessionId) {
          transports.delete(transport.sessionId);
        }
      };

      const mcpServer = createResolveHubMcpServer();
      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, req.body);
      return;
    }

    // Also support stateless one-off calls if no session header & not initialize?
    // Wait: per MCP Streamable HTTP spec, non-initialize requests without a valid session ID return 400.
    res.status(400).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Bad Request: missing or invalid mcp-session-id header',
      },
      id: null,
    });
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

// Streamable HTTP GET handler (SSE stream for server-initiated notifications)
app.get('/mcp', verifyBearerToken, async (req, res) => {
  const sessionId = req.headers['mcp-session-id'] as string | undefined;
  if (!sessionId && req.headers.accept?.includes('text/html')) {
    res.status(200).json({
      success: true,
      service: 'ResolveHub MCP Server (Streamable HTTP)',
      message: 'Connect an MCP client (Claude Desktop, Claude Web, or mcp-remote) to this /mcp endpoint via POST.',
      health: '/health',
    });
    return;
  }
  if (!sessionId || !transports.has(sessionId)) {
    res.status(400).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Invalid or missing mcp-session-id header',
      },
      id: null,
    });
    return;
  }

  const transport = transports.get(sessionId)!;
  await transport.handleRequest(req, res);
});

// Streamable HTTP DELETE handler (explicit session termination)
app.delete('/mcp', verifyBearerToken, async (req, res) => {
  const sessionId = req.headers['mcp-session-id'] as string | undefined;
  if (!sessionId || !transports.has(sessionId)) {
    res.status(400).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Invalid or missing mcp-session-id header',
      },
      id: null,
    });
    return;
  }

  const transport = transports.get(sessionId)!;
  await transport.handleRequest(req, res);
});

app.listen(PORT, () => {
  console.log(
    `[ResolveHub MCP] Streamable HTTP server listening on http://localhost:${PORT}/mcp`
  );
});
