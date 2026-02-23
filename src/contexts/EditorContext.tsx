"use client";

import React, { createContext, useContext, useState, useRef, ReactNode, useCallback } from 'react';

interface EditorContextType {
    latexContent: string;
    setLatexContent: (content: string) => void;
    compiledHtml: string | null;
    setCompiledHtml: (html: string | null) => void;
    compileErrors: string[];
    setCompileErrors: (errors: string[]) => void;
    isCompiling: boolean;
    setIsCompiling: (compiling: boolean) => void;
    editorViewRef: React.MutableRefObject<any | null>;
    documentName: string;
    setDocumentName: (name: string) => void;
    isDirty: boolean;
    setIsDirty: (dirty: boolean) => void;
    tenantId: string | null;
    setTenantId: (id: string | null) => void;
}

const EditorContext = createContext<EditorContextType | undefined>(undefined);

export function EditorProvider({ children }: { children: ReactNode }) {
    const [latexContent, setLatexContent] = useState<string>('');
    const [compiledHtml, setCompiledHtml] = useState<string | null>(null);
    const [compileErrors, setCompileErrors] = useState<string[]>([]);
    const [isCompiling, setIsCompiling] = useState(false);
    const [documentName, setDocumentName] = useState<string>('Untitled Document');
    const [isDirty, setIsDirty] = useState(false);
    const [tenantId, setTenantId] = useState<string | null>(null);
    const editorViewRef = useRef<any | null>(null);

    return (
        <EditorContext.Provider value={{
            latexContent,
            setLatexContent,
            compiledHtml,
            setCompiledHtml,
            compileErrors,
            setCompileErrors,
            isCompiling,
            setIsCompiling,
            editorViewRef,
            documentName,
            setDocumentName,
            isDirty,
            setIsDirty,
            tenantId,
            setTenantId,
        }}>
            {children}
        </EditorContext.Provider>
    );
}

export function useEditor() {
    const context = useContext(EditorContext);
    if (context === undefined) {
        throw new Error('useEditor must be used within an EditorProvider');
    }
    return context;
}
