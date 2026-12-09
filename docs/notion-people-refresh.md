# Atualização dos cadastros a partir do Notion

O importador inicial é idempotente para novas identidades e não sobrescreve os cadastros existentes. A atualização dos existentes usa `scripts/plan-notion-refresh.mjs`, executado administrativamente fora da aplicação pública.

O planejador compara três versões: a última fotografia da origem, o cadastro atual do banco e a nova leitura do Notion. Aplica mudanças da origem quando o valor correspondente não mudou na plataforma. Preserva alterações locais e sinaliza divergências simultâneas para revisão. Referências antigas do Notion são comparadas pelo identificador da pessoa, mesmo que o formato do URL tenha mudado.

Não há união automática por telefone ou e-mail, exclusão de registros ausentes de uma consulta, criação de contas de autenticação, alteração de professores ou concessão de cursos. Interesse em um programa permanece distinto da contratação. Datas comerciais não são inventadas. Cadastros novos devem passar primeiro pelo importador de identidades existente.

## Execução

Prepare arquivos privados com a exportação completa e paginada do cadastro People, o baseline normalizado anterior e uma fotografia JSON do banco. A fotografia contém as listas `people`, `registry` e `opportunities`. O baseline deve ser a fotografia de origem, e não uma cópia das edições locais.

```bash
node scripts/plan-notion-refresh.mjs \
  --source /private/notion-source.json \
  --baseline /private/previous-source-baseline.json \
  --database /private/database-before.json \
  --actor "$STARK_PRINCIPAL_ID" \
  --output /private/refresh
```

A opção `--programs` aceita uma lista de programas por `id` e `slug` quando também se pretende reconciliar o programa de interesse das oportunidades. Ela não altera a alocação acadêmica ou os acessos pagos.

O comando imprime apenas totais. Os arquivos `.plan.json`, `.sql` e `.baseline.json` contêm dados privados e são gravados com permissão 0600. A saída deve ficar fora do repositório. Nenhum dado real deve entrar em Git, fixtures ou bundles públicos.

Confira o plano e seus conflitos antes de executar o SQL por uma conexão administrativa. Valide o SQL em uma transação revertida antes da aplicação definitiva. O SQL verifica um Principal ativo e confirmado, bloqueia os registros e confere todas as imagens anteriores antes de qualquer alteração. Se uma ficha mudou desde a prévia, a transação inteira falha.

As imagens anteriores de cada registro alterado e a fotografia da origem ficam na auditoria privada do banco, junto do ator e do lote. Isso permite reconstruir o estado anterior sem um export público. A função de atualização não é exposta como RPC. As permissões e políticas RLS existentes permanecem em vigor.

Após a execução, confira IDs, alocações de professores, programas, direitos de acesso, aulas e ordenação do Kanban. Gere outra prévia usando o novo baseline e o estado atualizado: ela deve produzir zero alterações repetidas.

## Validação

`npm run test:crm:refresh` executa testes com PostgreSQL isolado, cobrindo comparação entre versões, normalização de referências, campos inválidos, preservação de alterações locais, proteção das saídas privadas, escape SQL, auditoria, rejeição de planos antigos, reversão integral e idempotência.

O resultado operacional de cada execução deve ser registrado no relatório privado de publicação. Os totais de alunos e pessoas não devem ser usados para inferir receita, pagamento confirmado ou contratação de cursos.
