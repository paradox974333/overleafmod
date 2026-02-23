/**
 * MCP Executor.
 * Routes tool calls to in-memory tenant document tools and workspace tools.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { getTenantStore } from '@/lib/tenant/tenantStore';

const execAsync = promisify(exec);

const DEFAULT_WORKSPACE_ROOT = 'overleaf-main';
const MAX_FILE_READ_CHARS = 500_000;
const MAX_COMMAND_OUTPUT_CHARS = 12_000;
const DEFAULT_LIST_MAX_ENTRIES = 200;
const DEFAULT_SEARCH_MAX_RESULTS = 100;

interface ToolResult {
    success: boolean;
    result: string;
    documentChanged: boolean;
}

/**
 * Execute an MCP tool call.
 * tenantId is always injected server-side, never from tool args.
 */
export async function executeMCPTool(
    toolName: string,
    args: Record<string, string>,
    tenantId: string
): Promise<ToolResult> {
    const store = getTenantStore();
    const doc = store.get(tenantId);

    switch (toolName) {
        // Document tools
        case 'get_document':
            return { success: true, result: doc.content, documentChanged: false };

        case 'set_document': {
            const content = args.content ?? '';
            const validation = validateLatexDocumentStructure(content);
            if (!validation.ok) {
                return { success: false, result: `set_document rejected: ${validation.reason}`, documentChanged: false };
            }
            store.updateContent(tenantId, content);
            return { success: true, result: `Document replaced. New length: ${content.length} chars.`, documentChanged: true };
        }

        case 'insert_text': {
            const lineNum = parseInt(args.line, 10);
            const lines = doc.content.split('\n');
            if (!Number.isFinite(lineNum) || lineNum < 1 || lineNum > lines.length + 1) {
                return { success: false, result: `Invalid line number ${args.line}. Document has ${lines.length} lines.`, documentChanged: false };
            }
            store.pushHistory(tenantId);
            lines.splice(lineNum - 1, 0, args.text ?? '');
            const newContent = lines.join('\n');
            const d = store.get(tenantId);
            d.content = newContent;
            d.files[d.activeFile] = newContent;
            d.lastModified = Date.now();
            return { success: true, result: `Inserted text at line ${lineNum}.`, documentChanged: true };
        }

        case 'delete_lines': {
            const start = parseInt(args.startLine, 10);
            const end = parseInt(args.endLine, 10);
            const lines = doc.content.split('\n');
            if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end > lines.length || start > end) {
                return { success: false, result: `Invalid range ${args.startLine}-${args.endLine}. Document has ${lines.length} lines.`, documentChanged: false };
            }
            store.pushHistory(tenantId);
            lines.splice(start - 1, end - start + 1);
            const newContent = lines.join('\n');
            const d = store.get(tenantId);
            d.content = newContent;
            d.files[d.activeFile] = newContent;
            d.lastModified = Date.now();
            return { success: true, result: `Deleted lines ${start}-${end}.`, documentChanged: true };
        }

        case 'replace_text': {
            if (!args.search) {
                return { success: false, result: 'replace_text requires "search".', documentChanged: false };
            }
            const replaceAll = asBoolean(args.replaceAll);
            store.pushHistory(tenantId);

            let newContent: string;
            if (replaceAll) {
                newContent = doc.content.split(args.search).join(args.replacement ?? '');
            } else {
                const index = doc.content.indexOf(args.search);
                if (index === -1) {
                    return { success: false, result: `Text "${args.search}" not found in document.`, documentChanged: false };
                }
                newContent = doc.content.substring(0, index) + (args.replacement ?? '') + doc.content.substring(index + args.search.length);
            }

            const d = store.get(tenantId);
            d.content = newContent;
            d.files[d.activeFile] = newContent;
            d.lastModified = Date.now();
            return { success: true, result: 'Replaced text successfully.', documentChanged: true };
        }

        case 'get_lines': {
            const start = parseInt(args.startLine, 10);
            const end = parseInt(args.endLine, 10);
            const lines = doc.content.split('\n');
            if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end > lines.length || start > end) {
                return { success: false, result: `Invalid range ${args.startLine}-${args.endLine}. Document has ${lines.length} lines.`, documentChanged: false };
            }
            const result = lines.slice(start - 1, end).map((line, index) => `${start + index}: ${line}`).join('\n');
            return { success: true, result, documentChanged: false };
        }

        case 'get_line_count': {
            const count = doc.content.split('\n').length;
            return { success: true, result: `Document has ${count} lines.`, documentChanged: false };
        }

        // LaTeX structure tools
        case 'add_section':
            return insertLatexBlock(tenantId, `\\section{${args.title ?? ''}}`, args.content, args.afterSection);

        case 'add_subsection':
            return insertLatexBlock(tenantId, `\\subsection{${args.title ?? ''}}`, args.content, args.afterSection);

        case 'add_paragraph':
            return insertLatexBlock(tenantId, '', args.text, args.afterSection);

        case 'add_figure': {
            const width = args.width || '0.8\\textwidth';
            const imagePath = args.imagePath || 'example-image';
            const caption = args.caption || 'Figure';
            const label = args.label || `fig:${caption.toLowerCase().replace(/\s+/g, '-').substring(0, 20)}`;
            const block = [
                '\\begin{figure}[htbp]',
                '  \\centering',
                `  \\includegraphics[width=${width}]{${imagePath}}`,
                `  \\caption{${caption}}`,
                `  \\label{${label}}`,
                '\\end{figure}',
            ].join('\n');
            return insertLatexBlock(tenantId, block);
        }

        case 'add_table': {
            if (!args.headers || !args.rows) {
                return { success: false, result: 'add_table requires "headers" and "rows".', documentChanged: false };
            }
            const headers = args.headers.split(',').map(h => h.trim());
            const rows = args.rows.split(';').map(row => row.split(',').map(cell => cell.trim()));
            const colSpec = headers.map(() => 'c').join('|');
            const headerRow = `${headers.join(' & ')} \\\\`;
            const dataRows = rows.map(row => `${row.join(' & ')} \\\\`).join('\n    ');
            const label = args.label || 'tab:data';
            const caption = args.caption || 'Table';
            const block = [
                '\\begin{table}[htbp]',
                '  \\centering',
                `  \\caption{${caption}}`,
                `  \\label{${label}}`,
                `  \\begin{tabular}{|${colSpec}|}`,
                '    \\hline',
                `    ${headerRow}`,
                '    \\hline',
                `    ${dataRows}`,
                '    \\hline',
                '  \\end{tabular}',
                '\\end{table}',
            ].join('\n');
            return insertLatexBlock(tenantId, block);
        }

        case 'add_equation': {
            if (!args.latex) {
                return { success: false, result: 'add_equation requires "latex".', documentChanged: false };
            }
            const label = args.label ? `\\label{${args.label}}` : '';
            const block = [
                '\\begin{equation}',
                `  ${args.latex}`,
                label ? `  ${label}` : '',
                '\\end{equation}',
            ].filter(Boolean).join('\n');
            return insertLatexBlock(tenantId, block);
        }

        case 'add_itemize': {
            const items = (args.items || '').split(';').map(item => item.trim()).filter(Boolean);
            if (items.length === 0) {
                return { success: false, result: 'add_itemize requires at least one item.', documentChanged: false };
            }
            const block = `\\begin{itemize}\n${items.map(item => `  \\item ${item}`).join('\n')}\n\\end{itemize}`;
            return insertLatexBlock(tenantId, block);
        }

        case 'add_enumerate': {
            const items = (args.items || '').split(';').map(item => item.trim()).filter(Boolean);
            if (items.length === 0) {
                return { success: false, result: 'add_enumerate requires at least one item.', documentChanged: false };
            }
            const block = `\\begin{enumerate}\n${items.map(item => `  \\item ${item}`).join('\n')}\n\\end{enumerate}`;
            return insertLatexBlock(tenantId, block);
        }

        case 'add_package': {
            if (!args.packageName) {
                return { success: false, result: 'add_package requires "packageName".', documentChanged: false };
            }
            const d = store.get(tenantId);
            if (
                d.content.includes(`\\usepackage{${args.packageName}}`) ||
                (d.content.includes('\\usepackage[') && d.content.includes(`]{${args.packageName}}`))
            ) {
                return { success: true, result: `Package ${args.packageName} is already included.`, documentChanged: false };
            }
            store.pushHistory(tenantId);
            const pkg = args.options
                ? `\\usepackage[${args.options}]{${args.packageName}}`
                : `\\usepackage{${args.packageName}}`;
            const newContent = d.content.replace('\\begin{document}', `${pkg}\n\n\\begin{document}`);
            d.content = newContent;
            d.files[d.activeFile] = newContent;
            d.lastModified = Date.now();
            return { success: true, result: `Added package: ${pkg}`, documentChanged: true };
        }

        case 'set_title':
            return replaceOrInsertCommand(tenantId, 'title', args.title ?? '');

        case 'set_author':
            return replaceOrInsertCommand(tenantId, 'author', args.author ?? '');

        case 'add_abstract': {
            if (!args.text) {
                return { success: false, result: 'add_abstract requires "text".', documentChanged: false };
            }
            const d = store.get(tenantId);
            store.pushHistory(tenantId);

            const abstractBlock = `\\begin{abstract}\n${args.text}\n\\end{abstract}`;
            if (d.content.includes('\\begin{abstract}')) {
                d.content = d.content.replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/, abstractBlock);
            } else {
                const anchor = d.content.includes('\\maketitle') ? '\\maketitle' : '\\begin{document}';
                d.content = d.content.replace(anchor, `${anchor}\n\n${abstractBlock}`);
            }
            d.files[d.activeFile] = d.content;
            d.lastModified = Date.now();
            return { success: true, result: 'Abstract added/updated.', documentChanged: true };
        }

        case 'add_citation': {
            if (!args.key) {
                return { success: false, result: 'add_citation requires "key".', documentChanged: false };
            }
            const citation = `\\cite{${args.key}}`;
            if (args.afterText) {
                const d = store.get(tenantId);
                store.pushHistory(tenantId);
                d.content = d.content.replace(args.afterText, `${args.afterText} ${citation}`);
                d.files[d.activeFile] = d.content;
                d.lastModified = Date.now();
                return { success: true, result: `Added citation ${citation} after "${args.afterText}".`, documentChanged: true };
            }
            return insertLatexBlock(tenantId, citation);
        }

        // Tenant file tools
        case 'list_files': {
            const files = Object.keys(doc.files);
            return { success: true, result: `Files: ${files.join(', ')}. Active: ${doc.activeFile}`, documentChanged: false };
        }

        case 'create_file': {
            if (!args.filename) {
                return { success: false, result: 'create_file requires "filename".', documentChanged: false };
            }
            const d = store.get(tenantId);
            if (d.files[args.filename]) {
                return { success: false, result: `File "${args.filename}" already exists.`, documentChanged: false };
            }
            d.files[args.filename] = args.content || '';
            d.lastModified = Date.now();
            return { success: true, result: `Created file "${args.filename}".`, documentChanged: false };
        }

        case 'delete_file': {
            if (!args.filename) {
                return { success: false, result: 'delete_file requires "filename".', documentChanged: false };
            }
            const d = store.get(tenantId);
            if (args.filename === d.activeFile) {
                return { success: false, result: `Cannot delete the active file "${args.filename}".`, documentChanged: false };
            }
            if (!d.files[args.filename]) {
                return { success: false, result: `File "${args.filename}" not found.`, documentChanged: false };
            }
            delete d.files[args.filename];
            d.lastModified = Date.now();
            return { success: true, result: `Deleted file "${args.filename}".`, documentChanged: false };
        }

        case 'get_file_content': {
            if (!args.filename) {
                return { success: false, result: 'get_file_content requires "filename".', documentChanged: false };
            }
            const content = doc.files[args.filename];
            if (content === undefined) {
                return { success: false, result: `File "${args.filename}" not found.`, documentChanged: false };
            }
            return { success: true, result: content, documentChanged: false };
        }

        case 'set_file_content': {
            if (!args.filename) {
                return { success: false, result: 'set_file_content requires "filename".', documentChanged: false };
            }
            const d = store.get(tenantId);
            const newContent = args.content ?? '';
            if (args.filename === d.activeFile && looksLikeTexFile(args.filename)) {
                const validation = validateLatexDocumentStructure(newContent);
                if (!validation.ok) {
                    return { success: false, result: `set_file_content rejected for "${args.filename}": ${validation.reason}`, documentChanged: false };
                }
            }
            d.files[args.filename] = newContent;
            if (args.filename === d.activeFile) {
                store.pushHistory(tenantId);
                d.content = d.files[args.filename];
            }
            d.lastModified = Date.now();
            return { success: true, result: `Updated file "${args.filename}".`, documentChanged: args.filename === d.activeFile };
        }

        // Workspace tools
        case 'workspace_list_directory':
            return await workspaceListDirectory(args);

        case 'workspace_read_file':
            return await workspaceReadFile(args);

        case 'workspace_write_file':
            return await workspaceWriteFile(args);

        case 'workspace_append_file':
            return await workspaceAppendFile(args);

        case 'workspace_create_directory':
            return await workspaceCreateDirectory(args);

        case 'workspace_delete_path':
            return await workspaceDeletePath(args);

        case 'workspace_move_path':
            return await workspaceMovePath(args);

        case 'workspace_search_paths':
            return await workspaceSearchPaths(args);

        case 'workspace_grep_content':
            return await workspaceGrepContent(args);

        case 'workspace_run_command':
            return await workspaceRunCommand(args);

        // Utility tools
        case 'undo': {
            const previous = store.undo(tenantId);
            if (previous === null) {
                return { success: false, result: 'Nothing to undo.', documentChanged: false };
            }
            return { success: true, result: 'Undid last change.', documentChanged: true };
        }

        case 'get_word_count': {
            const stripped = doc.content
                .replace(/\\[a-zA-Z]+(\{[^}]*\})?/g, '')
                .replace(/[{}\\$%&_^~#]/g, '')
                .replace(/\s+/g, ' ')
                .trim();
            const count = stripped ? stripped.split(/\s+/).length : 0;
            return { success: true, result: `Word count: ${count}`, documentChanged: false };
        }

        case 'search_document': {
            if (!args.query) {
                return { success: false, result: 'search_document requires "query".', documentChanged: false };
            }
            const isRegex = asBoolean(args.isRegex);
            const lines = doc.content.split('\n');
            const matches: string[] = [];

            let regex: RegExp | null = null;
            if (isRegex) {
                try {
                    regex = new RegExp(args.query);
                } catch {
                    return { success: false, result: 'Invalid regex pattern.', documentChanged: false };
                }
            }

            for (let index = 0; index < lines.length; index++) {
                const line = lines[index];
                const found = regex ? regex.test(line) : line.includes(args.query);
                if (found) {
                    matches.push(`Line ${index + 1}: ${line}`);
                }
            }

            if (matches.length === 0) {
                return { success: true, result: 'No matches found.', documentChanged: false };
            }

            return { success: true, result: `Found ${matches.length} match(es):\n${matches.join('\n')}`, documentChanged: false };
        }

        default:
            return { success: false, result: `Unknown tool: ${toolName}`, documentChanged: false };
    }
}

