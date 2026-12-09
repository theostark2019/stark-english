# Gestão beta autenticada

## Entrada e navegação

`/` mostra a entrada pública ou encaminha a conta autenticada. Principal ativo abre `/beta`; demais integrantes ativos da equipe abrem `/teacher`; aluno abre `/dashboard`. O dashboard do aluno continua disponível diretamente, inclusive para pessoas com mais de um papel. As permissões vêm de `staff_profiles`, nunca de metadados editáveis da autenticação.

`/beta` reúne visão geral, alunos, CRM, pessoas e conferência da base. O menu liga o cadastro às fichas pedagógicas, convites, liberação de programas, criador, ofertas, catálogo e painel do professor. `/gestao` conserva os exemplos fictícios e informa o caminho para a gestão real.

## Base de pessoas e CRM

`beta_people` é o cadastro operacional de pessoas. O UUID da página Notion identifica a origem, independentemente do formato antigo ou novo da URL. `registry_id` reaproveita a ficha anterior; não cria outra conta de aluno. Responsáveis, parceiros, rede de contatos e arquivo são categorias distintas de leads.

`beta_opportunities` guarda etapa comercial, programa, oferta, próxima ação com data, lista de espera, observação e motivo obrigatório da perda. Há paginação de 30 pessoas e filtros por etapa, atraso e espera. A ação Ganho usa a oferta e a conta verificada da mesma pessoa para criar uma matrícula pendente pelo fluxo já existente. Não concede aulas.

Etapas de origem preservadas no cadastro:

| Status People | Categoria / etapa inicial |
| --- | --- |
| Student | Aluno; ficha anterior reaproveitada |
| Lead | Novo lead |
| Contact | Contato feito |
| Interview | Diagnóstico / aula teste |
| Onboarding | Matrícula pendente |
| Aguardando Turma | Qualificado; lista de espera |
| Paliativo | Nutrição |
| Guardian / Partner / Network | Responsável / parceiro / rede |
| GRAVEYARD | Arquivado |
| NEEDS SORTING ou sem status | Revisar cadastro |

Essa correspondência organiza a beta e pode ser corrigida na ficha. O status original continua registrado. Não se presume contratação ou pagamento a partir do status no Notion.

## Importação

`scripts/prepare-beta-import.mjs` aceita uma exportação privada e produz SQL privado para a conexão administrativa. Os caminhos devem ficar fora do repositório. O importador não é executável pelo navegador e valida o Principal confirmado responsável pelo lote. As origens são únicas, o lote tem impressão digital e uma repetição não sobrescreve as edições locais. A importação é uma fotografia da base; não há sincronização contínua com o Notion.

Valores como `0`, `undefined` e e-mails inválidos são tratados como ausência de contato. Registros sem nome válido recebem identificação explícita de cadastro incompleto e marca de revisão; os dados originais permanecem na origem. CPF, endereço, dados financeiros e documentos não fazem parte dessa importação.

Pessoas que compartilham nome, telefone ou e-mail são apresentadas para conferência. Não há fusão automática por contato: responsáveis podem compartilhar os dados dos filhos. A confirmação de pessoas diferentes exige motivo e mantém as duas fichas. A fusão de possíveis duplicatas reais permanece uma revisão administrativa, sem exclusão automática de histórico nesta beta.

## Identidade e acesso às aulas

Preparar ficha e emitir convite individual são operações distintas do pagamento. Um convite aceito ou uma identidade aprovada vincula conta, professor e ficha, sem inserir uma matrícula liberada. O retorno da aceitação é `linked`. Os RPCs obsoletos de convite que liberavam programas diretamente deixaram de ser executáveis pelas contas do navegador.

Para os programas anteriores, o Principal pode avaliar uma solicitação e liberar o programa com motivo obrigatório. O evento registra ator, horário, solicitação, programa e motivo. Para ofertas novas, continua disponível o fluxo de conferência manual e override registrado já implementado em Ofertas e matrículas. Não há checkout, confirmação automática ou criação de contas em massa.

## Segurança

As cinco tabelas beta têm RLS e somente leitura direta do Principal ativo. Escritas usam `beta_workspace`, uma fachada invoker para uma implementação privada com autorização, validação, revisão otimista e auditoria. O importador, os auxiliares de identidade e as rotinas antigas movidas não são RPCs públicos com privilégios administrativos irrestritos.

As rotas são dinâmicas e protegidas no servidor; a gestão privada usa `noindex`. Contatos não são incluídos na demonstração pública, no código, no Git ou em `localStorage`. Voltar do login aceita apenas destinos internos e as rotas verificam novamente a autorização. O formulário de recuperação solicita o envio apenas quando a pessoa o aciona. Nenhuma senha é criada ou registrada pelo agente.

Os grants amplos de mutação de `profiles` e `staff_profiles` foram retirados do navegador. As rotinas confiáveis existentes continuam responsáveis por cadastro e permissões. As alterações de acesso aos programas anteriores agora exigem Principal ativo, mesmo que a conta tenha um papel legado diferente.

O projeto Supabase continua compartilhado com o LMS existente. A publicação beta é um preview Vercel, mas a migração e a base são reais. Não há um segundo banco de teste. Os testes de escrita usam PostgreSQL isolado; a verificação operacional de leitura não cria registros fictícios.

O advisor ainda aponta funções definer anteriores, tabelas deliberadamente fechadas sem política de leitura direta e proteção contra senhas vazadas desativada. Esses itens não equivalem a certificação de segurança. A beta recebeu revisão focada nas alterações, e não uma auditoria exaustiva de todos os módulos anteriores.

## Validação

`npm run test:beta` verifica importação, origem única, repetição, edições preservadas, telefone familiar, RLS, papéis, conflitos entre abas, filtros, perda, convite sem liberação, override auditado, matrícula pendente por oferta e retorno seguro do login. O ensaio opcional com `STARK_BETA_IMPORT_SQL=/caminho/privado/import.sql` verifica a base completa sem versionar seu conteúdo.

Foram também executados os testes existentes de gestão, dashboard, acesso aos cursos, publicação e player. `npm run build` verifica tipos e geração das rotas. A consulta operacional confere que contagens e hash dos corpos das aulas anteriores permanecem inalterados.

## Roteiro de teste do Principal

1. Entre com sua conta confirmada. Confira se o primeiro painel é `/beta`.
2. Abra Alunos, procure uma pessoa conhecida e acesse sua ficha pedagógica, curso e professor.
3. Abra CRM, filtre uma etapa, registre uma próxima ação e confira o resultado na visão geral. Esse salvamento altera a base real.
4. Confira os contatos compartilhados na revisão. Marque pessoas diferentes somente após verificar a identidade.
5. Abra o criador e consulte o acervo existente. Crie rascunhos de teste claramente identificados; publique e libere acesso apenas quando desejar usar o conteúdo.
6. Gere um convite individual somente para um aluno escolhido para o piloto. A aceitação deve vincular a conta sem liberar aulas. Use uma autorização explícita do Principal ou confira o pagamento no fluxo de ofertas.

## Limites desta entrega

A etapa 5 de IA está em espera. Não há nova cobrança de API. Os dados históricos de aprendizagem não são reconstruídos a partir dos contatos. Mensagens, cobrança, convites em massa, importação financeira, fusões destrutivas e sincronização bidirecional do Notion não foram executados. Cadastros sem login precisam concluir o vínculo de identidade antes das tarefas e matrículas autenticadas.
