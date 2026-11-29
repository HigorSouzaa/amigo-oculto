import type { UpdateFilter } from "mongodb";
import { NextResponse } from "next/server";
import { body, fail, safeError } from "@/lib/api";
import { collection, isLocalStore, localFind, localUpdate, type Group } from "@/lib/db";
import { validateFixedAssignments, type FixedAssignment } from "@/lib/draw";
import { currentSession, originAllowed } from "@/lib/security";

type Params = { params: Promise<{ id: string }> };

function parseAssignments(value: unknown): FixedAssignment[] | null {
  if (!Array.isArray(value) || value.length > 500) return null;
  const result: FixedAssignment[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const pair = item as Record<string, unknown>;
    if (typeof pair.giverId !== "string" || pair.giverId.length < 1 || pair.giverId.length > 100 || typeof pair.recipientId !== "string" || pair.recipientId.length < 1 || pair.recipientId.length > 100) return null;
    result.push({ giverId: pair.giverId, recipientId: pair.recipientId });
  }
  return result;
}

export async function PUT(request: Request, { params }: Params) {
  if (!(await originAllowed())) return fail(403, "ORIGIN_FORBIDDEN", "Origem não permitida.");
  if (!(await currentSession("admin"))) return fail(401, "UNAUTHORIZED", "Entre como organizador.");
  try {
    const { id } = await params;
    const data = await body(request);
    const fixedAssignments = parseAssignments(data?.fixedAssignments);
    if (!fixedAssignments) return fail(400, "INVALID_INPUT", "Informe uma lista válida de combinações garantidas.");

    const group = isLocalStore() ? await localFind(item => item._id === id) : await (await collection()).findOne({ _id: id });
    if (!group) return fail(404, "GROUP_NOT_FOUND", "Grupo não encontrado.");
    if (group.status !== "open") return fail(409, "GROUP_CLOSED", "Reorganize o sorteio antes de alterar combinações garantidas.");
    if (fixedAssignments.length && !validateFixedAssignments(group.participants.map(participant => participant.id), fixedAssignments)) return fail(409, "INVALID_FIXED_ASSIGNMENTS", "Essas combinações não permitem um sorteio completo sem autoatribuições. Revise os pares e tente novamente.");

    if (isLocalStore()) {
      let saved = false;
      await localUpdate(id, current => {
        if (current.status !== "open" || JSON.stringify(current.participants) !== JSON.stringify(group.participants) || JSON.stringify(current.fixedAssignments ?? []) !== JSON.stringify(group.fixedAssignments ?? [])) return;
        if (fixedAssignments.length && !validateFixedAssignments(current.participants.map(participant => participant.id), fixedAssignments)) return;
        current.fixedAssignments = fixedAssignments.length ? fixedAssignments : undefined;
        saved = true;
      });
      if (!saved) return fail(409, "GROUP_CHANGED", "O grupo mudou. Atualize o painel e tente novamente.");
    } else {
      const groups = await collection();
      const filter: Record<string, unknown> = { _id: id, status: "open", participants: group.participants };
      filter.fixedAssignments = group.fixedAssignments === undefined ? { $exists: false } : group.fixedAssignments;
      const update: UpdateFilter<Group> = fixedAssignments.length ? { $set: { fixedAssignments } } : { $unset: { fixedAssignments: "" } };
      const saved = await groups.updateOne(filter, update);
      if (!saved.modifiedCount) {
        const desired: Record<string, unknown> = { _id: id, status: "open", participants: group.participants };
        desired.fixedAssignments = fixedAssignments.length ? fixedAssignments : { $exists: false };
        if (!(await groups.findOne(desired, { projection: { _id: 1 } }))) return fail(409, "GROUP_CHANGED", "O grupo mudou. Atualize o painel e tente novamente.");
      }
    }

    return NextResponse.json({ fixedAssignments });
  } catch (error) { return safeError(error); }
}
