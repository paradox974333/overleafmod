"use client";

import { useEditor } from '@/contexts/EditorContext';
import {
    FileText,
    PlusCircle,
    Table,
    Sigma,
    List,
    ListOrdered,
    Image,
    BookOpen,
    Quote,
    Package,
    Loader2,
} from 'lucide-react';
import { useState } from 'react';

export default function LatexToolbar() {
    const { isCompiling, compileErrors, editorViewRef } = useEditor();
    const [showSnippets, setShowSnippets] = useState(false);

    const insertSnippets = [
        { icon: BookOpen, label: 'Section', snippet: '\\section{Section Title}\n\n' },
        { icon: BookOpen, label: 'Subsection', snippet: '\\subsection{Subsection Title}\n\n' },
        { icon: Sigma, label: 'Equation', snippet: '\\begin{equation}\n  E = mc^2\n\\end{equation}\n' },
        { icon: Table, label: 'Table', snippet: '\\begin{table}[htbp]\n  \\centering\n  \\caption{Table Caption}\n  \\begin{tabular}{|c|c|c|}\n    \\hline\n    A & B & C \\\\\\\\\n    \\hline\n    1 & 2 & 3 \\\\\\\\\n    \\hline\n  \\end{tabular}\n\\end{table}\n' },
        { icon: Image, label: 'Figure', snippet: '\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=0.8\\textwidth]{image.png}\n  \\caption{Figure Caption}\n  \\label{fig:label}\n\\end{figure}\n' },
        { icon: List, label: 'Bullet List', snippet: '\\begin{itemize}\n  \\item First item\n  \\item Second item\n\\end{itemize}\n' },
        { icon: ListOrdered, label: 'Numbered List', snippet: '\\begin{enumerate}\n  \\item First step\n  \\item Second step\n\\end{enumerate}\n' },
        { icon: Quote, label: 'Abstract', snippet: '\\begin{abstract}\nYour abstract text here.\n\\end{abstract}\n' },
        { icon: Package, label: 'Package', snippet: '\\usepackage{}\n' },
    ];

    const handleInsertSnippet = (snippet: string) => {
        const view = editorViewRef.current;
        if (view) {
            const pos = view.state.selection.main.head;
            view.dispatch({
                changes: { from: pos, insert: snippet },
                selection: { anchor: pos + snippet.length },
            });
            view.focus();
        } else {
            navigator.clipboard.writeText(snippet);
        }
        setShowSnippets(false);
    };

    return (
        <div className="flex items-center gap-1 px-3 py-2 overflow-x-auto">
            {/* File Info */}
            <div className="flex items-center gap-2 px-2 py-1 rounded bg-panel-hover mr-2">
                <FileText className="w-3.5 h-3.5 text-purple-primary" />
                <span className="text-xs text-text-secondary font-mono">main.tex</span>
            </div>

            <div className="w-px h-5 bg-panel-border mx-1" />

            {/* Compile Status */}
            <div className="flex items-center gap-2 px-2">
                {isCompiling ? (
                    <div className="flex items-center gap-1.5 text-status-warning">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span className="text-xs">Compiling...</span>
                    </div>
                ) : compileErrors.length > 0 ? (
                    <div className="flex items-center gap-1.5 text-status-error">
                        <div className="w-2 h-2 rounded-full bg-status-error" />
                        <span className="text-xs">{compileErrors.length} error(s)</span>
                    </div>
                ) : (
                    <div className="flex items-center gap-1.5 text-green-primary">
                        <div className="w-2 h-2 rounded-full bg-green-primary" />
                        <span className="text-xs">Compiled</span>
                    </div>
                )}
            </div>

            <div className="w-px h-5 bg-panel-border mx-1" />

            {/* Insert Snippets Dropdown */}
            <div className="relative">
                <button
                    onClick={() => setShowSnippets(!showSnippets)}
                    className="flex items-center gap-1.5 px-2 py-1 text-xs text-text-secondary hover:text-text-primary hover:bg-panel-hover rounded transition-colors"
                >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Insert</span>
                </button>

                {showSnippets && (
                    <div className="absolute top-full left-0 mt-1 bg-background-tertiary border border-panel-border rounded-lg shadow-panel z-50 min-w-[180px] py-1">
                        {insertSnippets.map((item, i) => {
                            const Icon = item.icon;
                            return (
                                <button
                                    key={i}
                                    onClick={() => handleInsertSnippet(item.snippet)}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary hover:bg-panel-hover transition-colors"
                                >
                                    <Icon className="w-3.5 h-3.5 text-purple-primary" />
                                    <span>{item.label}</span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Quick Insert Buttons */}
            <button
                title="Insert Section"
                onClick={() => handleInsertSnippet('\\section{}\n')}
                className="p-1.5 text-text-tertiary hover:text-text-primary hover:bg-panel-hover rounded transition-colors"
            >
                <BookOpen className="w-3.5 h-3.5" />
            </button>
            <button
                title="Insert Equation"
                onClick={() => handleInsertSnippet('\\begin{equation}\n\n\\end{equation}\n')}
                className="p-1.5 text-text-tertiary hover:text-text-primary hover:bg-panel-hover rounded transition-colors"
            >
                <Sigma className="w-3.5 h-3.5" />
            </button>
            <button
                title="Insert Table"
                onClick={() => handleInsertSnippet('\\begin{table}[htbp]\n  \\centering\n  \\begin{tabular}{|c|c|c|}\n    \\hline\n    A & B & C \\\\\\\\\n    \\hline\n  \\end{tabular}\n\\end{table}\n')}
                className="p-1.5 text-text-tertiary hover:text-text-primary hover:bg-panel-hover rounded transition-colors"
            >
                <Table className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}
