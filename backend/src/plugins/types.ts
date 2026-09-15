import type { Role } from '@site-journal/common';

declare module 'fastify' {
  interface FastifyRequest {
    requestId: string;
    tenantId?: string;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; tenantId: string; role: Role };
    user: SessionUser;
  }
}

export interface SessionUser {
  sub: string;
  tenantId: string;
  role: Role;
  iat: number;
  exp: number;
}
