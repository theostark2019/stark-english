# Dashboard do aluno

A página `/dashboard` é a entrada após o login por senha ou pelo callback de autenticação. Ela permanece no dashboard, com zero, um ou vários cursos, e não redireciona para a vitrine ou para um curso isolado. A autenticação continua obrigatória.

`StudentDashboard` é o único componente de apresentação do dashboard. A “Visão do aluno” em `/gestao/portal/[id]` usa esse mesmo componente em tela inteira, sem o menu administrativo. O seletor permite trocar de aluno fictício. A faixa de demonstração identifica explicitamente atividades e indicadores ilustrativos; eles não são registros reais.

## Conteúdo

- Todos os cursos liberados para a pessoa, com progresso nas atividades que lhe foram atribuídas. Cursos sem atividades continuam visíveis.
- Próximas atividades de todos os cursos, com filtro por curso: revisões solicitadas, trabalho em andamento, tarefas e encontros. Itens enviados ficam separados, em correção.
- Próximo passo com acesso direto à atividade existente. Aulas reais usam `/lessons/[assignmentId]`; os exemplos usam os vínculos originais do acervo, sem outro player.
- Objetivo atual e acesso à ficha do aluno.
- KPIs gerais, consistência de estudo e entregas. O botão Atualizar recarrega os dados da sessão atual.

## Acesso ao catálogo no visual streaming

O dashboard mantém seus KPIs e atividades. Dois atalhos conduzem às aulas e à descoberta de cursos:

- Minha biblioteca → `/courses?view=mine`: mostra somente os programas contratados com acesso liberado. Cada cartão abre as séries e aulas nas rotas existentes.
- Explorar catálogo → `/courses?view=explore`: mostra os quatro programas do catálogo público, com acesso liberado, solicitação pendente ou conteúdo em preparação identificados. Há caminhos para conhecer o curso e solicitar matrícula pelo fluxo já existente.

A biblioteca usa capas compartilhadas e prateleiras horizontais, com busca e retorno ao dashboard. Os quatro programas, incluindo AgroEnglish, usam a entrada de curso em estilo streaming. As aulas, séries por nível, atividades e registros continuam nas versões existentes; nenhum player ou corpo de aula foi duplicado.

Na demonstração, os atalhos usam `/gestao/portal/[id]?library=mine` e `?library=explore`, mantendo o aluno selecionado e os acessos locais. Minha biblioteca acompanha as matrículas de exemplo ativas. Abrir um curso original continua sujeito à sessão e às permissões do LMS; a demonstração não impersona o aluno.

Conhecer o curso ou enviar uma solicitação não confirma pagamento nem cria acesso. Não foi adicionado checkout nem alterado o processo de aprovação operacional. O catálogo não expõe preços ou links de ofertas privadas.

## Indicadores

| Indicador | Cálculo e fonte |
| --- | --- |
| Horas investidas | Soma dos segundos registrados em `stark02_work_sessions` nas atividades dos cursos do aluno, convertida para horas. Não estima tempo externo ou não registrado. |
| Conteúdo adquirido | Carga horária confirmada em `credit_ledger` e `lesson_completion_credits`, uma vez por episódio. O primeiro crédito determina a data para os períodos. |
| Eficiência | Carga horária adquirida ÷ tempo de estudo registrado, em percentual. Pode superar 100%; não é nota nem taxa de conclusão. |
| Eficácia | Média das rubricas válidas, de 0 a 4, das avaliações finais, convertida em percentual. Usa a avaliação final mais recente de cada tentativa. |
| 3 e 6 semanas | Últimos 21 e 42 dias de cada indicador, em janelas terminadas na data atual, no fuso America/Sao_Paulo. |
| Sequência | Dias consecutivos com atividade significativa registrada. Se ainda não estudou hoje, a sequência pode terminar ontem. |
| Dias ativos | Datas distintas de atividade nos últimos 30 dias, sem contar datas futuras. |
| Entregas no prazo | Atividades com vencimento nos últimos 30 dias que tiveram ao menos uma submissão até o prazo. Uma revisão posterior não apaga a entrega anterior. |
| Em correção | Tentativas atuais em estado submitted ou claimed; ficam fora da lista de próximas tarefas. |

Indicadores sem denominador ou avaliação suficiente aparecem como “—”. Falhas de consulta também ficam identificadas; não são convertidas em zero. Cada cartão de curso calcula progresso pelas atividades atribuídas, sem afirmar que toda a matriz foi concluída.

## Dados e segurança

- O servidor obtém o usuário com `requireUser()`; o dashboard real não aceita IDs de alunos na URL nem do navegador.
- Leituras de matrículas, atribuições, tentativas, sessões, créditos, dias, contratos, agenda, tarefas e objetivos são filtradas pelo ID autenticado e continuam sujeitas às políticas RLS existentes.
- Cursos vêm somente das matrículas desse usuário. Rubricas são consultadas somente para tentativas já restritas ao aluno.
- São selecionados campos explícitos, sem preços, pagamentos, comprovantes, corpos de aulas, respostas, arquivos de alunos ou chaves administrativas. Não há RPC de escrita nem alteração de política ou tabela.
- Paginação mantém registros além do limite inicial de mil linhas. Consultas de episódios e rubricas são divididas em lotes.
- Falhas ao carregar matrículas ou o currículo impedem a apresentação de um dashboard parcial como se estivesse completo. Falhas auxiliares mantêm os cursos e deixam os indicadores afetados indisponíveis.
- Na demonstração, somente matrículas locais ativas liberam os cartões. Enviar comprovante não libera curso. Confirmação manual ou liberação do Principal continuam sendo exigidas.
- O dashboard não altera contratos, liberações, critérios de avaliação, envio de respostas ou o funcionamento das aulas originais.

## Como testar

1. Faça login em `/login`, inclusive chegando com um antigo parâmetro next. O destino deve ser `/dashboard`. O callback de autenticação também usa esse destino.
2. Com uma matrícula, o dashboard deve permanecer aberto. Com duas ou mais, todos os cursos liberados devem aparecer na mesma página. Um curso não contratado não deve aparecer entre seus cursos.
3. Abra uma próxima atividade: deve chegar à atribuição existente. Envie-a no fluxo normal da aula; ao voltar e atualizar o dashboard, ela deve aparecer em correção.
4. Confira progresso, sequência, dias ativos, entregas e as duas janelas dos indicadores. Concluir um episódio já creditado não deve gerar outra carga horária no dashboard.
5. Uma conta sem matrícula deve ver o estado vazio do dashboard, sem ser enviada para a vitrine automaticamente.
6. Para testar sem uma conta de aluno real, abra a “Visão do aluno”. Ela exibe o mesmo layout em tela inteira, com uma faixa de dados fictícios. Troque o aluno no seletor.
7. No dashboard, use Minha biblioteca e depois Explorar catálogo. Confira os cartões, a busca, as indicações de acesso e os botões de matrícula. Voltar ao dashboard deve manter o caminho correto; no exemplo, deve voltar para o mesmo aluno.
8. Na gestão, crie uma segunda matrícula de exemplo para Ana, confirme o pagamento e volte à visão dela. Os dois cursos devem aparecer. Comprovante ainda em análise não concede esse acesso.

```bash
npm run test:dashboard
npm run test:catalog
npm run test:management
npm run typecheck
npm run build
```

Os testes cobrem agregação de múltiplos cursos, exclusão de cursos não contratados, dados restritos ao usuário autenticado, paginação, falhas parciais, fuso horário, créditos sem duplicação, revisão posterior à entrega e a demonstração sujeita à liberação. Eles não substituem o aceite em uma sessão real de aluno e professor.
