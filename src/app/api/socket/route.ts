/**
 * Socket.IO API handler for Next.js.
 * Initializes the Socket.IO server on first request.
 */

import { NextResponse } from 'next/server';
import { initSocketServer } from '@/lib/socket/socketServer';

export async function GET() {
    // Socket.IO initialization happens through the custom server.
    // This endpoint exists as a health check.
    return NextResponse.json({
        status: 'Socket.IO is configured',
        info: 'Real-time sync is managed through the Socket.IO path /api/socketio',
    });
}
