"use client";

import { useState, useEffect, useRef } from "react";
import ChatInput from "@/components/chat/ChatInput";
import { useEditor } from "@/contexts/EditorContext";
import {
    FileText,
    Type,
    ListOrdered,
    Palette,
    CheckCircle2,
    Wrench,
} from "lucide-react";
import { ChatMessage as ChatMessageType, ToolCallInfo } from "@/types/agent";

export default function RightPanel() {
    const { setLatexContent } = useEditor();
    const [messages, setMessages] = useState<ChatMessageType[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Fetch initial document on mount
    useEffect(() => {
        fetchDocument();
    }, []);

    const fetchDocument = async () => {
        try {
            const res = await fetch("/api/agent/chat");
            const data = await res.json();
            if (data.success && data.document) {
                setLatexContent(data.document);
            }
        } catch (err) {
            console.error("Failed to fetch document:", err);
        }
    };

    // Auto-scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const sampleQuestions = [
        {
            icon: FileText,
            text: "Make the title bold and increase font size to 18pt",
            color: "text-purple-primary",
        },
        {
            icon: Type,
            text: "Change all headings to Arial font",
            color: "text-blue-400",
        },
        {
            icon: ListOrdered,
            text: "Add a numbered list with 3 items about project goals",
            color: "text-blue-400",
        },
        {
            icon: Palette,
            text: "Apply professional formatting to the entire document with proper spacing and alignment",
            color: "text-green-primary",
        },
    ];

    const handleSendMessage = async (message: string) => {
        const userMessage: ChatMessageType = {
            id: `user_${Date.now()}`,
            type: "user",
            content: message,
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMessage]);
        setIsLoading(true);

        try {
            const response = await fetch("/api/agent/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message }),
            });

            const data = await response.json();

            if (data.success) {
                const agentMessage: ChatMessageType = {
                    ...data.message,
                    timestamp: new Date(data.message.timestamp),
                };
                setMessages((prev) => [...prev, agentMessage]);

                if (data.document) {
                    setLatexContent(data.document);
                }
            } else {
                const errorMessage: ChatMessageType = {
                    id: `error_${Date.now()}`,
                    type: "agent",
                    content: `Error: ${data.error || "Failed to process message"}`,
                    timestamp: new Date(),
                    status: "error",
                };
                setMessages((prev) => [...prev, errorMessage]);
            }
        } catch (error) {
            console.error("Failed to send message:", error);
            const errorMessage: ChatMessageType = {
                id: `error_${Date.now()}`,
                type: "agent",
                content: "Sorry, I encountered an error. Please try again.",
                timestamp: new Date(),
                status: "error",
            };
            setMessages((prev) => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    const isEmpty = messages.length === 0 && !isLoading;

    return (
        <div className="w-[400px] bg-background-primary flex flex-col flex-shrink-0 border-l border-panel-border">
            {/* Messages / Empty State */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {isEmpty ? (
                    <div className="flex flex-col items-center justify-center h-full px-6 pb-6">
                        {/* Wave emoji */}
                        <div className="text-5xl mb-4">👋</div>
                        <p className="text-sm text-text-secondary mb-8">
                            To get started, you can try asking one of these:
                        </p>

                        {/* Card-style sample questions — matching screenshot */}
                        <div className="w-full space-y-3">
                            {sampleQuestions.map((q, i) => {
                                const Icon = q.icon;
                                return (
                                    <button
                                        key={i}
                                        onClick={() => handleSendMessage(q.text)}
                                        className="w-full flex items-start gap-4 p-4 rounded-xl bg-background-secondary border border-panel-border hover:border-panel-hover hover:bg-background-tertiary transition-all duration-200 text-left group"
                                    >
                                        <Icon
                                            className={`w-5 h-5 flex-shrink-0 mt-0.5 ${q.color}`}
                                        />
                                        <span className="text-sm text-text-secondary group-hover:text-text-primary transition-colors leading-relaxed">
                                            {q.text}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="p-4 space-y-4">
                        {messages.map((msg) => (
                            <div key={msg.id}>
                                {msg.type === "user" ? (
                                    <div className="flex justify-end">
                                        <div className="max-w-[85%] p-3 rounded-xl rounded-tr-sm bg-purple-primary/20 border border-purple-primary/30">
                                            <p className="text-sm text-text-primary">{msg.content}</p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {/* Tool Calls */}
                                        {msg.toolCalls && msg.toolCalls.length > 0 && (
                                            <div className="space-y-1.5">
                                                {msg.toolCalls.map((tc: ToolCallInfo, i: number) => (
                                                    <div
                                                        key={i}
                                                        className="flex items-center gap-2 p-2 rounded-lg bg-background-secondary border border-panel-border text-xs"
                                                    >
                                                        <Wrench className="w-3 h-3 text-purple-primary flex-shrink-0" />
                                                        <span className="text-purple-secondary font-mono">
                                                            {tc.toolName}
                                                        </span>
                                                        {tc.documentChanged && (
                                                            <CheckCircle2 className="w-3 h-3 text-green-primary ml-auto" />
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Agent Response */}
                                        <div className="max-w-[95%] p-3 rounded-xl rounded-tl-sm bg-background-secondary border border-panel-border">
                                            <p className="text-sm text-text-secondary whitespace-pre-wrap">
                                                {msg.content}
                                            </p>
                                        </div>

                                        {msg.documentChanged && (
                                            <div className="flex items-center gap-1.5 text-xs text-green-primary pl-1">
                                                <CheckCircle2 className="w-3 h-3" />
                                                <span>Document updated</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}

                        {isLoading && (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-background-secondary border border-panel-border">
                                <div className="flex gap-1">
                                    <div className="w-2 h-2 bg-purple-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                    <div className="w-2 h-2 bg-purple-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                    <div className="w-2 h-2 bg-purple-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                </div>
                                <span className="text-xs text-text-tertiary">AI is editing your document...</span>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>

            {/* Chat Input */}
            <div className="p-3 border-t border-panel-border bg-background-secondary">
                <ChatInput onSend={handleSendMessage} disabled={isLoading} />
            </div>
        </div>
    );
}
