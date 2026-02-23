/**
 * Agentic loop using OpenRouter or Gemini with MCP tool calling.
 * Tool execution is routed through HTTP MCP with in-process fallback.
 */

import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { LLM_CONFIG, getSystemPrompt } from '@/config/llm';
import { MCP_TOOLS } from '@/lib/mcp/mcpTools';
import { executeMCPTool } from '@/lib/mcp/mcpExecutor';
import { executeMCPToolViaHttp } from '@/lib/mcp/mcpHttpClient';
import { getTenantStore } from '@/lib/tenant/tenantStore';

export interface AgentMessage {
    role: 'system' | 'user' | 'assistant' | 'tool';
    content: string | null;
    tool_calls?: any[];
    tool_call_id?: string;
    name?: string;
}

interface ToolCallResult {
    toolName: string;
    result: string;
    documentChanged: boolean;
}

interface AgentLoopResult {
    reply: string;
    toolCalls: ToolCallResult[];
    documentChanged: boolean;
    finalContent: string | null;
}

/**
 * Run the agentic loop. Routes to the configured LLM provider.
 */
export async function runAgentLoop(
    tenantId: string,
    userMessage: string,
    conversationHistory: AgentMessage[] = []
): Promise<AgentLoopResult> {
    try {
        if (LLM_CONFIG.provider === 'openrouter' && LLM_CONFIG.openrouter.apiKey) {
            return await runOpenAICompatibleLoop(tenantId, userMessage, conversationHistory, {
                baseURL: LLM_CONFIG.openrouter.baseURL,
                apiKey: LLM_CONFIG.openrouter.apiKey,
                model: LLM_CONFIG.openrouter.model,
                temperature: LLM_CONFIG.openrouter.temperature,
                maxTokens: LLM_CONFIG.openrouter.maxTokens,
                headers: LLM_CONFIG.openrouter.headers,
            });
        }

        // Gemini
        if (LLM_CONFIG.provider === 'gemini' && LLM_CONFIG.gemini.apiKey) {
            return await runGeminiLoop(tenantId, userMessage, conversationHistory);
        }

        return {
            reply: 'No LLM API key configured. Set OPENROUTER_API_KEY or GEMINI_API_KEY in .env.',
            toolCalls: [],
            documentChanged: false,
            finalContent: null,
        };
    } catch (error: any) {
        console.error('[AgentLoop] Error:', error.message || error);
        return {
            reply: `Sorry, I encountered an error: ${error.message || 'Unknown error'}. Please try again.`,
            toolCalls: [],
            documentChanged: false,
            finalContent: null,
        };
    }
}

// ─── OpenAI-compatible loop (OpenRouter) ───

interface OpenAIProviderConfig {
    baseURL: string;
    apiKey: string;
    model: string;
    temperature: number;
    maxTokens: number;
    headers: Record<string, string>;
}

async function runOpenAICompatibleLoop(
    tenantId: string,
    userMessage: string,
    conversationHistory: AgentMessage[],
    config: OpenAIProviderConfig
): Promise<AgentLoopResult> {
    const client = new OpenAI({
        baseURL: config.baseURL,
        apiKey: config.apiKey,
        defaultHeaders: config.headers,
    });

    const messages: any[] = [
        { role: 'system', content: getSystemPrompt(tenantId) },
        ...conversationHistory,
        { role: 'user', content: userMessage },
    ];

    const allToolCalls: ToolCallResult[] = [];
    let documentChanged = false;
    let maxIterations = 15;
    let readOnlyCallsMade = false; // Track if we only did read-only calls

    while (maxIterations-- > 0) {
        console.log(`[AgentLoop] Iteration ${15 - maxIterations}, messages: ${messages.length}`);

        const response = await client.chat.completions.create({
            model: config.model,
            messages,
            tools: MCP_TOOLS as any,
            tool_choice: 'auto',
            temperature: config.temperature,
            max_tokens: config.maxTokens,
        });

        const choice = response.choices[0];
        const msg = choice.message;

        console.log(`[AgentLoop] Response: tool_calls=${msg.tool_calls?.length || 0}, content=${msg.content?.substring(0, 100) || 'null'}`);

        if (!msg.tool_calls || msg.tool_calls.length === 0) {
            // Model wants to respond without more tool calls
            // NUDGE: If we only read the doc but never edited, push the model to actually edit
            if (readOnlyCallsMade && !documentChanged && maxIterations > 5) {
                console.log('[AgentLoop] NUDGE: Model read doc but never edited. Re-prompting.');
                messages.push({
                    role: 'user',
                    content: `You read the document but did not make any changes. Please perform the requested edits now using targeted editing tools (replace_text, insert_text, delete_lines, add_section, set_title, etc.). Do not just describe actions - call tools and apply the changes.`,
                });
                readOnlyCallsMade = false;
                continue;
            }

            return {
                reply: msg.content || 'Done.',
                toolCalls: allToolCalls,
                documentChanged,
                finalContent: documentChanged ? getTenantStore().get(tenantId).content : null,
            };
        }

        messages.push(msg);

        for (const toolCall of msg.tool_calls) {
            const toolName = toolCall.function.name;
            let args: Record<string, unknown> = {};
            try {
                args = JSON.parse(toolCall.function.arguments || '{}') as Record<string, unknown>;
            } catch (e) {
                console.error(`[MCP] Failed to parse args for ${toolName}:`, toolCall.function.arguments);
                args = {};
            }

            console.log(`[MCP] Executing tool: ${toolName}`, JSON.stringify(args).substring(0, 200));

            const result = await executeToolWithMCPTransport(toolName, normalizeToolArgs(args), tenantId);
            allToolCalls.push({ toolName, result: result.result, documentChanged: result.documentChanged });

            if (result.documentChanged) {
                documentChanged = true;
            } else if ([
                'get_document',
                'get_lines',
                'get_line_count',
                'get_word_count',
                'search_document',
                'list_files',
                'get_file_content',
                'workspace_list_directory',
                'workspace_read_file',
                'workspace_search_paths',
                'workspace_grep_content',
            ].includes(toolName)) {
                readOnlyCallsMade = true;
            }

            messages.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                content: result.result,
            });
        }
    }

    return {
        reply: 'Reached maximum tool call iterations. Changes have been applied.',
        toolCalls: allToolCalls,
        documentChanged,
        finalContent: documentChanged ? getTenantStore().get(tenantId).content : null,
    };
}

