# Gestão e CRM Kanban — beta de 9 de dezembro de 2026

A gestão usa o painel original em `/gestao`. CRM, Alunos, Convites e vínculos, Equipe, Cursos e Ofertas mantêm a mesma navegação lateral. As antigas rotas `/beta/*` e `/gestao/beta/*` redirecionam para essa gestão. Não há uma segunda tela de CRM.

## Base e visualizações

A conta Principal ativa acessa a base People importada do Notion: 293 pessoas, 58 alunos e 74 oportunidades. São preservados os IDs das pessoas e as 58 fichas anteriores. Formação e ocupação foram conferidas novamente para os 58 alunos. Nenhum dado pessoal entra no repositório ou na demonstração pública.

O CRM começa em Alunos atuais, agrupado por CEFR estimado e subgrupos de turma, seguindo o quadro Students do Notion. Relacionamentos agrupa Status; Funil de vendas usa as etapas comerciais; Turmas e grupos permite organizar as turmas. A visão Alunos oferece Kanban e tabela. O status original do Notion é preservado; mudanças locais usam um campo separado. Não há sincronização de volta para o Notion.

Arraste para mover ou reordenar. O menu Mover e os botões de posição oferecem alternativa ao arraste no teclado e em telas de toque. Para arrastar para uma coluna vazia, marque Mostrar colunas vazias. CEFR mantém os demais valores de uma pessoa com múltiplos níveis. Para mudar sua turma, use o agrupamento Turma / grupo.

## Como testar

1. Sem login, abra `/gestao/crm`. Confirme o aviso de dados fictícios e o menu original. Mova um cartão e recarregue: somente a demonstração local muda.
2. Entre com uma conta Principal ativa e abra a mesma rota. Confira o aviso Dados reais, 58 alunos, 293 relacionamentos e 74 oportunidades.
3. Mova um cartão entre níveis ou turmas e recarregue. Confira a persistência; restaure o valor original após o teste. Use as setas para conferir a ordenação dentro da coluna.
4. Edite nome, contato, objetivo ou turma de uma ficha. Os campos importados fora do formulário permanecem preservados. Abra duas abas e tente salvar uma revisão antiga: deve aparecer um conflito, sem sobrescrever a alteração recente.
5. Navegue entre CRM, Alunos e Convites e vínculos. A barra lateral permanece no mesmo painel. Convites exige login e não corresponde ao menu Matrículas.
6. Altere uma etapa comercial. Ganho exige uma oferta e uma conta de aluno confirmada; Perdido exige um motivo. Nenhuma movimentação de relacionamento ou de CEFR libera aulas.
7. Em `/login/recover`, solicite um novo e-mail. Se o botão retornar para o domínio antigo ou informar `otp_expired`, copie o endereço do botão do e-mail mais recente, sem abri-lo, e use Confirmar o link nesta beta. Defina a senha em `/login/update`. Um link já utilizado ou expirado exige uma nova solicitação.

O campo Programa informa o programa de interesse; não constitui contratação ou liberação. A associação acadêmica importada é preservada. Valores financeiros ainda não foram importados.

## Segurança

A leitura e todas as operações do CRM verificam um Principal ativo no servidor e no banco. As funções privilegiadas ficam no esquema privado, com `search_path` vazio; a fachada pública é invoker e não permite execução anônima. RLS protege a ordenação e não permite escrita direta. Alterações têm revisão otimista e auditoria de ator, data e destino. Cartões não alteram autenticação, confirmação de pagamento ou direitos sobre cursos.

A demonstração usa somente dados fictícios em armazenamento local. Dados reais não são gravados nesse armazenamento. A recuperação aceita apenas links HTTPS do projeto Auth configurado, no endpoint de verificação e do tipo recovery. O destino contido no e-mail não controla a navegação. O token é validado pelo Auth, não é registrado em logs do aplicativo e o campo é limpo após a tentativa. Nenhuma senha é definida ou conhecida pela equipe de implantação.

Os avisos anteriores do projeto permanecem: seis funções antigas executáveis anonimamente, 64 funções antigas executáveis por autenticados, proteção de senhas vazadas desabilitada, 14 avisos de inicialização de RLS e 14 de políticas permissivas sobrepostas. O módulo novo não acrescentou avisos de segurança; o índice da nova chave estrangeira aparece como ainda não utilizado, esperado antes de uso real. Isso não equivale a uma auditoria completa de todo o LMS.

## Validação executada

- `npm run test:beta`: 141 verificações de PostgreSQL isolado, incluindo importação, identidade, permissões, Kanban, conflitos, auditoria e acessos pagos.
- `npm run test:management:kanban`: 48 verificações de agrupamento, renderização, navegação, identidade e validação dos links de recuperação.
- `npm run test:management`: 26 cenários anteriores de gestão.
- `npm run test:beta:demo`: 95 verificações da simulação anterior e seus redirecionamentos.
- `npm run test:authoring:ui`: 45 verificações do criador, incluindo os links de aulas originais.
- `npm run test:access`: 161 verificações de acesso e privacidade.
- `npm run test:catalog`: 34 entradas e 236 referências únicas.
- `npm run typecheck` e `npm run build`: aprovados. Permanece o aviso conhecido do empacotamento do Supabase Realtime.
- Verificação no banco conectado: Principal leu 293 pessoas/58 alunos e movimentou/reordenou em transação revertida; conta sem Principal foi recusada. Nenhuma movimentação de teste foi persistida na base real.

A redefinição da senha pessoal precisa ser concluída pelo titular com um link novo. A verificação automática não usa suas credenciais nem comprova esse último passo humano.
