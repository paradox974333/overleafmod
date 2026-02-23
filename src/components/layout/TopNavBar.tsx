"use client";

import { Sparkles, FileText } from "lucide-react";

export default function TopNavBar() {
    return (
        <div className="h-10 bg-background-primary border-b border-panel-border flex items-center justify-between px-4">
            {/* Left — Branding */}
            <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-gradient-to-br from-purple-primary to-purple-secondary flex items-center justify-center">
                        <Sparkles className="w-3.5 h-3.5 text-white" />
                    </div>
                    <span className="text-sm font-bold text-text-primary tracking-wide">VibeDocx</span>
                </div>
                <div className="w-px h-5 bg-panel-border" />
                <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-text-tertiary" />
                    <span className="text-xs text-text-secondary font-mono">main.tex</span>
                </div>
            </div>

            {/* Right — Status */}
            <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1 bg-background-secondary rounded border border-panel-border">
                    <div className="w-2 h-2 rounded-full bg-green-primary animate-pulse" />
                    <span className="text-xs text-text-secondary">Connected</span>
                </div>
            </div>
        </div>
    );
}
