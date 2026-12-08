# Criador — etapa 1: acervo, rascunhos e versões

O criador agora cadastra cursos e aulas em banco, com autoria da sessão, modelo pedagógico, metadados, objetivos e histórico imutável. A staff ativa consulta o acervo existente e os rascunhos. O Principal administra capacidades; os demais autores habilitados editam os próprios rascunhos. Publicar, revisar pedagogicamente, importar e gerar conteúdo por IA ainda pertencem às etapas seguintes.

## Onde acessar

Com login de staff ativa, abra `/teacher/authoring`. Há atalhos no painel do professor e na supervisão. O ambiente usa o mesmo projeto do LMS; solicitações reais criam rascunhos reais. Nenhum curso, aula de exemplo, usuário ou permissão foi inserido para testar a entrega.

## O que funciona nesta etapa

1. Criar curso com programa, título, CEFR, descrição, modelo, objetivos e carga prevista.
2. Criar aula com os mesmos metadados e uma estrutura inicial: dez blocos SVO, oito blocos aplicados ou estrutura personalizada.
3. Salvar alterações do cadastro como uma nova versão; conteúdos idênticos não geram versões adicionais.
4. Abrir versões anteriores em modo de consulta. Uma versão antiga não pode ser sobrescrita.
5. Consultar cursos novos, aulas novas e as 236 referências do acervo anterior, com busca e paginação.
6. Abrir a aula original do acervo, mantendo os players existentes.
7. Habilitar e revogar criação por membro da equipe. O Principal também pode reservar capacidades independentes de revisão/publicação para a etapa 4.

O editor de exercícios e a montagem de módulos entram na etapa 2. Os blocos iniciais são uma estrutura vazia para preparar o trabalho, não conteúdo gerado. Os rascunhos não aparecem para alunos nem liberam matrículas.

## Identidade e histórico

`authoring_items` contém a identidade, o programa, o titular e o ponteiro para a versão atual de um curso/aula novo. `authoring_revisions` contém documentos estruturados imutáveis com `schemaVersion: 1`, versão anterior, ator e data. `authoring_audit` registra operações sem duplicar os corpos dos documentos. `authoring_access` contém capacidades explícitas.

Módulos de cursos contêm referências de aulas, com ID canônico e versão opcional. Uma mesma aula pode ser referenciada por vários cursos. A mesma identidade não pode aparecer repetida dentro de um único curso. Uma referência deve existir no acervo anterior ou no registro de aulas novas; versões explícitas devem existir.

O cadastro novo não aceita criar uma identidade que já pertença a uma aula antiga. Repetir o mesmo pedido de criação com o mesmo ID e documento é idempotente, mesmo após novas versões; não duplica nem sobrescreve a aula. Edições enviam a versão esperada; conflitos são rejeitados, preservando os dados de ambos os autores.

As aulas anteriores continuam com seus IDs, códigos, corpos e endereços. Não foram copiados conteúdos para as novas tabelas. A etapa 4 deverá fixar a versão de conteúdo usada por atribuições/tentativas antes de integrar aulas novas ao player e aos indicadores de autoria do professor. Esta base não muda a versão de uma atividade já entregue.

## Segurança

As quatro tabelas têm RLS e apenas SELECT para `authenticated`, condicionado à staff ativa. A tabela de capacidades restringe leitura ao titular e ao Principal. Escrita direta por navegador, anônimos e alunos é revogada. Toda mutação passa por funções privadas que conferem a sessão e as capacidades novamente.

As três funções expostas (`authoring_catalog`, `authoring_document`, `authoring_command`) usam SECURITY INVOKER. As funções que precisam executar com privilégios estão em `authoring_private`, com `search_path` vazio, referências qualificadas e execução anônima revogada. Não são usados service role no cliente ou metadados editáveis como autorização.

Criação/edição exige capacidade explícita ou Principal ativo. O titular vem de `auth.uid()`, não do formulário. Edição alheia é restrita ao Principal. A staff que só consulta não pode autopromover seu perfil. Desativação do vínculo ou revogação da capacidade vale na próxima requisição.

