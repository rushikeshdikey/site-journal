import { Errors } from './errors.js';

/**
 * Rule for editing / deleting user-created rows:
 *   - owner:      unrestricted within their tenant
 *   - supervisor: only rows they created
 */
export function assertCanMutate(
  actorRole: string,
  actorId: string,
  rowCreatorId: string,
): void {
  if (actorRole === 'owner') return;
  if (rowCreatorId === actorId) return;
  throw Errors.forbidden('you can only edit or delete rows you created');
}
