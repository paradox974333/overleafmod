import { NextRequest, NextResponse } from 'next/server';
import { runAgentLoop, AgentMessage } from '@/lib/agent/agentLoop';
import { extractTenantId, getTenantCookieName } from '@/lib/tenant/tenantMiddleware';
import { getTenantStore } from '@/lib/tenant/tenantStore';
import { emitDocumentUpdate } from '@/lib/socket/socketServer';

// Store conversation history per tenant (in-memory)
const conversationHistories = new Map<string, AgentMessage[]>();

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { message } = body;

        if (!message) {
            return NextResponse.json({ error: 'Message is required' }, { status: 400 });
        }

        const tenantId = extractTenantId(request);
        const history = conversationHistories.get(tenantId) || [];

        // Run the agentic loop
        const result = await runAgentLoop(tenantId, message, history);

        // Update conversation history (keep last 20 messages)
        history.push({ role: 'user', content: message });
        history.push({ role: 'assistant', content: result.reply });
        if (history.length > 40) {
            conversationHistories.set(tenantId, history.slice(-20));
        } else {
            conversationHistories.set(tenantId, history);
        }

        // Emit real-time update via WebSocket if document changed
        if (result.documentChanged && result.finalContent) {
            emitDocumentUpdate(tenantId, result.finalContent);
        }

        const response = NextResponse.json({
            success: true,
            message: {
                id: `msg_${Date.now()}`,
                type: 'agent',
                content: result.reply,
                timestamp: new Date(),
                status: 'completed',
                toolCalls: result.toolCalls,
                documentChanged: result.documentChanged,
            },
            document: result.documentChanged ? result.finalContent : undefined,
        });

        if (!request.cookies.get(getTenantCookieName())) {
            response.cookies.set(getTenantCookieName(), tenantId, {
                httpOnly: false,
                maxAge: 60 * 60 * 24,
                path: '/',
                sameSite: 'lax',
            });
        }

        return response;
    } catch (error) {
        console.error('Chat API error:', error);
        return NextResponse.json(
            { error: 'Failed to process message', details: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}

export async function GET(request: NextRequest) {
    try {
        const tenantId = extractTenantId(request);
        const store = getTenantStore();
        const doc = store.get(tenantId);

        const response = NextResponse.json({
            success: true,
            document: doc.content,
            files: Object.keys(doc.files),
            activeFile: doc.activeFile,
        });

        if (!request.cookies.get(getTenantCookieName())) {
            response.cookies.set(getTenantCookieName(), tenantId, {
                httpOnly: false,
                maxAge: 60 * 60 * 24,
                path: '/',
                sameSite: 'lax',
            });
        }

        return response;
    } catch (error) {
        console.error('Get document error:', error);
        return NextResponse.json({ error: 'Failed to get document' }, { status: 500 });
    }
}
