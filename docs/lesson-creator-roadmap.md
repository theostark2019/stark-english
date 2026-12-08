# Criador de cursos e aulas — entregas combinadas

O usuário pediu frações administráveis, com entrega e verificação de cada fração antes de pedir “avance”. Todas as etapas abaixo estão autorizadas; a pausa entre elas foi solicitada pelo usuário.

| Etapa | Entrega | Estado |
| --- | --- | --- |
| 1 | Acervo real, identidade única, autoria, histórico imutável, permissões e cadastro de rascunhos | Concluída |
| 2 | Editor por blocos com modelos SVO e aplicado, inspirado no AgroEnglish; organização de módulos por referências | Concluída |
| 3 | Importação validada de cursos/aulas produzidos na conversa, com reaproveitamento de identidades | Concluída |
| 4 | Prévia no player do aluno, revisão, aprovação e publicação no catálogo, com vínculo às ofertas | Pendente |
| 5 | Geração por IA de planejamento de curso e aulas, com revisão humana antes da publicação | Pendente |

## Decisões da base

- Os quatro programas atuais continuam organizando o catálogo. Dentro deles, o criador cadastra novos cursos e suas aulas.
- Uma aula tem uma identidade canônica. Um curso contém referências às aulas; reutilização não copia seus corpos.
- Aulas do acervo anterior continuam em seus endereços e com seus IDs. O criador pode referenciá-las; não reescreve suas atividades, respostas ou créditos.
- Curso e aula novos têm documentos estruturados com `schemaVersion: 1`. Cada salvamento significativo cria uma revisão imutável, com autor e data.
- A versão esperada acompanha cada alteração. Se outra pessoa salvar primeiro, o segundo salvamento acusa conflito e preserva o histórico.
- A staff ativa consulta o acervo. O Principal administra capacidades de criação, revisão e publicação; os demais só criam/alteram rascunhos próprios quando recebem capacidade explícita. Nesta etapa, revisar/publicar são capacidades reservadas para a etapa 4.
- Conteúdo novo fica em rascunho. Nenhuma ação da etapa 1 cria matrícula, confirma pagamento, altera uma aula em uso ou publica material para alunos.
- A etapa 4 deverá fixar a versão usada em cada atribuição/tentativa. Criar versões na base não migra silenciosamente as atividades já entregues.

## Formatos pedagógicos

SVO: vocabulário, flashcards, exemplos em contexto, tradução, substitution, gramática, chunks, prática de escolha, prática de lacunas e dictation.

Aplicado: objetivo comunicativo, leitura/contexto, vocabulário, observação da língua, ensaio guiado, produção, transferência e feedback. Os blocos servem como estrutura de edição; o gerador posterior preencherá conteúdo, gabaritos e rubricas para revisão.

## Verificação por etapa

Cada entrega registra arquivos alterados, testes, limitações e o próximo passo. Testes de permissão usam banco PostgreSQL isolado; dados de alunos e negócios reais não são usados como massa de teste. Alterações são versionadas no Git e publicadas no ambiente de teste, preservando o fluxo atual de acesso.

## Próximo passo

Etapa 3 entregue: aguardar o usuário responder “avance” antes da etapa 4: prévia no player do aluno, revisão, aprovação e publicação, com vínculos às ofertas e versões fixadas nas atribuições. A importação mantém tudo em rascunho e reutiliza os validadores, o histórico e as identidades existentes. Não recriar tabelas nem reimportar o acervo anterior. O formato, o roteiro de teste e as limitações estão em `docs/authoring-import.md`.
