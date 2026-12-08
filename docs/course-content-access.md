# Acesso ao catálogo e aos conteúdos

Regra confirmada em 8 de dezembro de 2026. Navegar pelo catálogo interno e abrir uma aula são permissões diferentes.

| Pessoa | Vitrine e apresentação pública | Catálogo interno dos programas | Aulas completas |
| --- | --- | --- | --- |
| Visitante | Sim | Não | Não |
| Login sem matrícula liberada | Sim, com solicitação de matrícula | Não | Não |
| Solicitação pendente | Sim | Não | Não |
| Aluno com Med-English liberado | Sim | Todos os programas | Med-English |
| Aluno com AgroEnglish liberado | Sim | Todos os programas | AgroEnglish |
| Aluno com vários programas | Sim | Todos os programas | Programas contratados |
| Staff ativa, de Principal a Monitor, em qualquer área | Sim | Todos | Todos, incluindo rascunhos existentes |
| Staff inativa sem matrícula própria | Sim | Não | Não |

A tabela `enrollments` representa o acesso já liberado no LMS. Uma solicitação em `student_course_requests` não concede acesso. O fluxo comercial continua exigindo confirmação manual do pagamento ou liberação do Principal. Esta alteração não cria checkout, matrícula ou confirmação de pagamento.

## Comportamento da interface

O login continua abrindo `/dashboard`. Sem curso, o aluno vê seu dashboard vazio e pode explorar a vitrine. Ao escolher um programa, vê sua apresentação pública e o caminho para solicitar matrícula; não recebe o painel Netflix, listas internas de aulas ou os exercícios.

Com pelo menos uma matrícula liberada, `/courses/:programa` abre o catálogo interno de qualquer programa. As séries de outro programa mostram seus títulos e a necessidade de matrícula; seus conteúdos continuam protegidos. A staff ativa consulta os cursos sem matrícula ou tarefa atribuída. Essa consulta não cria tentativas, progresso ou créditos de aluno.

As rotas anteriores de SVO e AgroEnglish, séries, episódios, atividades e o workspace de tarefas verificam a mesma autorização. Os dois HTMLs interativos originais saíram de `public/` e são servidos pelos mesmos endereços através de handlers autenticados, com cache privado desativado. Os arquivos foram movidos sem alterar os exercícios.

Os dados de SVO, dos 96 episódios AgroEnglish e das leituras originais são carregados no servidor e enviados aos componentes após autorização. Os módulos compartilhados contêm tipos, funções de interface e metadados. Não há cópia de corpo de aula na gestão.

## Verificação

```bash
npm run typecheck
npm run test:access
npm run test:catalog
npm run test:dashboard
npm run test:management
npm run test:teacher
npm run test:teacher:actions
npm run test:teacher:security
node scripts/test-stark02-content.mjs
npm run build
npm run test:content:delivery
```

`test:access` executa PostgreSQL isolado com a migração real: 161 verificações de anonimato, solicitação pendente, acesso por programa, seis níveis ativos, papéis legados sem perfil ativo, revogação, leitura de conteúdo e preservação da privacidade. Não usa contas ou registros reais.

`test:content:delivery`, executado depois do build, compara os exercícios preservados e confere que os textos completos não entraram nos bundles públicos. Também verifica a inclusão dos HTMLs originais no empacotamento dos handlers.

| Teste manual | Resultado esperado |
| --- | --- |
| Abrir `/courses/agroenglish#series` sem login | Apresentação pública; sem tela interna |
| Repetir com login sem curso | Apresentação pública e solicitação de matrícula |
| Abrir `/courses/agroenglish/agriculture-101` ou `/lessons/agriculture101.html?preview=1` sem curso | Redirecionamento para a apresentação pública |
| Usar `?preview=1`, hash ou link de demonstração | Nenhum desses parâmetros concede permissão real |
| Med-English matriculado abre AgroEnglish | Catálogo interno; aulas exigem matrícula no AgroEnglish |
| Matriculado no AgroEnglish abre sua aula | Conteúdo original; tarefa atribuída mantém respostas e progresso |
| Monitor ativo sem curso abre uma aula | Conteúdo completo, em consulta |
| Desativar um membro da staff sem matrícula própria | Próxima requisição perde o acesso interno e ao conteúdo |
| Retirar a última matrícula liberada | Próxima requisição volta à apresentação pública |

## Revisão de segurança

Identidade e vínculo são consultados no servidor a cada requisição. A memoização é restrita à mesma renderização; não há cache global de permissões. Query strings, perfis fictícios, `sessionStorage` e metadados editáveis da autenticação não concedem acesso. Falhas na consulta de autorização interrompem o carregamento.

Dez políticas de acesso protegem cursos, séries, episódios, definições de atividades e o manifesto de mídia. Políticas restritivas limitam inclusive as permissões antigas baseadas somente em `profiles.role`. O acesso completo depende de `staff_profiles.active`; o aluno depende da matrícula no programa, e só lê conteúdos publicados. A concessão nova à staff é de leitura.

`internal_series_catalog` e `course_catalog` retornam campos explícitos de metadados, sem `lesson_body`, configurações de exercício, respostas de alunos ou URLs das fontes. Os dados completos continuam sujeitos à autorização específica do curso. As novas funções têm `search_path` vazio, referências qualificadas e execução anônima revogada. Fontes originais de coleções e manifesto de mídia também exigem acesso ao curso ou staff ativa.

Não foram ampliadas permissões de respostas, tentativas, notas, perfis de outros alunos ou financeiro. Os testes confirmam que um Monitor com acesso ao conteúdo não ganha acesso a esses registros. A revogação bloqueia novas requisições; não apaga conteúdo que já tenha sido recebido pelo navegador.

O verificador do Supabase concluiu a categoria de segurança: seis avisos anteriores de funções definer executáveis por anônimos e um de proteção contra senhas vazadas permanecem. O total de funções definer executáveis por autenticados passou de 65 para 67 pelas duas novas consultas autorizadas de contexto/metadados. Isso registra sua superfície de execução; os controles de acesso dessas funções foram testados. Não foi desativada a proteção do deployment.

Esta entrega protege navegação, respostas do servidor, consultas de conteúdo e HTMLs da aplicação. O código do projeto permanece em repositório público e os serviços/URLs externos de mídia existentes não foram convertidos em DRM ou distribuição privada. A política financeira legada e a homologação por contas reais de perfis diferentes seguem como pendências anteriores ao uso operacional amplo.

## Migração

`supabase/migrations/20261208132934_course_content_access.sql`, aplicada e conferida no projeto existente. Não altera papéis reais, cria matrículas ou copia dados de alunos. Como o ambiente atual compartilha o banco do LMS, as regras de leitura também se aplicam aos deployments antigos que consultam esse banco; o novo comportamento visual depende deste código.
