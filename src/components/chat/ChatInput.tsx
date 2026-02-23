"use client";

import { useState } from "react";
import { Send, Sparkles } from "lucide-react";

interface ChatInputProps {
    onSend?: (message: string) => void;
    disabled?: boolean;
}

export default function ChatInput({ onSend, disabled }: ChatInputProps) {
    const [message, setMessage] = useState("");

    const handleSend = () => {
        if (message.trim() && onSend) {
            onSend(message.trim());
            setMessage("");
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="flex items-end gap-2">
            <div className="flex-1 relative">
                <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message..."
                    className="input-field w-full resize-none min-h-[44px] max-h-[120px] pr-10"
                    rows={1}
                    disabled={disabled}
                />
                <div className="absolute right-3 bottom-3">
                    <Sparkles className="w-3.5 h-3.5 text-purple-primary/40" />
                </div>
            </div>
            <button
                onClick={handleSend}
                className="btn-purple-gradient p-2.5 rounded-lg flex-shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={!message.trim() || disabled}
            >
                <Send className="w-4 h-4" />
            </button>
        </div>
    );
}
