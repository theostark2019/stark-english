# Criador — etapa 3: importação validada

O criador recebe cursos e aulas preparados na conversa em um JSON versionado. A análise compara IDs, versões, exercícios e referências antes de escrever. A importação inteira é uma transação: cria rascunhos ou novas revisões, reaproveita aulas existentes e mantém os registros anteriores. Não publica para alunos.

## Onde acessar

- Área real: login de staff ativa → **Painel do professor → Criador → Importar cursos e aulas**, em `/teacher/authoring/import`.
- Demonstração isolada: `/gestao/criador/importar`. Usa os mesmos componentes com exemplos fictícios. O material importado pode ser aberto no editor em `/gestao/criador?id=...`, na mesma aba.
- No editor de um rascunho, **Exportar versão salva em JSON** mantém ID, programa, documento e versão esperada. Salve alterações locais antes de exportar. A exportação da versão histórica não é oferecida para evitar que uma versão antiga vire uma atualização involuntária.

## Fluxo de uso

1. Na importação, carregar um exemplo SVO/aplicado e baixar o JSON, ou exportar um rascunho existente pelo editor.
2. Enviar o arquivo na conversa. O painel **Orientações para criar ou editar aqui** fornece o contrato e os esquemas dos 17 tipos de exercício. Solicitar o conteúdo desejado preservando os IDs existentes.
3. Escolher o `.json` devolvido ou colar seu conteúdo, inclusive um único bloco Markdown `json`. Clicar em **Analisar importação**.
4. Conferir cada curso/aula: programa, seções alteradas, versão anterior/próxima, objetivos, módulos, exercícios, respostas e rubricas. Os campos da conferência são de consulta; para ajustar, editar o JSON ou voltar à conversa e analisar novamente.
5. Resolver os itens sinalizados. Possíveis duplicações oferecem **Reaproveitar esta aula**; o arquivo retira o corpo duplicado e substitui as referências do curso pelo ID existente. Para curso já existente, **Continuar no curso existente** preserva o documento proposto e usa a identidade/versão atual para uma análise de atualização.
6. Clicar em **Importar em rascunho** somente com lote válido. O resultado oferece os atalhos para abrir os registros no editor.
7. Repetir o mesmo JSON para conferir **Sem alteração**. Reimportar material igual não cria outra aula, revisão ou evento de auditoria. Se a resposta da gravação se perder, analisar novamente o mesmo arquivo e manter os IDs para verificar o resultado.

Os exemplos são fictícios. Na área real, importar grava rascunhos reais. Na demonstração, tudo fica no `sessionStorage` daquela aba e nenhum RPC de autoria é usado. O JSON em edição da área real não é guardado localmente entre navegações; baixe-o antes de sair se ainda não tiver concluído.

## Contrato de intercâmbio

| Campo | Regra |
| --- | --- |
| `format` | `stark-learning.import` |
| `version` | `1` |
| `items` | De 1 a 30 cursos, aulas ou referências |
| `id` | UUID canônico; preservar ao atualizar ou reimportar |
| `kind` | `course`, `lesson` ou `reference` |
| `programId` | UUID de programa existente, copiado do modelo/exportação; apenas para curso/aula |
| `expectedRevision` | `0` para novo; versão atual para atualização; apenas para curso/aula |
| `document` | Documento `schemaVersion: 1` validado pelo editor da etapa 2; apenas para curso/aula |
| `revision` | Versão opcional de uma referência; apenas para aula versionada do criador |

Um item de rascunho contém exatamente `id`, `kind`, `programId`, `expectedRevision` e `document`. Uma referência contém apenas `id`, `kind: "reference"` e `revision` opcional. Nenhum arquivo pode fornecer titular, permissões, estado publicado ou dados de matrícula. A raiz contém exatamente os três campos da primeira parte da tabela.

O documento de aula mantém os campos `schemaVersion`, `title`, `description`, `level`, `template`, `objectives`, `minutes` e `blocks`. O curso usa `modules` no lugar de `blocks`. Cada bloco usa `id`, `type`, `title`, `instructions` e `data`; cada módulo usa `id`, `title`, `description` e `lessons: [{id, revision?}]`. Os campos por exercício são os da etapa 2, descritos nas orientações copiáveis do painel.

