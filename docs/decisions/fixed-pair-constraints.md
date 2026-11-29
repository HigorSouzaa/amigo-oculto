# Combinações garantidas no sorteio

- O admin configura as regras no próprio grupo aberto e pode removê-las até o sorteio. Grupo sorteado exige reorganização antes de editar.
- Cada participante pode ser remetente de no máximo uma regra e destinatário de no máximo uma. Não se aceita autoatribuição, destinatário repetido ou conjunto de regras sem uma atribuição bijetiva completa sem autoatribuições.
- O sorteio randomiza a ordem dos participantes e as opções de destinatário e usa busca de caminhos aumentantes para encontrar uma atribuição completa. A validação ocorre antes de persistir; se não houver solução, nada é sorteado.
- As regras salvas usam IDs estáveis e aparecem apenas no painel administrativo. API pública, avisos e resultado individual não revelam regras ou pares de outras pessoas.
- Uma pessoa vinculada a uma regra fixa não pode ser excluída até a regra ser removida. Editar nome não quebra o vínculo porque a regra aponta ao ID.
- Atualizações administrativas e sorteio condicionam a gravação ao estado, participantes e regras observados para recusar mudanças concorrentes.
