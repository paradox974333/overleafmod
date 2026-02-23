/**
 * Socket.IO Server — Real-time document sync for VibeDocx.
 * Manages rooms by tenantId. Events:
 *  - doc:update  — push updated document content to all clients in tenant room
 *  - doc:patch   — client sends a patch (cursor position, typing)
 *  - doc:compile — push compile result (PDF or errors) to all clients
 */

import { Server as SocketIOServer } from 'socket.io';
import type { Server as HTTPServer } from 'http';

let io: SocketIOServer | null = null;

/**
 * Initialize Socket.IO server attached to the given HTTP server.
 * Safe to call multiple times — only initializes once.
 */
export function initSocketServer(httpServer: HTTPServer): SocketIOServer {
    if (io) return io;

    io = new SocketIOServer(httpServer, {
        path: '/api/socketio',
        addTrailingSlash: false,
        cors: {
            origin: '*',
            methods: ['GET', 'POST'],
        },
    });

    io.on('connection', (socket) => {
        console.log(`[Socket.IO] Client connected: ${socket.id}`);

        // Client joins a tenant room
        socket.on('join', (tenantId: string) => {
            socket.join(`tenant:${tenantId}`);
            console.log(`[Socket.IO] ${socket.id} joined room tenant:${tenantId}`);
        });

        // Client sends document patches (for collaborative editing)
        socket.on('doc:patch', (data: { tenantId: string; content: string }) => {
            // Broadcast to other clients in the same tenant room
            socket.to(`tenant:${data.tenantId}`).emit('doc:update', {
                content: data.content,
                source: socket.id,
            });
        });

        // Client sends cursor position
        socket.on('doc:cursor', (data: { tenantId: string; position: number; userId: string }) => {
            socket.to(`tenant:${data.tenantId}`).emit('doc:cursor', {
                position: data.position,
                userId: data.userId,
            });
        });

        socket.on('disconnect', () => {
            console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
        });
    });

    console.log('[Socket.IO] Server initialized');
    return io;
}

/**
 * Get the Socket.IO server instance.
 * Returns null if not yet initialized.
 */
export function getSocketServer(): SocketIOServer | null {
    return io;
}

/**
 * Emit a document update to all clients in a tenant room.
 * Called server-side after agent edits.
 */
export function emitDocumentUpdate(tenantId: string, content: string): void {
    if (io) {
        io.to(`tenant:${tenantId}`).emit('doc:update', {
            content,
            source: 'server',
        });
    }
}

/**
 * Emit a compile result to all clients in a tenant room.
 */
export function emitCompileResult(tenantId: string, result: { success: boolean; errors?: string[] }): void {
    if (io) {
        io.to(`tenant:${tenantId}`).emit('doc:compile', result);
    }
}
