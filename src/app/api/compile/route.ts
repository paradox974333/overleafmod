import { NextRequest, NextResponse } from 'next/server';
import { compileToPdf, isPdfLatexAvailable } from '@/lib/latex/latexCompiler';

/**
 * POST /api/compile — Compile LaTeX to PDF server-side.
 * Returns base64-encoded PDF on success, or error messages.
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { latex } = body;

        if (!latex) {
            return NextResponse.json(
                { success: false, errors: ['No LaTeX content provided'] },
                { status: 400 }
            );
        }

        // Check if pdflatex is available
        const available = await isPdfLatexAvailable();
        if (!available) {
            return NextResponse.json(
                { success: false, errors: ['pdflatex is not installed on this server. Using client-side rendering.'] },
                { status: 501 }
            );
        }

        // Compile
        const result = await compileToPdf(latex);

        if (result.success && result.pdf) {
            return NextResponse.json({
                success: true,
                pdf: result.pdf.toString('base64'),
                errors: [],
            });
        }

        return NextResponse.json({
            success: false,
            errors: result.errors,
        });

    } catch (error) {
        console.error('Compile API error:', error);
        return NextResponse.json(
            {
                success: false,
                errors: [error instanceof Error ? error.message : 'Compilation failed'],
            },
            { status: 500 }
        );
    }
}
