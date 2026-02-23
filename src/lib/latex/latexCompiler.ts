/**
 * Server-Side LaTeX Compiler for VibeDocx.
 * Uses pdflatex if available, otherwise returns an error.
 */

import { exec } from 'child_process';
import { writeFile, readFile, mkdir, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

interface CompileResult {
    success: boolean;
    pdf: Buffer | null;
    errors: string[];
    log: string;
}

/**
 * Check if pdflatex is available on the system.
 */
export async function isPdfLatexAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
        exec('pdflatex --version', (error) => {
            resolve(!error);
        });
    });
}

/**
 * Compile LaTeX source to PDF using pdflatex.
 * Creates a temp directory, writes .tex, runs pdflatex, reads .pdf, cleans up.
 */
export async function compileToPdf(texContent: string): Promise<CompileResult> {
    const buildId = randomUUID();
    const buildDir = join(tmpdir(), `vibedocx-${buildId}`);
    const texFile = join(buildDir, 'main.tex');
    const pdfFile = join(buildDir, 'main.pdf');
    const logFile = join(buildDir, 'main.log');

    try {
        // Create build directory
        await mkdir(buildDir, { recursive: true });

        // Write .tex file
        await writeFile(texFile, texContent, 'utf-8');

        // Run pdflatex (twice for references)
        const runPdfLatex = (): Promise<{ stdout: string; stderr: string }> => {
            return new Promise((resolve, reject) => {
                exec(
                    `pdflatex -interaction=nonstopmode -output-directory="${buildDir}" "${texFile}"`,
                    { timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
                    (error, stdout, stderr) => {
                        // pdflatex returns non-zero for warnings too, so we check for PDF output
                        resolve({ stdout, stderr });
                    }
                );
            });
        };

        // First pass
        await runPdfLatex();
        // Second pass (for references, TOC, etc.)
        await runPdfLatex();

        // Try to read the PDF
        try {
            const pdfBuffer = await readFile(pdfFile);

            // Read log for warnings
            let log = '';
            try { log = await readFile(logFile, 'utf-8'); } catch { }

            return {
                success: true,
                pdf: pdfBuffer,
                errors: [],
                log,
            };
        } catch {
            // No PDF produced — read log for errors
            let log = '';
            try { log = await readFile(logFile, 'utf-8'); } catch { }

            const errors = extractErrors(log);
            return {
                success: false,
                pdf: null,
                errors: errors.length ? errors : ['Compilation failed. Check your LaTeX source.'],
                log,
            };
        }
    } catch (err: any) {
        return {
            success: false,
            pdf: null,
            errors: [err.message || 'Compilation process error'],
            log: '',
        };
    } finally {
        // Clean up temp directory
        try { await rm(buildDir, { recursive: true, force: true }); } catch { }
    }
}

/**
 * Extract error messages from pdflatex log output.
 */
function extractErrors(log: string): string[] {
    const errors: string[] = [];
    const lines = log.split('\n');

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Lines starting with ! are errors
        if (line.startsWith('!')) {
            let errorMsg = line.substring(2).trim();
            // Include the next few lines for context
            for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
                if (lines[j].startsWith('l.')) {
                    errorMsg += ` (${lines[j].trim()})`;
                    break;
                }
            }
            errors.push(errorMsg);
        }
    }

    return errors;
}