function insertLatexBlock(
    tenantId: string,
    block: string,
    content?: string,
    afterSection?: string
): ToolResult {
    const store = getTenantStore();
    const doc = store.get(tenantId);
    store.pushHistory(tenantId);

    const fullBlock = content ? `${block}\n${content}` : block;
    let newContent: string;

    if (afterSection) {
        const sectionRegex = new RegExp(
            `(\\\\(?:section|subsection|subsubsection)\\{${escapeRegex(afterSection)}\\}[^\\n]*\\n)`,
            'i'
        );
        const match = doc.content.match(sectionRegex);
        if (match && match.index !== undefined) {
            const insertPos = match.index + match[0].length;
            newContent = doc.content.substring(0, insertPos) + '\n' + fullBlock + '\n' + doc.content.substring(insertPos);
        } else {
            newContent = doc.content.replace('\\end{document}', `${fullBlock}\n\n\\end{document}`);
        }
    } else {
        newContent = doc.content.replace('\\end{document}', `${fullBlock}\n\n\\end{document}`);
    }

    const d = store.get(tenantId);
    d.content = newContent;
    d.files[d.activeFile] = newContent;
    d.lastModified = Date.now();

    return { success: true, result: 'Inserted LaTeX block.', documentChanged: true };
}

function replaceOrInsertCommand(tenantId: string, command: string, value: string): ToolResult {
    const store = getTenantStore();
    const doc = store.get(tenantId);
    store.pushHistory(tenantId);

    const regex = new RegExp(`\\\\${command}\\{[^}]*\\}`);
    const newContent = regex.test(doc.content)
        ? doc.content.replace(regex, `\\${command}{${value}}`)
        : doc.content.replace('\\begin{document}', `\\${command}{${value}}\n\n\\begin{document}`);

    const d = store.get(tenantId);
    d.content = newContent;
    d.files[d.activeFile] = newContent;
    d.lastModified = Date.now();

    return { success: true, result: `Set \\${command}{${value}}.`, documentChanged: true };
}

