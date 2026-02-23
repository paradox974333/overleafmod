/**
 * MCP Tool Definitions for Vibe Docs
 * OpenAI-compatible function-calling format (works with OpenRouter).
 * 35+ tools across document, file, workspace, and utility categories.
 */

export interface MCPToolDefinition {
    type: 'function';
    function: {
        name: string;
        description: string;
        parameters: {
            type: 'object';
            properties: Record<string, { type: string; description: string; enum?: string[]; items?: Record<string, string> }>;
            required: string[];
        };
    };
}

// ─── Document Tools ───

const getDocument: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'get_document',
        description: 'Get the full LaTeX source code of the current document.',
        parameters: { type: 'object', properties: {}, required: [] },
    },
};

const setDocument: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'set_document',
        description: 'Replace the entire document content with complete LaTeX source. Use only for explicit full rewrites or resets.',
        parameters: {
            type: 'object',
            properties: {
                content: { type: 'string', description: 'The complete new LaTeX source code.' },
            },
            required: ['content'],
        },
    },
};

const insertText: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'insert_text',
        description: 'Insert text at a specific line number in the document. Line numbers are 1-indexed.',
        parameters: {
            type: 'object',
            properties: {
                line: { type: 'string', description: 'Line number to insert at (1-indexed). Text is inserted BEFORE this line.' },
                text: { type: 'string', description: 'The text to insert (can be multiple lines with \\n).' },
            },
            required: ['line', 'text'],
        },
    },
};

const deleteLines: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'delete_lines',
        description: 'Delete a range of lines from the document (inclusive, 1-indexed).',
        parameters: {
            type: 'object',
            properties: {
                startLine: { type: 'string', description: 'First line to delete (1-indexed).' },
                endLine: { type: 'string', description: 'Last line to delete (1-indexed, inclusive).' },
            },
            required: ['startLine', 'endLine'],
        },
    },
};

const replaceText: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'replace_text',
        description: 'Find and replace text in the document. Replaces the first occurrence.',
        parameters: {
            type: 'object',
            properties: {
                search: { type: 'string', description: 'The exact text to search for.' },
                replacement: { type: 'string', description: 'The replacement text.' },
                replaceAll: { type: 'string', description: 'If "true", replace all occurrences. Default: "false".' },
            },
            required: ['search', 'replacement'],
        },
    },
};

const getLines: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'get_lines',
        description: 'Get specific lines from the document (1-indexed, inclusive).',
        parameters: {
            type: 'object',
            properties: {
                startLine: { type: 'string', description: 'First line to get (1-indexed).' },
                endLine: { type: 'string', description: 'Last line to get (1-indexed, inclusive).' },
            },
            required: ['startLine', 'endLine'],
        },
    },
};

const getLineCount: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'get_line_count',
        description: 'Get the total number of lines in the document.',
        parameters: { type: 'object', properties: {}, required: [] },
    },
};

// ─── LaTeX Structure Tools ───

const addSection: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_section',
        description: 'Add a \\section{} to the document. Inserts before \\end{document} by default.',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'The section title.' },
                content: { type: 'string', description: 'Optional paragraph content after the section heading.' },
                afterSection: { type: 'string', description: 'Optional: insert after a section with this title instead of at end.' },
            },
            required: ['title'],
        },
    },
};

const addSubsection: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_subsection',
        description: 'Add a \\subsection{} to the document.',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'The subsection title.' },
                content: { type: 'string', description: 'Optional paragraph content after the subsection heading.' },
                afterSection: { type: 'string', description: 'Optional: insert after a section/subsection with this title.' },
            },
            required: ['title'],
        },
    },
};

const addParagraph: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_paragraph',
        description: 'Add a paragraph of text to the document.',
        parameters: {
            type: 'object',
            properties: {
                text: { type: 'string', description: 'The paragraph text.' },
                afterSection: { type: 'string', description: 'Optional: insert after a section with this title.' },
            },
            required: ['text'],
        },
    },
};

const addFigure: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_figure',
        description: 'Add a \\begin{figure}...\\end{figure} environment to the document.',
        parameters: {
            type: 'object',
            properties: {
                imagePath: { type: 'string', description: 'Path to the image file (e.g., "images/photo.png").' },
                caption: { type: 'string', description: 'Figure caption.' },
                label: { type: 'string', description: 'Label for referencing (e.g., "fig:photo").' },
                width: { type: 'string', description: 'Width (e.g., "0.8\\textwidth"). Default: "0.8\\\\textwidth".' },
            },
            required: ['caption'],
        },
    },
};

