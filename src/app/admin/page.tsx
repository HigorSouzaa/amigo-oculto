"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, CheckIcon, EditIcon, GiftIcon, Header, LinkIcon, PersonIcon, PlusIcon, RefreshIcon, SparkleIcon, TrashIcon } from "@/components/ui";

type Group = {
  id: string;
  name: string;
  status: "open" | "drawn";
  reorganizationPending?: boolean;
  participants: Array<{ id: string; name: string; joinedAt: string }>;
  fixedAssignments?: Array<{ giverId: string; recipientId: string }>;
  joinUrl: string;
};

export default function Dashboard() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [drawGroupId, setDrawGroupId] = useState<string | null>(null);
  const [deleteGroupId, setDeleteGroupId] = useState<string | null>(null);
  const [reorganizeGroupId, setReorganizeGroupId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<{ groupId: string; participantId: string; name: string } | null>(null);
  const [editName, setEditName] = useState("");
  const [newPin, setNewPin] = useState("");
  const [deleteParticipantTarget, setDeleteParticipantTarget] = useState<{ groupId: string; participantId: string; name: string } | null>(null);
  const [copiedGroupId, setCopiedGroupId] = useState<string | null>(null);
  const [selectedGivers, setSelectedGivers] = useState<Record<string, string>>({});
  const [selectedRecipients, setSelectedRecipients] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/groups");
      if (response.status === 401) { router.replace("/admin/login"); return; }
      if (!response.ok) { setError(await ApiError(response)); return; }
      const data = await response.json() as { groups: Array<{ id: string }> };
      const details = await Promise.all(data.groups.map(async item => {
        const detailResponse = await fetch(`/api/admin/groups/${item.id}`);
        if (!detailResponse.ok) throw new Error("Não foi possível carregar um dos grupos.");
        return (await detailResponse.json()).group as Group;
      }));
      setGroups(details);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar o painel.");
    } finally { setLoading(false); }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      if (!response.ok) { setError(await ApiError(response)); return; }
      setCreated(true); setShowCreate(false); setName(""); await load();
    } catch { setError("Não foi possível criar o grupo."); }
    finally { setBusy(false); }
  }

  async function draw(group: Group) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/groups/${group.id}/draw`, { method: "POST" });
      if (!response.ok) { setError(await ApiError(response)); return; }
      setDrawGroupId(null); await load();
    } catch { setError("Não foi possível realizar o sorteio."); }
    finally { setBusy(false); }
  }

  async function reorganize(group: Group) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/groups/${group.id}/reorganize`, { method: "POST" });
      if (!response.ok) { setError(await ApiError(response)); return; }
      setReorganizeGroupId(null); await load();
    } catch { setError("Não foi possível reabrir o grupo para um novo sorteio."); }
    finally { setBusy(false); }
  }

  async function updateFixedAssignments(group: Group, fixedAssignments: NonNullable<Group["fixedAssignments"]>) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/groups/${group.id}/fixed-pairs`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fixedAssignments }) });
      if (!response.ok) { setError(await ApiError(response)); return false; }
      await load();
      return true;
    } catch { setError("Não foi possível salvar as combinações garantidas."); return false; }
    finally { setBusy(false); }
  }

  async function addFixedAssignment(group: Group) {
    const giverId = selectedGivers[group.id]; const recipientId = selectedRecipients[group.id];
    if (!giverId || !recipientId) return;
    if (await updateFixedAssignments(group, [...(group.fixedAssignments ?? []), { giverId, recipientId }])) {
      setSelectedGivers(values => ({ ...values, [group.id]: "" }));
      setSelectedRecipients(values => ({ ...values, [group.id]: "" }));
    }
  }

  async function removeFixedAssignment(group: Group, giverId: string) {
    await updateFixedAssignments(group, (group.fixedAssignments ?? []).filter(pair => pair.giverId !== giverId));
  }

  async function saveParticipant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editTarget) return;
    setBusy(true); setError("");
    try {
      const payload: { name: string; pin?: string } = { name: editName };
      if (newPin) payload.pin = newPin;
      const response = await fetch(`/api/admin/groups/${editTarget.groupId}/participants/${editTarget.participantId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) { setError(await ApiError(response)); return; }
      setEditTarget(null); setNewPin(""); await load();
    } catch { setError("Não foi possível atualizar o participante."); }
    finally { setBusy(false); }
  }

  async function removeParticipant() {
    if (!deleteParticipantTarget) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/groups/${deleteParticipantTarget.groupId}/participants/${deleteParticipantTarget.participantId}`, { method: "DELETE" });
      if (!response.ok) { setError(await ApiError(response)); return; }
      setDeleteParticipantTarget(null); await load();
    } catch { setError("Não foi possível excluir o participante."); }
    finally { setBusy(false); }
  }

  async function removeGroup(group: Group) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/groups/${group.id}`, { method: "DELETE" });
      if (!response.ok) { setError(await ApiError(response)); return; }
      setDeleteGroupId(null); await load();
    } catch { setError("Não foi possível excluir o grupo."); }
    finally { setBusy(false); }
  }

  async function copy(group: Group) {
    try {
      await navigator.clipboard.writeText(group.joinUrl);
      setCopiedGroupId(group.id); setTimeout(() => setCopiedGroupId(current => current === group.id ? null : current), 2200);
    } catch { setError("Não foi possível copiar. Selecione e copie o link manualmente."); }
  }

  async function logout() { await fetch("/api/admin/logout", { method: "POST" }); router.replace("/admin/login"); }

  const drawTarget = groups.find(group => group.id === drawGroupId);
  const deleteTarget = groups.find(group => group.id === deleteGroupId);
  const reorganizeTarget = groups.find(group => group.id === reorganizeGroupId);

  return <>
    <Header caption={<button className="secondary" onClick={logout} style={{ height: 37, padding: "0 12px" }}>Sair</button>} />
    <main className="page"><section className="panel wide">
      <div className="dashboard-topbar"><div className="top-actions">
        <div className="group-heading"><div className="heading-mark"><GiftIcon className="gift-icon" /></div><div>
          <div className="eyebrow">Painel do organizador</div><h1 className="page-title" style={{ margin: "5px 0 0" }}>Seus grupos</h1>
        </div></div>
        <div className="dashboard-actions">
          <button className="secondary action-button new-group-button" onClick={() => { setShowCreate(value => !value); setName(""); }}><PlusIcon/><span>Novo grupo</span></button>
          <button className="secondary action-button refresh-button" onClick={() => void load()} disabled={loading}><RefreshIcon/><span>Atualizar</span></button>
        </div>
      </div></div>

      {error && <p className="message" role="alert" style={{ marginTop: 18 }}>{error}</p>}
      {showCreate && <div className="subpanel create-group-panel" style={{ marginTop: 24 }}>
        <h2>{created ? "Criar outro grupo" : "Criar um grupo"}</h2><p className="subtle">Defina um nome e compartilhe o convite com quem vai participar.</p>
        <form className="form" onSubmit={create}><div className="field"><label htmlFor="group">Nome do grupo</label><input id="group" required minLength={2} maxLength={80} value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Amigos do bairro" /></div><button className="primary" disabled={busy}>{busy ? "Criando…" : "Criar grupo"}</button></form>
      </div>}
      {loading ? <p className="quiet" role="status" style={{ marginTop: 24 }}>Carregando painel…</p> : groups.length ? <div className="group-list">
        {groups.map(group => <article className="group-card" key={group.id}>
          <div className="group-card-heading"><div className="group-heading"><div className="heading-mark"><GiftIcon className="gift-icon" /></div><div><div className="eyebrow">Grupo</div><h2 className="group-card-title">{group.name}</h2></div></div>
            <span className={`status-pill ${group.status === "drawn" ? "status-pill-drawn" : ""}`}><span className="status-dot" aria-hidden="true" />{group.status === "drawn" ? "Sorteio concluído" : group.reorganizationPending ? "Sorteio reaberto" : "Aguardando sorteio"}</span>
          </div>
          <div className="statbar"><div><div className="stat-label">Participantes</div><div className="stat-value">{group.participants.length} {group.participants.length === 1 ? "pessoa" : "pessoas"}</div></div><button className="secondary copy-link-button" onClick={() => void copy(group)}>{copiedGroupId === group.id ? <CheckIcon/> : <LinkIcon/>}<span>{copiedGroupId === group.id ? "Link copiado" : "Copiar link do grupo"}</span></button></div>
          <div className="dashboard-grid">
            <section className="subpanel"><h3>Participantes do grupo</h3><p className="quiet">Pessoas que entraram usando o link do grupo.</p><div className="list">{group.participants.length ? group.participants.map(participant => <div className="person-row" key={participant.id}><div className="person"><span className="person-icon"><PersonIcon /></span>{participant.name}</div><div className="participant-actions"><button className="participant-action" onClick={() => { setEditTarget({ groupId: group.id, participantId: participant.id, name: participant.name }); setEditName(participant.name); setNewPin(""); }}><EditIcon/><span>Editar</span></button>{group.status === "open" && <button className="participant-action participant-remove" onClick={() => setDeleteParticipantTarget({ groupId: group.id, participantId: participant.id, name: participant.name })}><TrashIcon/><span>Excluir</span></button>}</div></div>) : <p className="quiet" style={{ padding: "17px 0" }}>Ainda não há participantes. Compartilhe o link para começar.</p>}</div>{group.status === "drawn" && <p className="quiet participant-locked-note">Para excluir alguém, reorganize o sorteio primeiro.</p>}
              <div className="fixed-pairs"><h4>Combinações garantidas <span>(opcional)</span></h4><p className="quiet">{group.status === "drawn" ? "Estas combinações foram respeitadas no sorteio." : "As pessoas abaixo tirarão os nomes escolhidos. O restante do grupo será sorteado normalmente."}</p>
                {(group.fixedAssignments ?? []).length > 0 && <ul className="fixed-pair-list">{(group.fixedAssignments ?? []).map(pair => { const giver = group.participants.find(person => person.id === pair.giverId)?.name ?? "Participante"; const recipient = group.participants.find(person => person.id === pair.recipientId)?.name ?? "Participante"; return <li key={pair.giverId}><span><strong>{giver}</strong><span aria-hidden="true"> → </span><strong>{recipient}</strong></span>{group.status === "open" && <button className="fixed-pair-remove" type="button" disabled={busy} aria-label={`Remover combinação ${giver} para ${recipient}`} onClick={() => void removeFixedAssignment(group, pair.giverId)}>Remover</button>}</li>; })}</ul>}
                {group.status === "open" && group.participants.length >= 2 && <div className="fixed-pair-form"><label className="visually-hidden" htmlFor={`fixed-giver-${group.id}`}>Quem tira o presente</label><select id={`fixed-giver-${group.id}`} value={selectedGivers[group.id] ?? ""} disabled={busy} onChange={event => { const value = event.target.value; setSelectedGivers(values => ({ ...values, [group.id]: value })); if (value === selectedRecipients[group.id]) setSelectedRecipients(values => ({ ...values, [group.id]: "" })); }}><option value="">Quem tira</option>{group.participants.filter(person => !(group.fixedAssignments ?? []).some(pair => pair.giverId === person.id)).map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
                  <label className="visually-hidden" htmlFor={`fixed-recipient-${group.id}`}>Quem será tirado</label><select id={`fixed-recipient-${group.id}`} value={selectedRecipients[group.id] ?? ""} disabled={busy} onChange={event => setSelectedRecipients(values => ({ ...values, [group.id]: event.target.value }))}><option value="">Tira quem</option>{group.participants.filter(person => person.id !== selectedGivers[group.id] && !(group.fixedAssignments ?? []).some(pair => pair.recipientId === person.id)).map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
                  <button type="button" className="secondary fixed-pair-add" disabled={busy || !selectedGivers[group.id] || !selectedRecipients[group.id] || selectedGivers[group.id] === selectedRecipients[group.id]} onClick={() => void addFixedAssignment(group)}>Adicionar</button></div>}
                {group.status === "drawn" && (group.fixedAssignments ?? []).length === 0 && <p className="quiet fixed-pair-locked">Nenhuma combinação garantida foi configurada antes do sorteio.</p>}
              </div>
            </section>
            <section className="subpanel draw-panel"><GiftIcon className="gift-icon"/><h3>{group.status === "drawn" ? "Sorteio realizado" : group.reorganizationPending ? "Sorteio reaberto" : "Tudo pronto para sortear?"}</h3><p className="subtle">{group.status === "drawn" ? "Compartilhe o link para cada pessoa consultar seu próprio resultado." : group.reorganizationPending ? "As atribuições anteriores foram canceladas. Revise os participantes e sorteie novamente." : "Confira quem entrou e faça o sorteio quando todos estiverem aqui."}</p>{group.status === "open" ? <><button className="primary full draw-button" style={{ marginTop: 17 }} disabled={group.participants.length < 2} onClick={() => setDrawGroupId(group.id)}><SparkleIcon/>Realizar sorteio</button>{group.participants.length < 2 && <p className="quiet">São necessárias pelo menos duas pessoas.</p>}<div className="hint" style={{ textAlign: "left", marginTop: 14 }}>{group.reorganizationPending ? "Os participantes anteriores verão um aviso quando voltarem. O novo resultado substituirá o anterior." : "O sorteio é definitivo. Depois, não será possível alterar o grupo ou sortear novamente."}</div></> : <><button className="secondary full reorganize-button" style={{ marginTop: 17 }} onClick={() => setReorganizeGroupId(group.id)}><RefreshIcon/>Reorganizar sorteio</button><div className="hint" style={{ textAlign: "left", marginTop: 14 }}>O resultado atual será cancelado e todos receberão um aviso. Depois das mudanças, faça um novo sorteio.</div></>}</section>
          </div>
          <div className="group-card-footer"><span className="quiet">Grupo criado para este sorteio</span><button className="delete-group-button" onClick={() => setDeleteGroupId(group.id)}><TrashIcon/>Excluir grupo</button></div>
        </article>)}
      </div> : <div className="empty-groups"><div className="heading-mark"><GiftIcon className="gift-icon"/></div><h2>{created ? "Seu grupo está pronto" : "Ainda não há grupos"}</h2><p className="subtle">Crie um grupo para organizar seu próximo amigo secreto.</p><button className="primary" onClick={() => setShowCreate(true)}><PlusIcon/>Criar primeiro grupo</button></div>}
    </section></main>
    {drawTarget && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><h2 id="confirm-title">Confirmar sorteio?</h2><p className="subtle">O sorteio de “{drawTarget.name}” será definitivo para {drawTarget.participants.length} participantes. Depois dele, as inscrições serão encerradas.</p>{(drawTarget.fixedAssignments ?? []).length > 0 && <p className="hint">{(drawTarget.fixedAssignments ?? []).length === 1 ? "A combinação garantida será respeitada no sorteio." : `As ${(drawTarget.fixedAssignments ?? []).length} combinações garantidas serão respeitadas no sorteio.`}</p>}{error&&<p className="message" role="alert">{error}</p>}<div className="modal-actions"><button className="secondary" onClick={() => setDrawGroupId(null)} disabled={busy}>Voltar</button><button className="primary" onClick={() => void draw(drawTarget)} disabled={busy}>{busy ? "Sorteando…" : "Confirmar sorteio"}</button></div></section></div>}
    {reorganizeTarget && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="reorganize-title"><h2 id="reorganize-title">Reorganizar “{reorganizeTarget.name}”?</h2><p className="subtle">O resultado atual será invalidado, as inscrições serão reabertas e os participantes anteriores verão um aviso. Você poderá corrigir dados, excluir pessoas ou compartilhar o link para novas entradas antes de sortear de novo.</p>{error&&<p className="message" role="alert">{error}</p>}<div className="modal-actions"><button className="secondary" onClick={() => setReorganizeGroupId(null)} disabled={busy}>Cancelar</button><button className="primary" onClick={() => void reorganize(reorganizeTarget)} disabled={busy}>{busy ? "Reabrindo…" : "Confirmar reorganização"}</button></div></section></div>}
    {editTarget && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-participant-title"><h2 id="edit-participant-title">Editar participante</h2><p className="subtle">Altere o nome ou defina um novo PIN de 4 dígitos. O PIN atual não pode ser consultado.</p><form className="form" onSubmit={saveParticipant}><div className="field"><label htmlFor="participant-name">Nome</label><input id="participant-name" required minLength={2} maxLength={60} value={editName} onChange={event => setEditName(event.target.value)} /></div><div className="field"><label htmlFor="participant-pin">Novo PIN (opcional)</label><input id="participant-pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" placeholder="4 dígitos" value={newPin} onChange={event => setNewPin(event.target.value.replace(/\D/g, "").slice(0, 4))} /></div>{error&&<p className="message" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={() => setEditTarget(null)} disabled={busy}>Cancelar</button><button className="primary" disabled={busy}>{busy ? "Salvando…" : "Salvar alterações"}</button></div></form></section></div>}
    {deleteParticipantTarget && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-participant-title"><h2 id="delete-participant-title">Excluir {deleteParticipantTarget.name}?</h2><p className="subtle">A pessoa será removida deste grupo. Essa ação não pode ser desfeita.</p>{error&&<p className="message" role="alert">{error}</p>}<div className="modal-actions"><button className="secondary" onClick={() => setDeleteParticipantTarget(null)} disabled={busy}>Cancelar</button><button className="danger-button" onClick={() => void removeParticipant()} disabled={busy}>{busy ? "Excluindo…" : "Excluir participante"}</button></div></section></div>}
    {deleteTarget && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">Excluir “{deleteTarget.name}”?</h2><p className="subtle">O grupo e os dados dos participantes serão removidos permanentemente. Os links desse grupo deixarão de funcionar.</p>{error&&<p className="message" role="alert">{error}</p>}<div className="modal-actions"><button className="secondary" onClick={() => setDeleteGroupId(null)} disabled={busy}>Cancelar</button><button className="danger-button" onClick={() => void removeGroup(deleteTarget)} disabled={busy}>{busy ? "Excluindo…" : "Excluir grupo"}</button></div></section></div>}
  </>;
}
