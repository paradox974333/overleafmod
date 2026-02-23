interface MCPToolCallResult {
    success: boolean;
    result: string;
    documentChanged: boolean;
}

interface JsonRpcResponse {
    result?: unknown;
    error?: {
        code?: number;
        message?: string;
    };
}

const DEFAULT_MCP_TIMEOUT_MS = 120_000;

export async function executeMCPToolViaHttp(
    toolName: string,
    args: Record<string, string>,
    tenantId: string
): Promise<MCPToolCallResult> {
    const endpoint = resolveMcpEndpoint();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DEFAULT_MCP_TIMEOUT_MS);

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-tenant-id': tenantId,
            },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: `tool-${Date.now()}`,
                method: 'tools/call',
                params: {
                    name: toolName,
                    arguments: args,
                },
            }),
            signal: controller.signal,
            cache: 'no-store',
        });

        if (!response.ok) {
            throw new Error(`MCP HTTP ${response.status}: ${response.statusText}`);
        }

        const payload = (await response.json()) as JsonRpcResponse;
        if (payload.error) {
            throw new Error(payload.error.message || 'Unknown MCP error');
        }

        const resultPayload = isRecord(payload.result) ? payload.result : {};
        const isError = Boolean(resultPayload.isError);
        const meta = isRecord(resultPayload._meta) ? resultPayload._meta : {};
        const documentChanged = Boolean(meta.documentChanged);
        const text = extractTextContent(resultPayload.content);

        return {
            success: !isError,
            result: text || (isError ? 'Tool execution failed.' : 'Tool execution completed.'),
            documentChanged,
        };
    } finally {
        clearTimeout(timeout);
    }
}

function resolveMcpEndpoint(): string {
    const explicit = (process.env.MCP_SERVER_URL || '').trim();
    if (explicit) {
        return explicit.endsWith('/api/mcp') ? explicit : `${explicit.replace(/\/$/, '')}/api/mcp`;
    }

    const base = (
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.APP_INTERNAL_URL ||
        `http://127.0.0.1:${process.env.PORT || '3000'}`
    ).replace(/\/$/, '');

    return `${base}/api/mcp`;
}

function extractTextContent(content: unknown): string {
    if (!Array.isArray(content)) return '';
    for (const item of content) {
        if (isRecord(item) && item.type === 'text' && typeof item.text === 'string') {
            return item.text;
        }
    }
    return '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