const addTable: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_table',
        description: 'Add a \\begin{table}...\\end{table} environment with tabular content.',
        parameters: {
            type: 'object',
            properties: {
                headers: { type: 'string', description: 'Comma-separated column headers (e.g., "Name,Age,City").' },
                rows: { type: 'string', description: 'Semicolon-separated rows, each with comma-separated values (e.g., "Alice,25,NYC;Bob,30,LA").' },
                caption: { type: 'string', description: 'Table caption.' },
                label: { type: 'string', description: 'Label for referencing (e.g., "tab:data").' },
            },
            required: ['headers', 'rows'],
        },
    },
};

const addEquation: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_equation',
        description: 'Add a \\begin{equation}...\\end{equation} environment.',
        parameters: {
            type: 'object',
            properties: {
                latex: { type: 'string', description: 'The LaTeX math expression (e.g., "E = mc^2").' },
                label: { type: 'string', description: 'Optional label for referencing (e.g., "eq:einstein").' },
            },
            required: ['latex'],
        },
    },
};

const addItemize: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_itemize',
        description: 'Add a bullet list (\\begin{itemize}...\\end{itemize}).',
        parameters: {
            type: 'object',
            properties: {
                items: { type: 'string', description: 'Semicolon-separated list items (e.g., "First item;Second item;Third item").' },
            },
            required: ['items'],
        },
    },
};

const addEnumerate: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_enumerate',
        description: 'Add a numbered list (\\begin{enumerate}...\\end{enumerate}).',
        parameters: {
            type: 'object',
            properties: {
                items: { type: 'string', description: 'Semicolon-separated list items (e.g., "First step;Second step;Third step").' },
            },
            required: ['items'],
        },
    },
};

const addPackage: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_package',
        description: 'Add a \\usepackage{} to the preamble (before \\begin{document}). Will not duplicate if already present.',
        parameters: {
            type: 'object',
            properties: {
                packageName: { type: 'string', description: 'Package name (e.g., "hyperref").' },
                options: { type: 'string', description: 'Optional package options (e.g., "colorlinks=true").' },
            },
            required: ['packageName'],
        },
    },
};

const setTitle: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'set_title',
        description: 'Set the document \\title{}.',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'New title text.' },
            },
            required: ['title'],
        },
    },
};

const setAuthor: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'set_author',
        description: 'Set the document \\author{}.',
        parameters: {
            type: 'object',
            properties: {
                author: { type: 'string', description: 'Author name(s).' },
            },
            required: ['author'],
        },
    },
};

const addAbstract: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_abstract',
        description: 'Add or replace the \\begin{abstract}...\\end{abstract} environment.',
        parameters: {
            type: 'object',
            properties: {
                text: { type: 'string', description: 'Abstract text.' },
            },
            required: ['text'],
        },
    },
};

const addCitation: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'add_citation',
        description: 'Insert a \\cite{key} command at the current position or after specified text.',
        parameters: {
            type: 'object',
            properties: {
                key: { type: 'string', description: 'Citation key (e.g., "smith2023").' },
                afterText: { type: 'string', description: 'Optional: insert the citation after this text.' },
            },
            required: ['key'],
        },
    },
};

// ─── File Tools ───

const listFiles: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'list_files',
        description: 'List all files in the current LaTeX project.',
        parameters: { type: 'object', properties: {}, required: [] },
    },
};

const createFile: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'create_file',
        description: 'Create a new file in the project (e.g., a .tex or .bib file).',
        parameters: {
            type: 'object',
            properties: {
                filename: { type: 'string', description: 'Name of the file (e.g., "references.bib").' },
                content: { type: 'string', description: 'Initial file content.' },
            },
            required: ['filename'],
        },
    },
};

const deleteFile: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'delete_file',
        description: 'Delete a file from the project. Cannot delete the active file.',
        parameters: {
            type: 'object',
            properties: {
                filename: { type: 'string', description: 'Name of the file to delete.' },
            },
            required: ['filename'],
        },
    },
};

const getFileContent: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'get_file_content',
        description: 'Get the content of a specific file in the project.',
        parameters: {
            type: 'object',
            properties: {
                filename: { type: 'string', description: 'Name of the file.' },
            },
            required: ['filename'],
        },
    },
};

const setFileContent: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'set_file_content',
        description: 'Set the complete content of a specific file in the project.',
        parameters: {
            type: 'object',
            properties: {
                filename: { type: 'string', description: 'Name of the file.' },
                content: { type: 'string', description: 'New file content.' },
            },
            required: ['filename', 'content'],
        },
    },
};

// ─── Utility Tools ───

// Workspace Tools (overleaf-main control)

const workspaceListDirectory: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_list_directory',
        description: 'List files/directories inside the workspace root (default: overleaf-main).',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative path from workspace root. Default: ".".' },
                recursive: { type: 'string', description: 'If "true", list recursively. Default: "false".' },
                maxEntries: { type: 'string', description: 'Maximum entries to return. Default: "200".' },
            },
            required: [],
        },
    },
};

