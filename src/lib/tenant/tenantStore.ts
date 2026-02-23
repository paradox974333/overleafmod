/**
 * Multi-Tenant Document Store
 * In-memory for dev, Redis-upgradable for production.
 * Each tenant gets isolated document state keyed by tenantId.
 */

export interface TenantDocument {
    content: string;
    files: Record<string, string>; // filename → content
    activeFile: string;
    cursorPosition: number;
    history: string[]; // undo stack (stores previous content snapshots)
    lastModified: number;
    compiledHtml: string | null;
    compileErrors: string[];
}

const DEFAULT_LATEX = `\\documentclass{article}
\\usepackage{graphicx}

\\title{My Document}
\\author{VibeDocx User}
\\date{\\today}

\\begin{document}

\\maketitle

\\section{Introduction}
Welcome to VibeDocx! Start writing your LaTeX document here, or ask the AI assistant to help you.

\\section{Getting Started}
You can ask the AI to:
\\begin{itemize}
  \\item Add sections and subsections
  \\item Insert equations, figures, and tables
  \\item Rewrite or restructure your content
  \\item Fix compile errors
\\end{itemize}

\\end{document}
`;

function createDefaultDocument(): TenantDocument {
    return {
        content: DEFAULT_LATEX,
        files: { 'main.tex': DEFAULT_LATEX },
        activeFile: 'main.tex',
        cursorPosition: 0,
        history: [],
        lastModified: Date.now(),
        compiledHtml: null,
        compileErrors: [],
    };
}

class TenantStore {
    private store: Map<string, TenantDocument> = new Map();
    private ttlMs = 60 * 60 * 1000; // 1 hour TTL
    private cleanupInterval: ReturnType<typeof setInterval> | null = null;

    constructor() {
        // Periodic cleanup of expired tenants
        this.cleanupInterval = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    }

    get(tenantId: string): TenantDocument {
        let doc = this.store.get(tenantId);
        if (!doc) {
            doc = createDefaultDocument();
            this.store.set(tenantId, doc);
        }
        return doc;
    }

    set(tenantId: string, doc: TenantDocument): void {
        doc.lastModified = Date.now();
        // Keep files in sync with content
        doc.files[doc.activeFile] = doc.content;
        this.store.set(tenantId, doc);
    }

    /** Push current content to undo stack before making changes */
    pushHistory(tenantId: string): void {
        const doc = this.get(tenantId);
        doc.history.push(doc.content);
        // Limit history to 50 entries
        if (doc.history.length > 50) {
            doc.history = doc.history.slice(-50);
        }
    }

    /** Undo: pop from history */
    undo(tenantId: string): string | null {
        const doc = this.get(tenantId);
        const prev = doc.history.pop();
        if (prev !== undefined) {
            doc.content = prev;
            doc.files[doc.activeFile] = prev;
            doc.lastModified = Date.now();
            return doc.content;
        }
        return null;
    }

    /** Update document content (with auto-history push) */
    updateContent(tenantId: string, newContent: string): void {
        this.pushHistory(tenantId);
        const doc = this.get(tenantId);
        doc.content = newContent;
        doc.files[doc.activeFile] = newContent;
        doc.lastModified = Date.now();
    }

    has(tenantId: string): boolean {
        return this.store.has(tenantId);
    }

    delete(tenantId: string): void {
        this.store.delete(tenantId);
    }

    private cleanup(): void {
        const now = Date.now();
        for (const [id, doc] of this.store.entries()) {
            if (now - doc.lastModified > this.ttlMs) {
                this.store.delete(id);
            }
        }
    }

    destroy(): void {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
        }
        this.store.clear();
    }
}

// Singleton instance
let instance: TenantStore | null = null;

export function getTenantStore(): TenantStore {
    if (!instance) {
        instance = new TenantStore();
    }
    return instance;
}

export default TenantStore;