// ─── Gemini Loop ───

async function runGeminiLoop(
    tenantId: string,
    userMessage: string,
    conversationHistory: AgentMessage[]
): Promise<AgentLoopResult> {
    const genAI = new GoogleGenerativeAI(LLM_CONFIG.gemini.apiKey);

    const geminiTools = MCP_TOOLS.map(tool => ({
        name: tool.function.name,
        description: tool.function.description,
        parameters: {
            type: 'OBJECT' as const,
            properties: Object.fromEntries(
                Object.entries(tool.function.parameters.properties).map(([k, v]) => [k, {
                    type: 'STRING' as const,
                    description: v.description,
                }])
            ),
            required: tool.function.parameters.required,
        },
    }));

    const model = genAI.getGenerativeModel({
        model: LLM_CONFIG.gemini.model,
        tools: [{ functionDeclarations: geminiTools }] as any,
        systemInstruction: getSystemPrompt(tenantId),
    });

    const geminiHistory: any[] = conversationHistory
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .map(m => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content || '' }],
        }));

    const chat = model.startChat({ history: geminiHistory });

    const allToolCalls: ToolCallResult[] = [];
    let documentChanged = false;
    let maxIterations = 15;

    let response = await chat.sendMessage(userMessage);
    let candidate = response.response.candidates?.[0];

    while (maxIterations-- > 0 && candidate) {
        const parts = candidate.content?.parts || [];
        const functionCalls = parts.filter((p: any) => p.functionCall);
        const textParts = parts.filter((p: any) => p.text);

        if (functionCalls.length === 0) {
            const text = textParts.map((p: any) => p.text).join('\n');
            return {
                reply: text || 'Done.',
                toolCalls: allToolCalls,
                documentChanged,
                finalContent: documentChanged ? getTenantStore().get(tenantId).content : null,
            };
        }

        const functionResponses: any[] = [];
        for (const part of functionCalls) {
            const fc = (part as any).functionCall;
            const toolName = fc.name;
            const args = (fc.args || {}) as Record<string, unknown>;

            console.log(`[MCP/Gemini] Executing tool: ${toolName}`, args);

            const result = await executeToolWithMCPTransport(toolName, normalizeToolArgs(args), tenantId);
            allToolCalls.push({ toolName, result: result.result, documentChanged: result.documentChanged });
            if (result.documentChanged) documentChanged = true;

            functionResponses.push({
                functionResponse: {
                    name: toolName,
                    response: { result: result.result },
                },
            });
        }

        response = await chat.sendMessage(functionResponses);
        candidate = response.response.candidates?.[0];
    }

    return {
        reply: 'Reached maximum tool call iterations.',
        toolCalls: allToolCalls,
        documentChanged,
        finalContent: documentChanged ? getTenantStore().get(tenantId).content : null,
    };
}

async function executeToolWithMCPTransport(
    toolName: string,
    args: Record<string, string>,
    tenantId: string
) {
    try {
        return await executeMCPToolViaHttp(toolName, args, tenantId);
    } catch (error) {
        console.warn(`[MCP] HTTP transport failed for ${toolName}, falling back to in-process executor.`, error);
        return executeMCPTool(toolName, args, tenantId);
    }
}

function normalizeToolArgs(args: Record<string, unknown>): Record<string, string> {
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(args)) {
        if (value === null || value === undefined) continue;
        if (typeof value === 'string') {
            normalized[key] = value;
            continue;
        }
        if (typeof value === 'number' || typeof value === 'boolean') {
            normalized[key] = String(value);
            continue;
        }
        normalized[key] = JSON.stringify(value);
    }
    return normalized;
}