const workspaceReadFile: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_read_file',
        description: 'Read a file from workspace root by relative path.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative file path (e.g., "services/web/package.json").' },
            },
            required: ['path'],
        },
    },
};

const workspaceWriteFile: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_write_file',
        description: 'Write a file in workspace root. Creates parent directories if needed.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative file path to write.' },
                content: { type: 'string', description: 'Complete file content.' },
            },
            required: ['path', 'content'],
        },
    },
};

const workspaceAppendFile: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_append_file',
        description: 'Append text to a file in workspace root.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative file path to append to.' },
                content: { type: 'string', description: 'Text content to append.' },
            },
            required: ['path', 'content'],
        },
    },
};

const workspaceCreateDirectory: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_create_directory',
        description: 'Create a directory (and parents) inside workspace root.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative directory path.' },
            },
            required: ['path'],
        },
    },
};

const workspaceDeletePath: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_delete_path',
        description: 'Delete a file or directory inside workspace root.',
        parameters: {
            type: 'object',
            properties: {
                path: { type: 'string', description: 'Relative file/directory path to delete.' },
                recursive: { type: 'string', description: 'If "true", allow recursive directory deletion. Default: "false".' },
            },
            required: ['path'],
        },
    },
};

const workspaceMovePath: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_move_path',
        description: 'Move or rename a file/directory inside workspace root.',
        parameters: {
            type: 'object',
            properties: {
                fromPath: { type: 'string', description: 'Source relative path.' },
                toPath: { type: 'string', description: 'Destination relative path.' },
            },
            required: ['fromPath', 'toPath'],
        },
    },
};

const workspaceSearchPaths: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_search_paths',
        description: 'Search workspace file/directory paths by substring.',
        parameters: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'Case-insensitive substring to match in relative paths.' },
                maxResults: { type: 'string', description: 'Maximum matches to return. Default: "100".' },
            },
            required: ['query'],
        },
    },
};

const workspaceGrepContent: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_grep_content',
        description: 'Search text or regex in workspace files and return matching lines.',
        parameters: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'Search string or regex pattern.' },
                path: { type: 'string', description: 'Optional relative folder/file to scope search. Default: ".".' },
                isRegex: { type: 'string', description: 'If "true", treat query as regex. Default: "false".' },
                maxResults: { type: 'string', description: 'Maximum matched lines. Default: "100".' },
            },
            required: ['query'],
        },
    },
};

const workspaceRunCommand: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'workspace_run_command',
        description: 'Run a shell command inside workspace root (or subdirectory). Returns stdout/stderr.',
        parameters: {
            type: 'object',
            properties: {
                command: { type: 'string', description: 'Shell command to execute.' },
                cwd: { type: 'string', description: 'Optional relative working directory under workspace root.' },
                timeoutMs: { type: 'string', description: 'Optional timeout in milliseconds. Default: "120000".' },
            },
            required: ['command'],
        },
    },
};

const undoTool: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'undo',
        description: 'Undo the last document change.',
        parameters: { type: 'object', properties: {}, required: [] },
    },
};

const getWordCount: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'get_word_count',
        description: 'Get the word count of the document (excluding LaTeX commands).',
        parameters: { type: 'object', properties: {}, required: [] },
    },
};

const searchDocument: MCPToolDefinition = {
    type: 'function',
    function: {
        name: 'search_document',
        description: 'Search for text or regex pattern in the document. Returns matching lines with line numbers.',
        parameters: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'Search string or regex pattern.' },
                isRegex: { type: 'string', description: 'If "true", treat query as regex. Default: "false".' },
            },
            required: ['query'],
        },
    },
};

// ─── Export All Tools ───

export const MCP_TOOLS: MCPToolDefinition[] = [
    // Document
    getDocument, setDocument, insertText, deleteLines, replaceText, getLines, getLineCount,
    // LaTeX Structure
    addSection, addSubsection, addParagraph, addFigure, addTable, addEquation,
    addItemize, addEnumerate, addPackage, setTitle, setAuthor, addAbstract, addCitation,
    // File
    listFiles, createFile, deleteFile, getFileContent, setFileContent,
    // Workspace
    workspaceListDirectory, workspaceReadFile, workspaceWriteFile, workspaceAppendFile,
    workspaceCreateDirectory, workspaceDeletePath, workspaceMovePath, workspaceSearchPaths,
    workspaceGrepContent, workspaceRunCommand,
    // Utility
    undoTool, getWordCount, searchDocument,
];

export const MCP_TOOL_NAMES = MCP_TOOLS.map(t => t.function.name);
