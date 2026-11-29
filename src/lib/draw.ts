import { randomInt } from "node:crypto";

export type FixedAssignment = { giverId: string; recipientId: string };

function shuffled<T>(values: T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = randomInt(index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/** Creates a randomized perfect assignment that respects fixed pairs and has no self-assignments. */
export function createAssignment(participantIds: string[], fixedAssignments: FixedAssignment[] = []): Map<string, string> | null {
  if (participantIds.length < 2 || new Set(participantIds).size !== participantIds.length) return null;
  const ids = new Set(participantIds);
  const fixedGivers = new Set<string>();
  const fixedRecipients = new Set<string>();
  const result = new Map<string, string>();

  for (const pair of fixedAssignments) {
    if (!ids.has(pair.giverId) || !ids.has(pair.recipientId) || pair.giverId === pair.recipientId || fixedGivers.has(pair.giverId) || fixedRecipients.has(pair.recipientId)) return null;
    fixedGivers.add(pair.giverId);
    fixedRecipients.add(pair.recipientId);
    result.set(pair.giverId, pair.recipientId);
  }

  const givers = shuffled(participantIds.filter(id => !fixedGivers.has(id)));
  const recipients = participantIds.filter(id => !fixedRecipients.has(id));
  if (givers.length !== recipients.length) return null;

  const candidates = new Map(givers.map(giver => [giver, shuffled(recipients.filter(recipient => recipient !== giver))]));
  const ownerByRecipient = new Map<string, string>();

  function augment(giver: string, seen: Set<string>): boolean {
    for (const recipient of candidates.get(giver) ?? []) {
      if (seen.has(recipient)) continue;
      seen.add(recipient);
      const previousGiver = ownerByRecipient.get(recipient);
      if (!previousGiver || augment(previousGiver, seen)) {
        ownerByRecipient.set(recipient, giver);
        return true;
      }
    }
    return false;
  }

  for (const giver of givers) if (!augment(giver, new Set())) return null;
  for (const [recipient, giver] of ownerByRecipient) result.set(giver, recipient);
  return result.size === participantIds.length ? result : null;
}

export function validateFixedAssignments(participantIds: string[], fixedAssignments: FixedAssignment[]): boolean {
  return createAssignment(participantIds, fixedAssignments) !== null;
}
