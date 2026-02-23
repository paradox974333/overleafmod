"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { useEditor } from '@/contexts/EditorContext';

/**
 * PDF Preview - tries server-side compile first, falls back to latex.js client-side.
 */
export default function PdfPreview() {
    const { latexContent, compileErrors, setCompileErrors, isCompiling, setIsCompiling } = useEditor();
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const latexJsRef = useRef<any>(null);
    const pdfUrlRef = useRef<string | null>(null);
    const [serverAvailable, setServerAvailable] = useState<boolean | null>(null); // null = unknown
    const [mode, setMode] = useState<'checking' | 'server' | 'client'>('checking');

    // Load latex.js on mount
    useEffect(() => {
        import('latex.js').then((mod) => {
            latexJsRef.current = mod;
        }).catch(err => {
            console.error('Failed to load latex.js:', err);
        });
    }, []);

    // Check server availability once on mount
    useEffect(() => {
        checkServerAndCompile();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
            if (pdfUrlRef.current) {
                URL.revokeObjectURL(pdfUrlRef.current);
                pdfUrlRef.current = null;
            }
        };
    }, []);

    const checkServerAndCompile = useCallback(async () => {
        if (!latexContent?.trim()) return;

        setIsCompiling(true);
        setCompileErrors([]);

        // Try server-side first if we haven't checked yet or it was available
        if (serverAvailable !== false) {
            try {
                const res = await fetch('/api/compile', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ latex: latexContent }),
                });

                if (res.status === 501) {
                    // pdflatex not installed - permanently fall back to client
                    setServerAvailable(false);
                    setMode('client');
                    renderClientSide(latexContent);
                    return;
                }

                const data = await res.json();
                if (data.success && data.pdf) {
                    setServerAvailable(true);
                    setMode('server');
                    const pdfBlob = new Blob(
                        [Uint8Array.from(atob(data.pdf), c => c.charCodeAt(0))],
                        { type: 'application/pdf' }
                    );
                    const url = URL.createObjectURL(pdfBlob);
                    if (pdfUrlRef.current) {
                        URL.revokeObjectURL(pdfUrlRef.current);
                    }
                    pdfUrlRef.current = url;
                    if (iframeRef.current) {
                        iframeRef.current.src = url;
                    }
                    setIsCompiling(false);
                    return;
                }

                // Server returned errors - show them but also try client-side preview.
                if (data.errors) setCompileErrors(data.errors);
                setMode('client');
                renderClientSide(latexContent);
                return;
            } catch {
                // Network error - fall back to client
                setServerAvailable(false);
                setMode('client');
                renderClientSide(latexContent);
                return;
            }
        }

        // Direct client-side render
        setMode('client');
        renderClientSide(latexContent);
    }, [latexContent, serverAvailable, setCompileErrors, setIsCompiling]);

    const renderClientSide = useCallback((content: string) => {
        if (!latexJsRef.current) {
            setCompileErrors(['LaTeX renderer is still loading...']);
            setIsCompiling(false);
            return;
        }

        try {
            const { parse, HtmlGenerator } = latexJsRef.current;
            const generator = new HtmlGenerator({ hyphenate: false });
            const safeContent = sanitizeForClientPreview(content);
            const parsedDoc = parse(safeContent, { generator });
            const htmlDoc = parsedDoc.htmlDocument();

            const bodyContent = htmlDoc.body ? htmlDoc.body.innerHTML : '';

            const styledHtml = `<!DOCTYPE html>
<html><head>
<style>
  body {
    font-family: 'Computer Modern', 'Latin Modern Roman', 'Times New Roman', serif;
    max-width: 7.5in;
    margin: 30px auto;
    padding: 40px 50px;
    background: white;
    color: #1a1a1a;
    line-height: 1.6;
    font-size: 11pt;
  }
  h1, h2, h3, h4 { margin-top: 1.5em; margin-bottom: 0.5em; color: #111; }
  h1 { font-size: 1.8em; text-align: center; margin-bottom: 0.3em; }
  h2 { font-size: 1.4em; border-bottom: 1px solid #eee; padding-bottom: 4px; }
  h3 { font-size: 1.2em; }
  .author, .date { text-align: center; }
  .author { font-size: 1.1em; margin-bottom: 2px; }
  .date { color: #555; font-size: 0.95em; margin-bottom: 1.5em; }
  table { border-collapse: collapse; margin: 1em auto; }
  td, th { border: 1px solid #ccc; padding: 6px 12px; }
  th { background: #f5f5f5; font-weight: bold; }
  .equation { text-align: center; margin: 1em 0; }
  ul, ol { margin: 0.5em 0; padding-left: 2em; }
  li { margin-bottom: 4px; }
  img { max-width: 100%; }
  p { margin: 0.3em 0 0.6em 0; }
</style>
</head><body>${bodyContent}</body></html>`;

            if (iframeRef.current) {
                const iframeDoc = iframeRef.current.contentDocument;
                if (iframeDoc) {
                    iframeDoc.open();
                    iframeDoc.write(styledHtml);
                    iframeDoc.close();
                }
            }
            setCompileErrors([]);
        } catch (err: any) {
            console.warn('latex.js preview limitation:', err?.message || err);
            const safeErrorMessage = escapeHtml(err?.message || 'Could not fully render this document.');
            const errorHtml = `<!DOCTYPE html>
<html><head><style>
  body { font-family: -apple-system, sans-serif; padding: 24px; background: #fafafa; color: #333; }
  .warn { background: #fff3cd; border: 1px solid #ffc107; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; }
  .warn h3 { margin: 0 0 4px 0; color: #856404; font-size: 14px; }
  .warn p { margin: 0; font-size: 13px; color: #856404; }
</style></head><body>
<div class="warn">
  <h3>Preview Warning</h3>
  <p>${safeErrorMessage}</p>
</div>
<p style="font-size:13px;color:#666;">The editor is working fine; this is a browser preview limitation.</p>
</body></html>`;

            if (iframeRef.current) {
                const iframeDoc = iframeRef.current.contentDocument;
                if (iframeDoc) {
                    iframeDoc.open();
                    iframeDoc.write(errorHtml);
                    iframeDoc.close();
                }
            }
            // Do not set compileErrors from client fallback warnings.
        } finally {
            setIsCompiling(false);
        }
    }, [setCompileErrors, setIsCompiling]);

    // Re-render on content change (debounced)
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            if (latexContent?.trim()) {
                if (serverAvailable === false) {
                    // We know server isn't available, go direct to client
                    setIsCompiling(true);
                    setCompileErrors([]);
                    setMode('client');
                    renderClientSide(latexContent);
                } else {
                    checkServerAndCompile();
                }
            }
        }, 800);
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [latexContent, serverAvailable, checkServerAndCompile, renderClientSide, setIsCompiling, setCompileErrors]);

    return (
        <div className="h-full w-full flex flex-col bg-background-primary">
            {/* Preview Header */}
            <div className="flex items-center justify-between px-4 py-2 bg-panel-dark border-b border-panel-border">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-text-secondary">PDF Preview</span>
                    {isCompiling && (
                        <span className="text-xs text-status-warning animate-pulse">Compiling...</span>
                    )}
                    {!isCompiling && compileErrors.length > 0 && (
                        <span className="text-xs text-status-warning">
                            Preview limited
                        </span>
                    )}
                </div>
                <span className="text-2xs text-text-muted">
                    {mode === 'checking' ? '...' : mode === 'server' ? 'Server' : 'Client'}
                </span>
            </div>

            {/* Preview Content */}
            <div className="flex-1 overflow-hidden bg-neutral-100">
                <iframe
                    ref={iframeRef}
                    className="w-full h-full border-0"
                    sandbox="allow-same-origin"
                    title="LaTeX Preview"
                />
            </div>
        </div>
    );
}

