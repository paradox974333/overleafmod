import { NextRequest, NextResponse } from 'next/server';
import { MCP_TOOLS } from '@/lib/mcp/mcpTools';
import { executeMCPTool } from '@/lib/mcp/mcpExecutor';
import { extractTenantId } from '@/lib/tenant/tenantMiddleware';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type JsonRpcId = string | number | null;

interface JsonRpcRequest {
    jsonrpc?: string;
    id?: JsonRpcId;
    method?: string;
    params?: Record<string, unknown>;
}

const MCP_SERVER_INFO = {
    name: 'neuragent-mcp-http',
    version: '1.0.0',
};

const MCP_PROTOCOL_VERSION = '2024-11-05';

export async function GET() {
    return NextResponse.json({
        name: MCP_SERVER_INFO.name,
        version: MCP_SERVER_INFO.version,
        protocolVersion: MCP_PROTOCOL_VERSION,
        endpoint: '/api/mcp',
        methods: ['initialize', 'tools/list', 'tools/call'],
    });
}

export async function POST(request: NextRequest) {
    let rpcRequest: JsonRpcRequest;

    try {
        rpcRequest = await request.json();
    } catch {
        return rpcError(null, -32700, 'Parse error: invalid JSON.');
    }

    const id = rpcRequest.id ?? null;
    if (rpcRequest.jsonrpc !== '2.0' || typeof rpcRequest.method !== 'string') {
        return rpcError(id, -32600, 'Invalid request. Expected JSON-RPC 2.0.');
    }

    try {
        switch (rpcRequest.method) {
            case 'initialize':
                return rpcResult(id, {
                    protocolVersion: MCP_PROTOCOL_VERSION,
                    capabilities: {
                        tools: {
                            listChanged: false,
                        },
                    },
                    serverInfo: MCP_SERVER_INFO,
                });

            case 'tools/list':
                return rpcResult(id, {
                    tools: MCP_TOOLS.map(tool => ({
                        name: tool.function.name,
                        description: tool.function.description,
                        inputSchema: tool.function.parameters,
                    })),
                });

            case 'tools/call': {
                const params = isRecord(rpcRequest.params) ? rpcRequest.params : {};
                const toolName = typeof params.name === 'string' ? params.name : '';
                if (!toolName) {
                    return rpcError(id, -32602, 'Invalid params: tools/call requires params.name.');
                }

                const rawArgs = isRecord(params.arguments) ? params.arguments : {};
                const args = normalizeArguments(rawArgs);
                const tenantId = request.headers.get('x-tenant-id') || extractTenantId(request);

                const toolResult = await executeMCPTool(toolName, args, tenantId);
                return rpcResult(id, {
                    content: [
                        {
                            type: 'text',
                            text: toolResult.result,
                        },
                    ],
                    isError: !toolResult.success,
                    _meta: {
                        success: toolResult.success,
                        documentChanged: toolResult.documentChanged,
                    },
                });
            }

            default:
                return rpcError(id, -32601, `Method not found: ${rpcRequest.method}`);
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return rpcError(id, -32000, `Internal MCP error: ${message}`);
    }
}

function rpcResult(id: JsonRpcId, result: unknown) {
    return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result,
    });
}

function rpcError(id: JsonRpcId, code: number, message: string) {
    return NextResponse.json({
        jsonrpc: '2.0',
        id,
        error: { code, message },
    });
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeArguments(input: Record<string, unknown>): Record<string, string> {
    const args: Record<string, string> = {};
    for (const [key, value] of Object.entries(input)) {
        if (value === null || value === undefined) continue;
        if (typeof value === 'string') {
            args[key] = value;
            continue;
        }
        if (typeof value === 'number' || typeof value === 'boolean') {
            args[key] = String(value);
            continue;
        }
        args[key] = JSON.stringify(value);
    }
    return args;
}
