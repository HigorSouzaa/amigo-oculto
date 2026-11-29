import { NextResponse } from "next/server";
import { fail, safeError } from "@/lib/api";
import { collection, isLocalStore, localFind, localUpdate } from "@/lib/db";
import { createAssignment } from "@/lib/draw";
import { currentSession, originAllowed } from "@/lib/security";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await originAllowed())) return fail(403, "ORIGIN_FORBIDDEN", "Origem não permitida.");
  if (!(await currentSession("admin"))) return fail(401, "UNAUTHORIZED", "Entre como organizador.");
  try { const { id } = await params; const groups = isLocalStore() ? null : await collection(); const group = isLocalStore() ? await localFind(g=>g._id===id) : await groups!.findOne({ _id: id });
    if (!group) return fail(404, "GROUP_NOT_FOUND", "Grupo não encontrado.");
    if (group.status === "drawn") return fail(409, "ALREADY_DRAWN", "O sorteio deste grupo já foi realizado.");
    const n = group.participants.length; if (n < 2) return fail(409, "NOT_ENOUGH_PARTICIPANTS", "São necessárias pelo menos duas pessoas.");
    const recipientByParticipant = createAssignment(group.participants.map(participant => participant.id), group.fixedAssignments ?? []);
    if (!recipientByParticipant) return fail(409, "INVALID_FIXED_ASSIGNMENTS", "As combinações garantidas não permitem completar o sorteio. Remova ou ajuste algum par.");
    const participants = group.participants.map(participant => ({ ...participant, recipientId: recipientByParticipant.get(participant.id)! }));
    let closed = false;
    if (isLocalStore()) {
      await localUpdate(id, current => {
        if (current.status !== "open" || JSON.stringify(current.participants) !== JSON.stringify(group.participants) || JSON.stringify(current.fixedAssignments ?? []) !== JSON.stringify(group.fixedAssignments ?? [])) return;
        current.participants = participants; current.status = "drawn"; current.drawnAt = new Date(); closed = true;
      });
    } else {
      const filter: Record<string, unknown> = { _id: id, status: "open", participants: group.participants };
      filter.fixedAssignments = group.fixedAssignments === undefined ? { $exists: false } : group.fixedAssignments;
      closed = !!(await groups!.updateOne(filter, { $set: { participants, status: "drawn", drawnAt: new Date() } })).modifiedCount;
    }
    if (!closed) return fail(409, "GROUP_CHANGED", "O grupo mudou durante o sorteio. Atualize o painel e tente novamente.");
    return NextResponse.json({ ok: true });
  } catch (e) { return safeError(e); }
}
