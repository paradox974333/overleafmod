"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

/**
 * Hook for Socket.IO connection — manages real-time document sync.
 */
export function useSocket(tenantId: string | null) {
    const socketRef = useRef<Socket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [lastUpdate, setLastUpdate] = useState<{ content: string; source: string } | null>(null);

    useEffect(() => {
        if (!tenantId) return;

        // Connect to Socket.IO
        const socket = io({
            path: '/api/socketio',
            addTrailingSlash: false,
        });

        socketRef.current = socket;

        socket.on('connect', () => {
            setIsConnected(true);
            socket.emit('join', tenantId);
        });

        socket.on('disconnect', () => {
            setIsConnected(false);
        });

        // Listen for document updates from other clients or server
        socket.on('doc:update', (data: { content: string; source: string }) => {
            setLastUpdate(data);
        });

        socket.on('doc:compile', (data: { success: boolean; errors?: string[] }) => {
            // Could dispatch to EditorContext or a compile result store
            console.log('[Socket] Compile result:', data);
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [tenantId]);

    /**
     * Send a document patch to other clients
     */
    const sendPatch = useCallback((content: string) => {
        if (socketRef.current && tenantId) {
            socketRef.current.emit('doc:patch', { tenantId, content });
        }
    }, [tenantId]);

    /**
     * Send cursor position
     */
    const sendCursor = useCallback((position: number, userId: string) => {
        if (socketRef.current && tenantId) {
            socketRef.current.emit('doc:cursor', { tenantId, position, userId });
        }
    }, [tenantId]);

    return {
        isConnected,
        lastUpdate,
        sendPatch,
        sendCursor,
        socket: socketRef.current,
    };
}
