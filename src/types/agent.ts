// Agent Types for Vibe Docs

export interface AgentState {
    isActive: boolean;
    currentTask: string;
    taskDescription: string;
    progress: number;
    status: 'idle' | 'thinking' | 'executing' | 'completed' | 'error';
}

export interface ToolCallInfo {
    toolName: string;
    result: string;
    documentChanged: boolean;
}

export interface ChatMessage {
    id: string;
    type: 'user' | 'agent';
    content: string;
    timestamp: Date;
    status?: 'completed' | 'in-progress' | 'error';
    toolCalls?: ToolCallInfo[];
    documentChanged?: boolean;
}

export interface ConversationMessage {
    role: 'system' | 'user' | 'assistant' | 'tool';
    content: string | null;
}
