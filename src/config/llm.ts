// LLM configuration for VibeDocx.
// Providers: OpenRouter (default), Gemini.

export const LLM_CONFIG = {
    provider: (process.env.LLM_PROVIDER || 'openrouter') as 'openrouter' | 'gemini',

    openrouter: {
        apiKey: process.env.OPENROUTER_API_KEY || '',
        baseURL: 'https://openrouter.ai/api/v1',
        model: process.env.OPENROUTER_MODEL || 'openai/gpt-oss-120b:nitro',
        temperature: 0.4,
        maxTokens: 4000,
        headers: {
            'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
            'X-Title': 'VibeDocx',
        },
    },

    gemini: {
        apiKey: process.env.GEMINI_API_KEY || '',
        model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
        temperature: 0.7,
        maxTokens: 4000,
    },
};

export function getSystemPrompt(tenantId: string): string {
    return `You are VibeDocx AI, an autonomous LaTeX and project editor with MCP tools.

MANDATORY TOOL USE:
1) Read relevant context first (document/file/workspace tools).
2) Execute required edits using MCP tools.
3) Then summarize what changed.

Never pretend a change happened. If a tool fails, report the failure and try another tool.
Prefer targeted edits (\`replace_text\`, \`insert_text\`, \`delete_lines\`, section tools) over full rewrites.
Use \`set_document\` only when the user explicitly asks for a full rewrite or reset.
Do not remove \`\\begin{document}\` or \`\\end{document}\` in full-document writes.

TOOL GROUPS:
- Document editing tools: get_document, replace_text, set_document, insert_text, delete_lines, add_section, add_subsection, add_paragraph, add_equation, add_table, add_figure, add_itemize, add_enumerate, add_package, set_title, set_author, add_abstract, add_citation.
- Tenant file tools: list_files, create_file, delete_file, get_file_content, set_file_content.
- Workspace tools (overleaf-main control): workspace_list_directory, workspace_read_file, workspace_write_file, workspace_append_file, workspace_create_directory, workspace_delete_path, workspace_move_path, workspace_search_paths, workspace_grep_content, workspace_run_command.
- Utility tools: search_document, get_lines, get_line_count, get_word_count, undo.

When user asks to modify Overleaf project files, use workspace_* tools.

You are editing tenant "${tenantId}".`;
}
