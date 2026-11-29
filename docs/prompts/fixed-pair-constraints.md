# Prompt de implementação — combinações garantidas no sorteio

## Objetivo

Permitir que o organizador configure combinações obrigatórias por grupo, como **Cleide tira Higor**, e que o sorteio respeite cada uma sem autoatribuições nem destinatários repetidos.

## Contexto

O projeto usa Next.js App Router, MongoDB Atlas em produção e armazenamento JSON apenas em desenvolvimento local. As rotas administrativas são protegidas por sessão HTTP-only. Participantes têm IDs estáveis; resultados ficam no banco e só são retornados à pessoa autenticada correspondente. O admin já confirma o sorteio antes de iniciá-lo.

## Requisitos e contrato

- Persistir `fixedAssignments: [{ giverId, recipientId }]` no documento do grupo. IDs são internos e não contêm nomes ou PINs.
- `PUT /api/admin/groups/:id/fixed-pairs` recebe `{ fixedAssignments: [{ giverId, recipientId }] }`; sessão admin + `Origin` permitido; responder somente `{ fixedAssignments }`.
- A rota aceita configuração/remoção somente para grupo `open`. Grupo sorteado retorna `409 GROUP_CLOSED`.
- Validar IDs existentes, proibir autoatribuição, uma regra por pessoa que dá presente, um uso por destinatário e a possibilidade de completar o sorteio para todas as pessoas. Erros: `400 INVALID_INPUT`, `404 GROUP_NOT_FOUND`, `409 GROUP_CLOSED`, `409 INVALID_FIXED_ASSIGNMENTS`, `409 GROUP_CHANGED`, `401 UNAUTHORIZED`, `403 ORIGIN_FORBIDDEN`.
- `GET /api/admin/groups/:id` retorna pares fixos apenas ao admin, com IDs; nunca incluir pares sorteados.
- `POST /api/admin/groups/:id/draw` respeita todos os pares e cria bijeção sem autoatribuição; se não existir solução, retorna `409 INVALID_FIXED_ASSIGNMENTS` sem alterar o grupo.
- Proteger atualizações contra concorrência usando status e snapshot da versão atual do grupo. Remover participante associado a regra fixa deve ser recusado com `409 FIXED_ASSIGNMENT_EXISTS` até remover a regra.
- Não retornar pares fixos na API pública ou resultado privado. Nenhum resultado de terceiros deve aparecer no painel, logs ou mensagens.

## Interface

- No cartão de cada grupo aberto, adicionar seção opcional para escolher quem dá e quem recebe; mostrar as combinações já salvas e permitir removê-las.
- Impedir escolhas evidentemente inválidas na interface e repetir toda validação no servidor.
- Exibir mensagem clara que as combinações garantidas serão respeitadas no sorteio. Manter confirmação existente antes de sortear.
- Em grupo sorteado, mostrar combinações cadastradas somente no painel admin, sem permitir alteração.
- A seção deve funcionar em telas estreitas e ser utilizável por teclado.

## Critérios de aceite

- Cleide → Higor é mantido exatamente no sorteio do grupo de teste.
- Cada participante tem um destinatário único e diferente de si.
- Destinatário fixo não é dado a outra pessoa.
- Configuração inválida, conflito e grupo fechado deixam o estado anterior intacto.
- Nenhuma API pública revela regras ou resultados de terceiros.
- Executar lint, typecheck, build e verificações proporcionais do sorteio.
- Não alterar nem sortear `Natal 2026`.
