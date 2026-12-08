# Criador — etapa 2: editor de aulas e módulos

O criador passa a editar exercícios estruturados dos modelos SVO e aplicado, inspirado no AgroEnglish. O curso organiza módulos com referências às aulas novas ou ao acervo anterior. Cada salvamento usa o histórico e as permissões da etapa 1. Os conteúdos permanecem em rascunho; importação, player, revisão, publicação e geração por IA seguem o roteiro das etapas 3 a 5.

## Onde acessar

- Área real: com login de staff ativa, `/teacher/authoring`. Abra ou crie um rascunho de curso/aula. O Principal edita qualquer rascunho; outro autor habilitado edita os próprios.
- Demonstração pública e isolada: `/gestao/criador`. Usa os mesmos componentes, com exemplos fictícios e persistência apenas na aba do navegador. Os botões **Modelo SVO**, **Modelo aplicado**, **Organizar curso** e **Somente consulta** permitem testar sem criar usuários ou dados no LMS.

## Recursos entregues

| Parte | Campos e comportamento |
| --- | --- |
| SVO | Vocabulário e exemplos; flashcards próprios ou ligados ao vocabulário; contexto; tradução; substitution; gramática; chunks; escolha; lacunas; dictation |
| Aplicado | Objetivo comunicativo; leitura e compreensão; vocabulário; observação da língua; ensaio guiado; produção; transferência; feedback |
| Gabaritos | Alternativas e resposta correta; respostas aceitas em lacunas, tradução e dictation; modelos de resposta |
| Produção e avaliação | Texto/áudio, limites de palavras, duração mínima de áudio, checklist e rubricas com critérios, descrição e pontuação |
| Estrutura | Adicionar, remover e reordenar blocos e itens; editar cadastro/objetivos no mesmo documento; desfazer/refazer até 30 alterações agrupadas |
| Cursos | Adicionar, remover e ordenar módulos; buscar aulas por origem/título/código; adicionar, ordenar e retirar referências; versão opcional fixada para aula nova |
| Versões | Salvar nova versão; consultar versões anteriores sem editar; aviso ao sair por link com alterações pendentes; conflito preserva o conteúdo local |

São 17 tipos de blocos. Os modelos iniciais têm dez blocos SVO e oito aplicados. Campos vazios são permitidos em rascunhos; o indicador de preenchimento orienta a preparação e não aprova a qualidade pedagógica. Estruturas inválidas, campos desconhecidos, limites excedidos e referências inexistentes impedem o salvamento.

Mídias usam endereços HTTPS de arquivos hospedados. Esta etapa não envia arquivos, não baixa URLs no servidor e não gera áudio/imagens. A revisão acumulada dos flashcards será executada pelo player na etapa 4. Nenhum botão publica material para alunos.

## Identidade e salvamento

Uma aula mantém seu ID quando muda de posição. Cada módulo guarda ID e versão opcional da aula; remover referência ou módulo não apaga a aula. Uma mesma aula pode ser usada em vários cursos, mas seu ID não pode aparecer duas vezes no mesmo curso. As aulas originais continuam nos players anteriores.

O salvamento envia cadastro e exercícios juntos, com a versão esperada. O banco valida e cria uma revisão imutável. Um conflito de concorrência não sobrescreve a revisão anterior. Se a escrita concluir e apenas a consulta do histórico falhar, a interface informa a versão salva e oferece recarregar. As referências fixadas abrem a versão selecionada, não mudam atividades já atribuídas.

## Como testar

1. Abrir `/gestao/criador`. Em **Modelo SVO**, alterar uma tradução, adicionar termo e salvar. Confirmar versão 2; recarregar a página e conferir os valores. Em **Histórico de versões**, abrir a versão 1 e conferir os campos desabilitados.
2. Selecionar **Prática de escolha**. Alterar/reordenar as alternativas e selecionar o gabarito. O gabarito acompanha o texto da alternativa quando ela é reordenada e volta a ficar sem seleção se o texto selecionado for removido. Criar uma alternativa repetida deve apresentar validação.
3. Adicionar um bloco, mudar sua posição, desfazer e refazer. Criar flashcards ligados ao vocabulário; tentar remover a origem deve pedir para mudar a referência antes.
4. Fazer uma alteração e clicar em **Modelo aplicado**. O aviso oferece continuar editando ou sair sem salvar. Salvar antes de prosseguir. Fechar/recarregar com dados pendentes também aciona o aviso nativo quando permitido pelo navegador.
5. No modelo aplicado, editar a produção: texto/áudio, mínimo/máximo de palavras e uma rubrica. Salvar e consultar o histórico. Mínimo maior que máximo positivo e os dois canais desabilitados devem ser rejeitados.
6. Em **Organizar curso**, criar módulo, pesquisar as aulas do criador e adicionar uma referência. A busca mostra **Já está no curso** para a aula usada, inclusive em outro módulo. Trocar a origem para **Acervo existente** e adicionar o exemplo aplicado. Reordenar, remover referência, desfazer e salvar. Recarregar e conferir a estrutura.
7. Abrir **Somente consulta**. Campos ficam desabilitados, sem botões de salvar, adicionar ou remover. **Restaurar demonstração** reinicia somente os exemplos desta aba.
8. Na área real, repetir com um rascunho autorizado. Com outra conta de staff sem capacidade, conferir consulta. Com autor habilitado, conferir edição apenas do próprio rascunho. Revogar a capacidade deve impedir a próxima escrita.
9. Sem sessão, `/teacher/authoring` deve levar ao login. Aluno, anônimo ou staff inativa não deve obter documentos/referências pelo RPC.