Limites: 768 KiB por lote, 256 KiB por documento, 40 blocos por aula, 100 módulos por curso, 200 referências por módulo e 1.000 referências no lote. Tipos e campos desconhecidos são recusados. Valores monetários, usuários e regras de acesso não pertencem ao formato.

Um curso pode aparecer antes de suas aulas no JSON. A análise resolve referências às aulas planejadas, incluindo uma revisão que será criada no lote. Na gravação, as aulas são salvas primeiro. Referência explícita a versão precisa existir ou corresponder exatamente à versão prevista. Referências a aulas antigas não aceitam versões inventadas. A mesma aula não pode aparecer duas vezes dentro de um curso.

A exportação de um curso contém sua estrutura e referências; não embute os corpos das aulas. Para editar também aulas do criador na conversa, exportar essas aulas e juntar os respectivos itens no lote. As aulas anteriores do LMS permanecem no player e no acervo originais; esta importação as usa por referência, sem converter ou duplicar seus corpos.

## Identidade, concorrência e duplicação

- Um ID existente com documento idêntico é reaproveitado sem nova revisão, independentemente da ordem das chaves JSON.
- Um documento diferente exige a versão atual e permissão de edição. Arquivo antigo não reverte uma versão mais recente.
- O Principal administra rascunhos; outro autor habilitado atualiza apenas os próprios. Para usar a aula de outro autor, declarar referência.
- Conteúdo em revisão/aprovado/publicado/arquivado não é alterado pela importação. Uma aula publicada continua reutilizável por referência.
- Nova identidade com título, nível e programa iguais a um registro existente é bloqueada para conferência. Duplicações entre itens novos do mesmo lote também são bloqueadas. Isso não reconhece equivalência semântica entre títulos ou textos diferentes; a revisão pedagógica continua necessária.
- A análise não escreve nem cria placeholders. O código de conferência vincula ator, arquivo, versões e resultado. Não é uma credencial e não substitui autorização.
- A gravação revalida tudo e bloqueia cabeçalhos existentes em ordem consistente. Conflito ou falha em qualquer escrita desfaz itens, revisões e auditoria do lote. Corrida por um ID novo exige nova análise.

## Como testar

Na demonstração:

1. Carregar exemplo SVO, analisar e conferir dois novos rascunhos. Abrir o item de aula na lista e percorrer os blocos de conferência, sem edição.
2. Importar. Abrir a aula resultante e conferir seu ID e a versão 1. Abrir o curso resultante e seguir o atalho da aula: deve ser o ID importado, não o exemplo inicial.
3. Voltar à importação, escolher ou colar novamente o mesmo JSON e analisar para conferir dois **Sem alteração**. Depois alterar um termo e salvar pelo editor, recarregar e conferir o histórico preservado. O arquivo com conteúdo antigo agora deve apontar conflito.
4. Carregar outro exemplo SVO, que tem IDs novos e o mesmo título. A análise sinaliza duplicação. Selecionar a aula duplicada, reaproveitar a existente e analisar novamente. Para o curso, continuar no existente e conferir a atualização proposta. Nenhum corpo antigo é copiado.
5. Colar JSON inválido e tentar analisar: nenhuma gravação é oferecida. Testar referência inexistente, gabarito fora das alternativas e campos desconhecidos.
6. No modelo aplicado, conferir limites de produção, canais de resposta e rubricas antes de importar.

Na área real, com rascunhos autorizados de teste:

1. Exportar a versão atual de uma aula, modificar uma descrição, analisar e importar: deve salvar uma nova versão no mesmo ID.
2. Em duas abas, analisar uma atualização e depois editar a aula na outra aba. Aplicar o plano antigo deve exigir nova análise.
3. Conferir capacidade revogada e autor de outro rascunho. A importação deve rejeitar a escrita; o Principal mantém a administração.
4. Tentar abrir `/teacher/authoring/import` sem sessão: deve pedir login. Alunos, anônimos e staff inativa não recebem o plano de autoria.