function sanitizeForClientPreview(source: string): string {
    if (!source) return source;

    let sanitized = source.replace(
        /^\s*\\usepackage(?:\[[^\]]*\])?\{[^}]*\}\s*$/gm,
        '% [client-preview] removed usepackage for browser parser'
    );

    // latex.js browser fallback does not support many citation commands.
    sanitized = sanitized.replace(/\\cite(?:t|p|alp|author|year)?\*?(?:\[[^\]]*\])?(?:\[[^\]]*\])?\{[^}]*\}/g, '[citation]');
    sanitized = sanitized.replace(/\\(?:ref|eqref|autoref|pageref)\{[^}]*\}/g, '[ref]');
    sanitized = sanitized.replace(/\\(?:bibliography|bibliographystyle)\{[^}]*\}/g, '% [client-preview] bibliography command omitted');

    // Drop accidental markdown code fences that can be introduced by model output.
    sanitized = sanitized
        .replace(/^\s*```(?:latex)?\s*/i, '')
        .replace(/\s*```\s*$/i, '');

    return ensurePreviewDocumentStructure(sanitized);
}

function escapeHtml(input: string): string {
    return input
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

function ensurePreviewDocumentStructure(source: string): string {
    const hasBegin = /\\begin\{document\}/.test(source);
    const hasEnd = /\\end\{document\}/.test(source);

    if (!hasBegin && !hasEnd) {
        return `\\documentclass{article}\n\\begin{document}\n${source}\n\\end{document}`;
    }

    if (hasBegin && !hasEnd) {
        return `${source}\n\\end{document}`;
    }

    if (!hasBegin && hasEnd) {
        return `\\documentclass{article}\n\\begin{document}\n${source}`;
    }

    return source;
}
