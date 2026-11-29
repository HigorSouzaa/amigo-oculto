import { NextResponse } from "next/server";
import { fail, safeError } from "@/lib/api";
import { collection, isLocalStore, localDelete, localFind } from "@/lib/db";
import { currentSession, originAllowed } from "@/lib/security";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentSession("admin"))) return fail(401, "UNAUTHORIZED", "Entre como organizador.");
  try { const { id } = await params; const group = isLocalStore() ? await localFind(g=>g._id===id) : await (await collection()).findOne({ _id: id }); if (!group) return fail(404, "GROUP_NOT_FOUND", "Grupo não encontrado.");
    return NextResponse.json({ group: { id: group._id, name: group.name, status: group.status, reorganizationPending: group.participants.some(p => p.redrawNotice), participants: group.participants.map(p => ({ id: p.id, name: p.name, joinedAt: p.joinedAt })), fixedAssignments: group.fixedAssignments ?? [], joinUrl: `${process.env.APP_URL || new URL(_request.url).origin}/g/${group.token}` } });
  } catch (e) { return safeError(e); }
}
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await originAllowed())) return fail(403, "ORIGIN_FORBIDDEN", "Origem não permitida.");
  if (!(await currentSession("admin"))) return fail(401, "UNAUTHORIZED", "Entre como organizador.");
  try {
    const { id } = await params;
    const deleted = isLocalStore() ? await localDelete(id) : (await (await collection()).deleteOne({ _id: id })).deletedCount === 1;
    if (!deleted) return fail(404, "GROUP_NOT_FOUND", "Grupo não encontrado.");
    return NextResponse.json({ ok: true });
  } catch (e) { return safeError(e); }
}