async function workspaceListDirectory(args: Record<string, string>): Promise<ToolResult> {
    try {
        const relativePath = args.path || '.';
        const recursive = asBoolean(args.recursive);
        const maxEntries = asBoundedInt(args.maxEntries, DEFAULT_LIST_MAX_ENTRIES, 1, 2_000);
        const targetPath = resolveWorkspacePath(relativePath);
        const stats = await fs.stat(targetPath);

        if (!stats.isDirectory()) {
            return { success: false, result: `Path "${relativePath}" is not a directory.`, documentChanged: false };
        }

        const entries: string[] = [];
        if (recursive) {
            const stack: string[] = [targetPath];
            while (stack.length > 0 && entries.length < maxEntries) {
                const current = stack.pop();
                if (!current) break;
                const dirents = await fs.readdir(current, { withFileTypes: true });
                dirents.sort((a, b) => a.name.localeCompare(b.name));
                for (const dirent of dirents) {
                    if (entries.length >= maxEntries) break;
                    const absolute = path.join(current, dirent.name);
                    const relative = toWorkspaceRelativePath(absolute);
                    entries.push(`${dirent.isDirectory() ? '[dir]' : '[file]'} ${relative}`);
                    if (dirent.isDirectory()) {
                        stack.push(absolute);
                    }
                }
            }
        } else {
            const dirents = await fs.readdir(targetPath, { withFileTypes: true });
            dirents.sort((a, b) => a.name.localeCompare(b.name));
            const base = normalizeRelativePath(relativePath);
            for (const dirent of dirents.slice(0, maxEntries)) {
                const joined = normalizeRelativePath(path.posix.join(base, dirent.name));
                entries.push(`${dirent.isDirectory() ? '[dir]' : '[file]'} ${joined}`);
            }
        }

        if (entries.length === 0) {
            return { success: true, result: `No entries in "${relativePath}".`, documentChanged: false };
        }

        return { success: true, result: entries.join('\n'), documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_list_directory', error);
    }
}

async function workspaceReadFile(args: Record<string, string>): Promise<ToolResult> {
    try {
        if (!args.path) {
            return { success: false, result: 'workspace_read_file requires "path".', documentChanged: false };
        }
        const filePath = resolveWorkspacePath(args.path);
        const stats = await fs.stat(filePath);
        if (stats.isDirectory()) {
            return { success: false, result: `Path "${args.path}" is a directory, not a file.`, documentChanged: false };
        }

        const content = await fs.readFile(filePath, 'utf8');
        if (content.length > MAX_FILE_READ_CHARS) {
            return {
                success: true,
                result: `${content.slice(0, MAX_FILE_READ_CHARS)}\n\n[truncated ${content.length - MAX_FILE_READ_CHARS} chars]`,
                documentChanged: false,
            };
        }
        return { success: true, result: content, documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_read_file', error);
    }
}

async function workspaceWriteFile(args: Record<string, string>): Promise<ToolResult> {
    try {
        if (!args.path) {
            return { success: false, result: 'workspace_write_file requires "path".', documentChanged: false };
        }
        const filePath = resolveWorkspacePath(args.path);
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        await fs.writeFile(filePath, args.content ?? '', 'utf8');
        return { success: true, result: `Wrote file "${normalizeRelativePath(args.path)}".`, documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_write_file', error);
    }
}

async function workspaceAppendFile(args: Record<string, string>): Promise<ToolResult> {
    try {
        if (!args.path) {
            return { success: false, result: 'workspace_append_file requires "path".', documentChanged: false };
        }
        const filePath = resolveWorkspacePath(args.path);
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        await fs.appendFile(filePath, args.content ?? '', 'utf8');
        return { success: true, result: `Appended to file "${normalizeRelativePath(args.path)}".`, documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_append_file', error);
    }
}

async function workspaceCreateDirectory(args: Record<string, string>): Promise<ToolResult> {
    try {
        if (!args.path) {
            return { success: false, result: 'workspace_create_directory requires "path".', documentChanged: false };
        }
        const dirPath = resolveWorkspacePath(args.path);
        await fs.mkdir(dirPath, { recursive: true });
        return { success: true, result: `Created directory "${normalizeRelativePath(args.path)}".`, documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_create_directory', error);
    }
}

async function workspaceDeletePath(args: Record<string, string>): Promise<ToolResult> {
    try {
        if (!args.path) {
            return { success: false, result: 'workspace_delete_path requires "path".', documentChanged: false };
        }
        const normalized = normalizeRelativePath(args.path);
        if (normalized === '.') {
            return { success: false, result: 'Refusing to delete workspace root.', documentChanged: false };
        }

        const targetPath = resolveWorkspacePath(args.path);
        const stats = await fs.stat(targetPath);
        const recursive = asBoolean(args.recursive);

        if (stats.isDirectory() && !recursive) {
            return { success: false, result: 'Path is a directory. Set recursive="true" to delete directories.', documentChanged: false };
        }

        await fs.rm(targetPath, { recursive, force: false });
        return { success: true, result: `Deleted "${normalized}".`, documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_delete_path', error);
    }
}

async function workspaceMovePath(args: Record<string, string>): Promise<ToolResult> {
    try {
        if (!args.fromPath || !args.toPath) {
            return { success: false, result: 'workspace_move_path requires "fromPath" and "toPath".', documentChanged: false };
        }
        const fromPath = resolveWorkspacePath(args.fromPath);
        const toPath = resolveWorkspacePath(args.toPath);
        await fs.mkdir(path.dirname(toPath), { recursive: true });
        await fs.rename(fromPath, toPath);
        return {
            success: true,
            result: `Moved "${normalizeRelativePath(args.fromPath)}" -> "${normalizeRelativePath(args.toPath)}".`,
            documentChanged: false,
        };
    } catch (error) {
        return workspaceErrorResult('workspace_move_path', error);
    }
}

async function workspaceSearchPaths(args: Record<string, string>): Promise<ToolResult> {
    try {
        const query = (args.query || '').trim().toLowerCase();
        if (!query) {
            return { success: false, result: 'workspace_search_paths requires non-empty "query".', documentChanged: false };
        }

        const maxResults = asBoundedInt(args.maxResults, DEFAULT_SEARCH_MAX_RESULTS, 1, 2_000);
        const workspaceRoot = getWorkspaceRoot();
        const stack: string[] = [workspaceRoot];
        const matches: string[] = [];

        while (stack.length > 0 && matches.length < maxResults) {
            const current = stack.pop();
            if (!current) break;
            const dirents = await fs.readdir(current, { withFileTypes: true });
            dirents.sort((a, b) => a.name.localeCompare(b.name));

            for (const dirent of dirents) {
                if (matches.length >= maxResults) break;
                const absolute = path.join(current, dirent.name);
                const relative = toWorkspaceRelativePath(absolute);
                if (relative.toLowerCase().includes(query)) {
                    matches.push(`${dirent.isDirectory() ? '[dir]' : '[file]'} ${relative}`);
                }
                if (dirent.isDirectory()) {
                    stack.push(absolute);
                }
            }
        }

        if (matches.length === 0) {
            return { success: true, result: 'No matching paths found.', documentChanged: false };
        }

        return { success: true, result: matches.join('\n'), documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_search_paths', error);
    }
}

async function workspaceGrepContent(args: Record<string, string>): Promise<ToolResult> {
    try {
        const query = args.query || '';
        if (!query) {
            return { success: false, result: 'workspace_grep_content requires "query".', documentChanged: false };
        }

        const scopedPath = args.path || '.';
        const isRegex = asBoolean(args.isRegex);
        const maxResults = asBoundedInt(args.maxResults, DEFAULT_SEARCH_MAX_RESULTS, 1, 2_000);
        const targetPath = resolveWorkspacePath(scopedPath);
        const targetStats = await fs.stat(targetPath);

        let regex: RegExp | null = null;
        if (isRegex) {
            try {
                regex = new RegExp(query);
            } catch {
                return { success: false, result: 'Invalid regex pattern.', documentChanged: false };
            }
        }

        const matches: string[] = [];
        const filesToScan: string[] = [];
        if (targetStats.isFile()) {
            filesToScan.push(targetPath);
        } else {
            await collectFilesRecursively(targetPath, filesToScan, maxResults * 10);
        }

        for (const filePath of filesToScan) {
            if (matches.length >= maxResults) break;
            if (shouldSkipFileForTextSearch(filePath)) continue;

            let content: string;
            try {
                content = await fs.readFile(filePath, 'utf8');
            } catch {
                continue;
            }

            const lines = content.split(/\r?\n/);
            const relative = toWorkspaceRelativePath(filePath);
            for (let index = 0; index < lines.length; index++) {
                if (matches.length >= maxResults) break;
                const line = lines[index];
                const found = regex ? regex.test(line) : line.includes(query);
                if (found) {
                    matches.push(`${relative}:${index + 1}: ${line}`);
                }
            }
        }

        if (matches.length === 0) {
            return { success: true, result: 'No content matches found.', documentChanged: false };
        }

        return { success: true, result: matches.join('\n'), documentChanged: false };
    } catch (error) {
        return workspaceErrorResult('workspace_grep_content', error);
    }
}

async function workspaceRunCommand(args: Record<string, string>): Promise<ToolResult> {
    try {
        const command = args.command || '';
        if (!command.trim()) {
            return { success: false, result: 'workspace_run_command requires "command".', documentChanged: false };
        }

        const cwd = resolveWorkspacePath(args.cwd || '.');
        const timeoutMs = asBoundedInt(args.timeoutMs, 120_000, 1_000, 600_000);
        const { stdout, stderr } = await execAsync(command, {
            cwd,
            timeout: timeoutMs,
            maxBuffer: 1024 * 1024,
        });

        const output = formatCommandOutput(stdout, stderr);
        return { success: true, result: output || 'Command completed with no output.', documentChanged: false };
    } catch (error) {
        const err = error as Error & { stdout?: string; stderr?: string; code?: number | string; signal?: string };
        const output = formatCommandOutput(err.stdout || '', err.stderr || '');
        const codePart = err.code !== undefined ? ` (exit: ${String(err.code)})` : '';
        const signalPart = err.signal ? ` (signal: ${err.signal})` : '';
        const message = err.message ? `\n${err.message}` : '';
        return {
            success: false,
            result: `Command failed${codePart}${signalPart}.${message}${output ? `\n\n${output}` : ''}`,
            documentChanged: false,
        };
    }
}

function getWorkspaceRoot(): string {
    return path.resolve(process.cwd(), process.env.OVERLEAF_ROOT || DEFAULT_WORKSPACE_ROOT);
}

function resolveWorkspacePath(relativePath: string): string {
    const workspaceRoot = getWorkspaceRoot();
    const requested = relativePath || '.';
    const resolved = path.resolve(workspaceRoot, requested);
    const relative = path.relative(workspaceRoot, resolved);

    if (relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error(`Path "${requested}" escapes workspace root.`);
    }

    return resolved;
}

function toWorkspaceRelativePath(absolutePath: string): string {
    const relative = path.relative(getWorkspaceRoot(), absolutePath);
    return normalizeRelativePath(relative || '.');
}

function normalizeRelativePath(relativePath: string): string {
    const normalized = relativePath.replace(/\\/g, '/');
    return normalized === '' ? '.' : normalized;
}

function asBoolean(value: string | undefined, defaultValue = false): boolean {
    if (value === undefined) return defaultValue;
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on';
}

function asBoundedInt(value: string | undefined, fallback: number, min: number, max: number): number {
    const parsed = value !== undefined ? parseInt(value, 10) : NaN;
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(Math.max(parsed, min), max);
}

function formatCommandOutput(stdout: string, stderr: string): string {
    const joined = [
        stdout ? `stdout:\n${stdout}` : '',
        stderr ? `stderr:\n${stderr}` : '',
    ].filter(Boolean).join('\n\n');

    if (!joined) return '';
    if (joined.length <= MAX_COMMAND_OUTPUT_CHARS) return joined;
    return `${joined.slice(0, MAX_COMMAND_OUTPUT_CHARS)}\n\n[truncated ${joined.length - MAX_COMMAND_OUTPUT_CHARS} chars]`;
}

function workspaceErrorResult(toolName: string, error: unknown): ToolResult {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, result: `${toolName} failed: ${message}`, documentChanged: false };
}

async function collectFilesRecursively(dirPath: string, out: string[], maxFiles: number): Promise<void> {
    const stack: string[] = [dirPath];
    while (stack.length > 0 && out.length < maxFiles) {
        const current = stack.pop();
        if (!current) break;
        const dirents = await fs.readdir(current, { withFileTypes: true });
        for (const dirent of dirents) {
            if (out.length >= maxFiles) break;
            const absolute = path.join(current, dirent.name);
            if (dirent.isDirectory()) {
                stack.push(absolute);
            } else if (dirent.isFile()) {
                out.push(absolute);
            }
        }
    }
}

function shouldSkipFileForTextSearch(filePath: string): boolean {
    const extension = path.extname(filePath).toLowerCase();
    const binaryExtensions = new Set([
        '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp', '.ico',
        '.pdf', '.zip', '.gz', '.tar', '.7z', '.rar',
        '.woff', '.woff2', '.ttf', '.eot',
        '.mp3', '.mp4', '.mov', '.avi',
        '.exe', '.dll', '.so', '.dylib',
    ]);
    return binaryExtensions.has(extension);
}

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function looksLikeTexFile(filename: string): boolean {
    return filename.toLowerCase().endsWith('.tex');
}

function validateLatexDocumentStructure(content: string): { ok: true } | { ok: false; reason: string } {
    const trimmed = content.trim();
    if (!trimmed) {
        return { ok: false, reason: 'content is empty' };
    }

    if (!trimmed.includes('\\begin{document}')) {
        return { ok: false, reason: 'missing \\begin{document}' };
    }

    if (!trimmed.includes('\\end{document}')) {
        return { ok: false, reason: 'missing \\end{document}' };
    }

    const beginIndex = trimmed.indexOf('\\begin{document}');
    const endIndex = trimmed.lastIndexOf('\\end{document}');
    if (beginIndex >= endIndex) {
        return { ok: false, reason: '\\begin{document} must appear before \\end{document}' };
    }

    return { ok: true };
}
