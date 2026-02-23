/**
 * Tenant Middleware
 * Extracts or assigns tenantId from request headers/cookies.
 * For dev: auto-generates a UUID tenantId on first visit.
 */

import { v4 as uuidv4 } from 'uuid';
import { NextRequest } from 'next/server';

const TENANT_COOKIE_NAME = 'vibe_tenant_id';

/**
 * Extract tenantId from request.
 * Priority: header > cookie > generate new
 */
export function extractTenantId(request: NextRequest): string {
    // 1. Check header (for API calls from authenticated clients)
    const headerTenantId = request.headers.get('x-tenant-id');
    if (headerTenantId) return headerTenantId;

    // 2. Check cookie
    const cookieTenantId = request.cookies.get(TENANT_COOKIE_NAME)?.value;
    if (cookieTenantId) return cookieTenantId;

    // 3. Generate new tenantId
    return uuidv4();
}

/**
 * Get the cookie name for tenant tracking
 */
export function getTenantCookieName(): string {
    return TENANT_COOKIE_NAME;
}