Os testes automatizados usam identidades sintéticas em PostgreSQL isolado. A homologação operacional com contas reais continua como aceite da equipe; a implantação não criou usuários ou dados reais de teste.

## Verificação automatizada

```bash
npm run typecheck
npm run test:authoring
npm run test:authoring:editor
npm run test:authoring:ui
npm run test:authoring:security
npm run test:authoring:import
npm run test:catalog
npm run test:dashboard
npm run test:teacher
npm run test:access
npm run build
npm run test:content:delivery
```

Passaram 498 verificações de autoria: 34 do contrato, 101 do editor, 44 dos componentes, 160 de segurança da base e 159 da importação. A suíte de importação cobre os 17 formatos de exercício, entradas inválidas, preview sem escrita, gravação atômica com falha forçada após salvar uma aula, reimportação sem duplicação, reconciliação de referências, histórico, titularidade, seis níveis de staff, revogação e plano desatualizado. Também confere o comportamento da demonstração e a separação entre análise e gravação no cliente.

As regressões preservam 236 referências únicas do catálogo, os dashboards e as 161 verificações anteriores de acesso. A entrega mantém os exercícios SVO/AgroEnglish e os corpos protegidos fora do JavaScript público. O relatório de publicação registra o aceite observado no navegador da versão final.

## Revisão de segurança e ambiente

A migração `20261208160527_authoring_validated_import.sql` foi aplicada e conferida. Nenhuma tabela nova foi criada. O único RPC novo em `public`, `authoring_import`, é SECURITY INVOKER, tem execução anônima revogada e delega ao esquema privado com `search_path` vazio. As operações verificam `auth.uid()`, staff ativa, capacidade e titularidade, usando os mesmos comandos e revisões imutáveis anteriores. O marcador de análise protege a consistência do fluxo; não concede autoridade.

A leitura do arquivo acontece no navegador como texto. O conteúdo é interpretado como JSON, nunca executado. Campos da conferência são renderizados por React. Não há `eval`, HTML arbitrário, extração de ZIP, download de URLs, envio de conteúdo a modelos de IA ou upload do arquivo para bucket. URLs de mídia seguem a validação HTTPS da etapa 2. O plano retorna metadados e seções alteradas; não retorna corpos antigos ou registros de alunos.

Os helpers de validação/análise não são concedidos diretamente ao cliente. A conferência no ambiente encontrou zero itens, revisões e concessões inseridos pela implantação. A importação não cria matrículas, não confirma pagamento, não altera ofertas e não publica conteúdo. O ambiente continua compartilhando o banco atual do LMS.

O verificador de segurança concluiu a categoria sem novos avisos. Permanecem as pendências anteriores: [seis funções definer executáveis por anônimos](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [67 por autenticados](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) e [proteção contra senhas vazadas desativada](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). Esta revisão cobre a entrega e não certifica toda a plataforma.

## Arquivos desta etapa

- `docs/authoring-import.md`
- `docs/lesson-creator-roadmap.md`
- `package.json`
- `scripts/test-authoring-import.mjs`
- `scripts/test-authoring-ui.mjs`
- `src/app/authoring.css`
- `src/app/gestao/criador/page.tsx`
- `src/app/gestao/criador/importar/page.tsx`
- `src/app/teacher/authoring/page.tsx`
- `src/app/teacher/authoring/import/page.tsx`
- `src/components/AuthoringCourseBuilder.tsx`
- `src/components/AuthoringEditor.tsx`
- `src/components/AuthoringEditorDemo.tsx`
- `src/components/AuthoringImport.tsx`
- `src/components/AuthoringImportDemo.tsx`
- `src/lib/authoring-demo.ts`
- `src/lib/authoring-import.ts`
- `src/lib/authoring-import-browser.ts`
- `src/lib/authoring-import-demo.ts`
- `src/lib/authoring-import-prompt.ts`
- `supabase/migrations/20261208160527_authoring_validated_import.sql`

## Próximo passo

Etapa 4: prévia no player do aluno, revisão, aprovação e publicação no catálogo, com vínculos às ofertas e versões fixadas nas atribuições. Geração por IA dentro da plataforma é a etapa 5. Aguardar o usuário responder “avance”.