Não use dados de alunos reais como massa de teste. A demonstração não faz chamadas de autoria ao banco. A homologação operacional com duas contas reais continua como roteiro de aceite, sem criar contas ou capacidades durante a implantação.

## Verificação automatizada

```bash
npm run typecheck
npm run test:authoring
npm run test:authoring:editor
npm run test:authoring:ui
npm run test:authoring:security
npm run test:catalog
npm run test:dashboard
npm run test:teacher
npm run test:access
npm run build
npm run test:content:delivery
```

- Contrato: 34 verificações da estrutura geral.
- Editor: 101 verificações dos 17 formatos, dados inválidos, identidade, dependência de vocabulário, desfazer/refazer, gabaritos, referências, versões da demonstração e confirmação de escrita quando a consulta posterior falha.
- UI: 30 verificações de componentes reais, consulta histórica, abertura da revisão fixada, escape de texto, controles por capacidade e ausência de escrita na renderização.
- PostgreSQL isolado: 160 verificações; inclui o mesmo corpus de exercícios válidos/inválidos usado pelo TypeScript, igualdade dos esquemas de validação, permissões, concorrência, imutabilidade e preservação dos registros anteriores.
- Regressões: catálogo com 236 referências únicas, dashboards, 161 verificações anteriores de acesso e entrega dos conteúdos originais sem corpos de aulas nos bundles públicos.

## Revisão de segurança

A autorização continua no banco: `auth.uid()`, staff ativa, capacidade e titularidade. A demonstração injeta um armazenamento local no editor; não fornece sessão, permissões, API privilegiada ou acesso ao acervo real. Os exemplos públicos foram escritos para o teste e não copiam conteúdos protegidos.

A migração acrescenta validadores privados e `authoring_references`, uma função pública SECURITY INVOKER. A consulta privada verifica staff ativa e retorna apenas metadados das aulas/versões pedidas, sem corpos de exercícios, respostas de alunos ou dados financeiros. Execução anônima é revogada; `search_path` é vazio e nomes de tabelas são qualificados. Os validadores não são RPCs concedidos ao cliente.

Cliente e banco recusam chaves desconhecidas, tipos inválidos, referências de vocabulário ausentes, gabaritos fora das alternativas, alternativas duplicadas, faixas de palavras incoerentes e produções sem canal de resposta. URLs aceitam HTTPS sem credenciais e não são buscadas pelo servidor. Texto é renderizado por React sem HTML arbitrário. Os limites do documento de 256 KiB, 40 blocos e 1.000 referências por curso permanecem.

Histórico, auditoria, RLS e proibição de escrita direta permanecem. A migração não insere rascunhos/capacidades e não altera matrículas, pagamentos, respostas, créditos ou conteúdos antigos. O ambiente compartilha o banco atual do LMS. Administradores do banco continuam com poder de manutenção; as proteções da aplicação não substituem backups e controle administrativo.

A migração `20261208153652_authoring_block_editor.sql` foi aplicada e conferida no ambiente. O RPC de metadados é invoker, não tem execução anônima, os validadores privados não são executáveis pelo cliente e a validação nova está ativa. Permanecem zero rascunhos e zero concessões de capacidade inseridos pela implantação.

O verificador de segurança concluiu a categoria e manteve os avisos preexistentes, sem novos: [seis funções definer executáveis por anônimos](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [67 por autenticados](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) e [proteção contra senhas vazadas desativada](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). São pendências do ambiente anterior para avaliar separadamente; esta etapa não modifica essas funções.

## Arquivos desta etapa

- `docs/authoring-block-editor.md`
- `docs/lesson-creator-roadmap.md`
- `package.json`
- `scripts/fixtures/authoring-block-cases.mjs`
- `scripts/test-authoring-contract.mjs`
- `scripts/test-authoring-editor.mjs`
- `scripts/test-authoring-security.mjs`
- `scripts/test-authoring-ui.mjs`
- `src/app/authoring.css`
- `src/app/gestao/criador/page.tsx`
- `src/app/teacher/authoring/page.tsx`
- `src/app/teacher/authoring/[id]/page.tsx`
- `src/components/AuthoringBlockFields.tsx`
- `src/components/AuthoringCourseBuilder.tsx`
- `src/components/AuthoringEditor.tsx`
- `src/components/AuthoringEditorDemo.tsx`
- `src/lib/authoring-blocks.ts`
- `src/lib/authoring-browser.ts`
- `src/lib/authoring-data.ts`
- `src/lib/authoring-demo.ts`
- `src/lib/authoring-editor.ts`
- `src/lib/authoring.ts`
- `supabase/migrations/20261208153652_authoring_block_editor.sql`

## Próxima instrução

Etapa 3: importação validada de cursos e aulas produzidos na conversa, reutilizando os modelos e as identidades desta base. Aguardar o usuário responder “avance”.
