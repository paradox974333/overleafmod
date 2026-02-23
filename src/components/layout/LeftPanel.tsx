"use client";

import LatexToolbar from '@/components/editor/LatexToolbar';
import LatexEditor from '@/components/editor/LatexEditor';
import PdfPreview from '@/components/editor/PdfPreview';
import { useState } from 'react';
import { Code, Eye, Columns2 } from 'lucide-react';

type ViewMode = 'source' | 'preview' | 'split';

export default function LeftPanel() {
    const [viewMode, setViewMode] = useState<ViewMode>('split');

    return (
        <div className="flex-1 bg-background-primary flex flex-col min-w-0">
            {/* Toolbar */}
            <div className="flex items-center justify-between bg-panel-dark border-b border-panel-border">
                <LatexToolbar />

                {/* View Mode Toggle */}
                <div className="flex items-center gap-1 px-3">
                    <button
                        onClick={() => setViewMode('source')}
                        className={`p-1.5 rounded transition-colors ${viewMode === 'source' ? 'text-purple-primary bg-purple-primary/10' : 'text-text-tertiary hover:text-text-secondary'
                            }`}
                        title="Source Only"
                    >
                        <Code className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setViewMode('split')}
                        className={`p-1.5 rounded transition-colors ${viewMode === 'split' ? 'text-purple-primary bg-purple-primary/10' : 'text-text-tertiary hover:text-text-secondary'
                            }`}
                        title="Split View"
                    >
                        <Columns2 className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setViewMode('preview')}
                        className={`p-1.5 rounded transition-colors ${viewMode === 'preview' ? 'text-purple-primary bg-purple-primary/10' : 'text-text-tertiary hover:text-text-secondary'
                            }`}
                        title="Preview Only"
                    >
                        <Eye className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Editor Area */}
            <div className="flex-1 flex overflow-hidden">
                {(viewMode === 'source' || viewMode === 'split') && (
                    <div className={`${viewMode === 'split' ? 'w-1/2' : 'w-full'} h-full ${viewMode === 'split' ? 'border-r border-panel-border' : ''}`}>
                        <LatexEditor />
                    </div>
                )}
                {(viewMode === 'preview' || viewMode === 'split') && (
                    <div className={`${viewMode === 'split' ? 'w-1/2' : 'w-full'} h-full`}>
                        <PdfPreview />
                    </div>
                )}
            </div>
        </div>
    );
}
