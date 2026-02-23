"use client";

import { useEffect, useRef } from 'react';
import { useEditor } from '@/contexts/EditorContext';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { keymap } from '@codemirror/view';
import { defaultKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage } from '@codemirror/language';

// Simple LaTeX syntax highlighting
const latexMode = StreamLanguage.define({
    token(stream) {
        if (stream.match('%')) { stream.skipToEnd(); return 'comment'; }
        if (stream.match(/\\[a-zA-Z]+/)) { return 'keyword'; }
        if (stream.match(/[{}]/)) { return 'bracket'; }
        if (stream.match(/[\[\]]/)) { return 'meta'; }
        if (stream.match(/\$[^$]*\$/)) { return 'string'; }
        if (stream.match('&')) { return 'operator'; }
        if (stream.match(/[~^_]/)) { return 'atom'; }
        stream.next();
        return null;
    },
    startState() { return {}; },
});

export default function LatexEditor() {
    const { latexContent, setLatexContent, editorViewRef, setIsDirty } = useEditor();
    const containerRef = useRef<HTMLDivElement>(null);
    const isExternalUpdate = useRef(false);

    // Initialize CodeMirror
    useEffect(() => {
        if (!containerRef.current) return;

        const updateListener = EditorView.updateListener.of((update) => {
            if (update.docChanged && !isExternalUpdate.current) {
                const content = update.state.doc.toString();
                setLatexContent(content);
                setIsDirty(true);
            }
        });

        const state = EditorState.create({
            doc: latexContent || '',
            extensions: [
                basicSetup,
                latexMode,
                oneDark,
                keymap.of([...defaultKeymap, indentWithTab]),
                updateListener,
                EditorView.theme({
                    '&': { height: '100%', fontSize: '14px' },
                    '.cm-scroller': {
                        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
                        overflow: 'auto',
                    },
                    '.cm-content': { padding: '16px 8px' },
                    '.cm-gutters': {
                        backgroundColor: '#0f0f0f',
                        borderRight: '1px solid #2a2a2a',
                    },
                }),
            ],
        });

        const view = new EditorView({ state, parent: containerRef.current });
        editorViewRef.current = view;

        return () => { view.destroy(); editorViewRef.current = null; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync external content changes (from AI) to the editor
    useEffect(() => {
        const view = editorViewRef.current;
        if (!view) return;
        const currentContent = view.state.doc.toString();
        if (latexContent !== currentContent && latexContent) {
            isExternalUpdate.current = true;
            view.dispatch({
                changes: { from: 0, to: view.state.doc.length, insert: latexContent },
            });
            isExternalUpdate.current = false;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [latexContent]);

    return (
        <div className="h-full w-full overflow-hidden bg-background-primary" ref={containerRef} />
    );
}