O banco valida versão do formato, campos reconhecidos, limites, duração, CEFR, tipos/IDs únicos de blocos e referências de aulas. Os documentos têm limite de 256 KiB. O cliente acrescenta limites de estrutura e recusa chaves de protótipo. A validação detalhada dos dados de cada exercício será adicionada com o editor da etapa 2, antes de qualquer publicação. Texto é exibido por React sem HTML arbitrário.

Histórico e auditoria recusam UPDATE/DELETE por trigger, inclusive correções acidentais executadas com privilégios de manutenção. Isso não substitui controle de administradores ou backups; um administrador do banco mantém poder de manutenção. As funções da aplicação não oferecem exclusão ou reescrita de histórico.

Nenhuma permissão financeira, matrícula, resposta, crédito, tentativa ou concessão existente de curso é alterada. O esquema é aditivo. O ambiente atual compartilha o banco do LMS, mas não há publicação automática dos rascunhos.

## Testes

```bash
npm run typecheck
npm run test:authoring
npm run test:authoring:security
npm run test:authoring:ui
npm run test:catalog
npm run test:dashboard
npm run test:teacher
npm run test:access
npm run build
npm run test:content:delivery
```

- Contrato: 34 verificações de modelos, estrutura, duplicação de referências, limites e mensagens de conflito.
- Banco isolado: 106 verificações, com os seis níveis de staff, privilégios separados, idempotência, revisão imutável, concorrência por versão, revogação e preservação de registros antigos.
- Componentes reais: 23 verificações de rascunhos, ações disponíveis, links originais, versões históricas, escape de texto e ausência de mutação na renderização.
- Catálogo: 236 referências únicas preservadas. Os testes existentes dos dashboards permanecem aprovados.
- Build e entrega de conteúdo: preservação de 14 aulas SVO, cinco revisões, primeira aula SVO, 96 episódios AgroEnglish e HTMLs originais; corpos de aula permanecem fora dos bundles públicos.

## Roteiro de aceite com login

1. Entrar como Principal; no painel do professor, abrir **Criador de cursos e aulas**.
2. Criar um rascunho de curso e abrir seu cadastro. Conferir versão 1, programa e modelo.
3. Alterar a descrição e salvar. Conferir versão 2; abrir versão 1 e confirmar que o conteúdo anterior permanece em consulta.
4. Criar uma aula SVO e conferir a lista dos dez blocos, ainda vazios. Criar uma aplicada e conferir seus oito blocos.
5. Consultar **Acervo existente**, pesquisar `SVO-L01` e abrir sua aula original.
6. Em **Permissões do criador**, habilitar criação para um professor ativo. Em outra conta, conferir que ele cria e altera apenas os próprios rascunhos.
7. Revogar essa capacidade; a conta passa a consultar sem criar/editar.
8. Abrir `/teacher/authoring` sem login: deve pedir autenticação. Uma conta de aluno não deve receber documentos da API de autoria.

Os testes automatizados usam dados sintéticos em banco isolado. A homologação visual com duas contas reais de staff permanece como aceite operacional. A próxima instrução é a etapa 2 do roteiro, sem repetir ou recriar esta base.

## Migração e conferência do ambiente

`20261208142954_authoring_foundation.sql` foi aplicada no projeto existente. A conferência encontrou zero rascunhos e zero concessões de capacidade criados pela implantação. O verificador de segurança concluiu a categoria e manteve os avisos anteriores: seis funções definer com execução anônima, 67 com execução autenticada e proteção contra senhas vazadas desativada. Não houve novo aviso nesta etapa.

## Arquivos desta etapa

- `docs/authoring-foundation.md`
- `docs/lesson-creator-roadmap.md`
- `package.json`
- `scripts/load-project-module.mjs`
- `scripts/test-authoring-contract.mjs`
- `scripts/test-authoring-security.mjs`
- `scripts/test-authoring-ui.mjs`
- `src/app/authoring.css`
- `src/app/layout.tsx`
- `src/app/teacher/authoring/[id]/page.tsx`
- `src/app/teacher/authoring/page.tsx`
- `src/components/AppFrame.tsx`
- `src/components/AuthoringForms.tsx`
- `src/components/SupervisionDashboard.tsx`
- `src/components/TeacherDashboard.tsx`
- `src/lib/authoring-data.ts`
- `src/lib/authoring.ts`
- `supabase/migrations/20261208142954_authoring_foundation.sql`
