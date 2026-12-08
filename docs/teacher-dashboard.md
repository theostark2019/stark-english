# Dashboard do professor e Professor Empreendedor

## Acesso e comportamento

- `/teacher`: painel pessoal autenticado; requer professor e membro da equipe ativos.
- `/teacher/supervision`: supervisão anterior, preservada com sua hierarquia original.
- `/teacher/reviews`: fila original de correções. O painel abre a atividade original, sem duplicar aulas ou respostas.
- `/teacher/dashboard-settings`: Principal habilita ou revoga Professor Empreendedor, informa a data inicial de controle dos acertos e registra autoria do acervo existente. A migração não concede esse perfil a ninguém.
- `/gestao/professor`: demonstração com pessoas fictícias; `?perfil=empreendedor` mostra o negócio fictício. Parâmetros de demonstração nunca habilitam acesso financeiro na rota autenticada.

Professores ativos também encontram o atalho “Painel do professor” no dashboard após login.

O visual usa os mesmos tokens do dashboard do aluno e da biblioteca de cursos. O dashboard do aluno e as mecânicas das aulas são preservados. Pagamentos de matrícula continuam manuais e a liberação inicial exige confirmação ou autorização do Principal.

## Indicadores pedagógicos

| Indicador | Base |
| --- | --- |
| Alunos relacionados | Vínculos ativos próprios + cadastros importados atribuídos ao professor; login vinculado e cadastro não duplicam a pessoa |
| Horas supervisionadas | Carga pedagógica das aulas finalizadas pelo professor no mês; uma vez por aluno/aula |
| Alunos ajudados | Pessoas distintas atendidas em encontros realizados ou com feedback no mês |
| Aulas lecionadas | Encontros próprios registrados como realizados no mês |
| Vínculo médio | Média de dias desde o vínculo registrado / 30,4375; importações sem data de vínculo são excluídas |
| Conversão experimental | Pessoas distintas convertidas / pessoas com experimental realizada no mês; conversão exige aluno próprio matriculado no curso escolhido |
| Horas ativas da semana | Minutos de encontros realizados + segundos registrados de correção, desde segunda-feira, America/Sao_Paulo |
| Total histórico | Encontros próprios realizados até agora |
| Aulas a acertar | Encontros realizados desde o início configurado, sem acerto registrado; sem data inicial o saldo é desconhecido |
| Créditos dos alunos | Pacotes registrados, descontados em minutos pelos encontros realizados; início e validade respeitados; detalhamento por aluno |
| Assiduidade | Realizadas / (realizadas + canceladas por iniciativa do professor); cancelamentos de aluno/escola não penalizam; cancelamento sem responsável impede o percentual |
| Aulas criadas | Autoria registrada pelo Principal no mês, referenciando episódios existentes |

A carga pedagógica não é o tempo de trabalho do professor. O cronômetro de correção funciona somente após assumir uma atividade, com a aba visível, focada e interação nos últimos 60 segundos. Faz salvamento periódico e antes do feedback. Histórico sem cronômetro não é estimado; o painel informa quantas correções não têm tempo. Horas registradas podem ser parciais.

A fila inclui submissões elegíveis pelas regras atuais de professor individual/grupo/pool e exclui atividades assumidas por outro professor. Os atrasos usam o prazo e o estado da tentativa mais recente das atividades atribuídas do LMS. Mensagens são da caixa do próprio professor, com leitura individual. Esta entrega recebe e apresenta registros da caixa; não envia notificações externas nem cria conversas reais. Tarefas livres sem submissão estruturada continuam na ficha do aluno.

## Negócio próprio

Não há importação automática de mensalidades da Stark para o negócio do professor. Receitas/despesas são lançadas explicitamente pelo titular habilitado. Nenhum dado financeiro de outro professor ou total institucional entra no payload do painel.

| Indicador | Fórmula / regra |
| --- | --- |
| Faturamento mensal | Receitas confirmadas, pagas ou abertas, por competência; previsões excluídas |
| Faturamento acumulado | Receitas confirmadas até o mês atual |
| Recebimentos / despesas / líquido | Entradas pagas, despesas pagas e diferença por data de pagamento; líquido de caixa, não lucro contábil |
| Ticket por cliente | Faturamento / clientes distintos faturados no mês |
| Valor médio por hora | Faturamento / horas de encontros e correção registradas no mês; não calculado se uma correção do mês não tiver tempo registrado |
| Valor médio por atividade | Faturamento / (encontros realizados + tentativas distintas corrigidas) |
| Liquidez corrente | Ativo circulante / passivo circulante informados; não calculada sem base ou com denominador zero |
| Caixa | Saldo de abertura, no início da data informada, + entradas − saídas pagas desde essa data |
| Cobertura | Caixa / despesas abertas ou previstas vencidas e dos próximos 30 dias |
| Inadimplência | Receitas abertas vencidas / receitas confirmadas vencidas |
| Margem de caixa | Líquido de caixa / recebimentos do mês |
| Ocupação semanal | Horas dos encontros agendados/realizados na semana / capacidade informada |
| Histórico | Seis meses terminando no período selecionado, com faturamento separado de caixa |
| Projeção | Três meses futuros: entradas abertas/previstas por vencimento − despesas abertas/previstas − reserva percentual informada |

Sem lançamentos futuros, a projeção aparece sem informação. Sem reserva informada, o líquido futuro não é calculado. Valores pagos são imutáveis; correções exigem lançamento compensatório, preservando o registro anterior. Ajustes de créditos e acertos são registros operacionais do titular, sem liberar conteúdo ou confirmar a matrícula.

Referências de definição: [Sebrae — liquidez corrente](https://www.sebraepr.com.br/comunidade/artigo/liquidez-entenda-esses-indicadores-essenciais-para-seu-negocio). As demais fórmulas são definições operacionais explicitadas na interface; não há parecer contábil ou projeção estatística.

## Migração e segurança

Migração aditiva: `supabase/migrations/20261207215130_teacher_dashboard_and_private_business.sql`, criada pelo Supabase CLI, com o prefixo alinhado à versão gerada na aplicação remota e conferida no histórico do banco. Não modifica dados, permissões ou políticas financeiras das tabelas anteriores e não contém cadastros pessoais, concessões de perfil, mensagens ou dinheiro de exemplo.

- Dez tabelas novas com RLS e leitura própria; escrita direta revogada para público/anon/autenticado.
- Funções públicas SECURITY INVOKER chamam funções em schema privado, com `search_path` fixo, autenticação e capacidade consultadas no banco.
- Nenhum ID de professor é aceito para carregar o painel ou financeiro. A identidade vem de `auth.uid()`.
- Professor comum não pode habilitar Empreendedor. O Principal administra somente capacidade e autoria; esse papel não dá leitura dos negócios alheios.
- Consulta financeira separada, feita apenas se o perfil estiver habilitado; falha de autorização não deixa dados financeiros serializados na página.
- Agenda redigida no servidor: sem preços, contatos, documentos ou respostas de alunos. A política antiga de leitura financeira não foi ampliada.
- Alterações de encontro preservam a autorização e as regras originais de `stark02_set_meeting_status`; responsável, motivo e autor são registrados na mesma transação. A ficha antiga também usa esse registro.
- Conversão exige matrícula já existente. Crédito de encontros não cria matrícula nem acesso.
- Timer valida revisão assumida ou correção própria, UUID de sessão, monotonicidade e limite de tempo decorrido. O timer mede uso registrado, não comprova produtividade.
- React apresenta nomes, mensagens e feedback como texto; sem HTML arbitrário.
- Não há service role, chave administrativa ou autorização por `user_metadata` no cliente.

A política financeira antiga, em outras telas, ainda contempla Coordinator em alguns fluxos. Esta entrega não altera essa política; eventual restrição institucional exclusiva a Principal requer revisão separada dos fluxos legados. A proteção contra senhas vazadas e os avisos preexistentes do projeto devem ser acompanhados antes de ampliar o piloto.

## Validação reproduzível

```bash
npm ci
npm run typecheck
npm run test:teacher
npm run test:teacher:actions
npm run test:teacher:security
npm run test:dashboard
npm run test:catalog
npm run test:management
npm run build
```

O teste de segurança aplica a migração completa em PostgreSQL isolado em memória com PGlite 0.6.2 e identidades sintéticas. Não cria usuários, concessões, mensagens ou lançamentos no banco compartilhado. Cobre RLS, troca de professor, tentativa de autopromoção, revogação imediata, acesso anônimo, Principal sem leitura financeira alheia, privacidade do payload, crédito e conversão alheios, cronômetro, imutabilidade do pago e validação de valores/datas.

### Roteiro de aceitação

1. Na demonstração, abrir Visão do professor pelo menu de gestão; conferir filas, KPIs, créditos e acertos separados.
2. Alternar para Professor Empreendedor, conferir histórico/projeções, lançar receita/despesa fictícia e alterar premissas. As alterações permanecem ao recarregar e trocar de perfil ou período durante a sessão do navegador; “Restaurar exemplos” abre confirmação e reinicia somente os dados fictícios.
3. Na conta real Teacher, abrir `/teacher`; conferir somente vínculos e agenda pessoais. Abrir correção existente, assumir, registrar tempo ativo e salvar feedback.
4. Na ficha do aluno, cancelar um encontro informando responsável e motivo; conferir a assiduidade. Um cancelamento solicitado pelo aluno não reduz o indicador do professor.
5. Principal: abrir Perfis e autoria, habilitar Empreendedor para o titular e informar início do controle dos acertos. Reabrir o painel do titular, cadastrar saldos e lançamentos próprios.
6. Registrar baixa de lançamento aberto com data de pagamento; confirmar mudança no caixa, mantendo faturamento por competência. Lançamento pago deve impedir edição posterior.
7. Com dois usuários reais distintos, confirmar isolamento de financeiro, mensagens e cronômetros. Revogar o perfil e confirmar remoção imediata dos dados financeiros.
8. Verificar desktop e celular, navegação por teclado e as aulas originais a partir dos links de correção.

A aceitação com duas contas reais e a inspeção visual no navegador autenticado devem ser registradas separadamente dos testes automáticos. O deploy de teste permanece sujeito à proteção de acesso existente da Vercel.

## Resultado desta validação

Em 7 de dezembro de 2026: 50 verificações de cálculos, carregamento e renderização; 34 verificações de segurança no PostgreSQL isolado; testes anteriores de aluno, catálogo e gestão aprovados; build otimizado concluído. Após aplicar a migração, a conferência no banco confirmou dez tabelas com RLS, sem acesso anônimo ou escrita direta, e quatro funções públicas invoker sem execução anônima. As três categorias de diagnóstico (segurança, desempenho e saúde) concluíram. Os alertas de segurança permaneceram iguais à linha de base; o contador de índices ainda sem uso passou de 38 para 56 após a criação dos novos índices. Nenhuma capacidade, mensagem ou entrada financeira foi inserida no banco compartilhado.

## Conclusão da interface — 8 de dezembro de 2026

- Quatro indicadores principais ficam visíveis antes das filas de trabalho; os demais indicadores permanecem detalhados abaixo.
- Fichas de alunos e correções fictícias abrem em janelas próprias. A simulação de feedback finaliza a atividade ou solicita revisão e atualiza a fila e os indicadores, sem cadastrar aulas duplicadas ou tocar em respostas reais.
- Formulários financeiros, experimentais, créditos e premissas abrem em diálogo nativo com foco, Escape e retorno à origem; só fecham após salvamento bem-sucedido. Campos obrigatórios dependem da situação, incluindo data do pagamento e matrícula de conversão.
- Os novos registros usam um identificador estável durante cada tentativa de salvamento. Mensagens de validação são apresentadas em português junto ao formulário; os erros internos do banco não são expostos.
- Busca por aluno, expansão de listas e filtros de lançamentos por competência, situação, tipo e texto. Lançamentos cancelados continuam consultáveis e são excluídos dos cálculos financeiros.
- Gráficos de faturamento e líquido complementam as tabelas de seis meses realizados e três meses projetados. Valores ausentes não são desenhados como receita zero.
- A demonstração preserva alterações em sessionStorage, compartilhadas entre os dois perfis fictícios. A restauração é explícita e confirmada. Não há escrita em registros reais na demonstração.
- Falha de transporte no financeiro mantém o painel pedagógico disponível e identifica o financeiro como indisponível.
- Novos testes de ações cobrem 44 casos de validação, pagamento, conversão, crédito, correção e persistência. Os 50 casos de indicadores/renderização e os 34 casos de segurança anteriores continuam aprovados.

O painel autenticado continua usando as funções e políticas da migração existente. Esta conclusão da interface não aplica nova migração, não concede perfis e não insere registros operacionais. A validação com duas contas reais continua distinta do aceite da demonstração.
