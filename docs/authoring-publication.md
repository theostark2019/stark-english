# Etapa 4 — prévia, revisão, publicação e acesso

O criador usa o mesmo acervo canônico e as revisões imutáveis das etapas 1–3. A aula nova é projetada em `episodes` com o mesmo UUID, sem copiar o corpo; o documento estruturado fica nas revisões protegidas. Um curso contém referências, inclusive às aulas originais. A publicação não altera os exercícios, arquivos, respostas ou créditos dessas aulas anteriores.

## Caminhos

| Caminho | Uso |
| --- | --- |
| `/teacher/authoring` | Acervo e criação autenticada |
| `/teacher/authoring/[id]` | Editor, preparação, revisão, aprovação e publicação |
| `/teacher/authoring/[id]/preview` | Prévia da versão salva, sem atividade ou progresso |
| `/teacher/authoring/offers` | Ofertas, conferência manual e permissões administrativas |
| `/offers` | Vitrine de ofertas; link privado usa `?token=UUID` |
| `/learning/courses/[id]` | Percurso publicado, com aulas liberadas ou bloqueadas conforme a matrícula |
| `/learning/lessons/[id]` | Player estruturado e início da atividade |
| `/lessons/[id]` | Atividade persistente no LMS existente, incluindo aulas novas |
| `/gestao/criador/publicacao` | Demonstração pública, fictícia, isolada em `sessionStorage` |

O dashboard pós-login continua em `/dashboard`. Ele mostra os cursos efetivamente contratados, as atividades e os KPIs. A biblioteca e os programas no visual de streaming apresentam também os cursos publicados pelo criador. Séries, filmes, shorts e entrevistas são categorias de apresentação; a oferta define o acesso aos cursos, e o curso define suas aulas.

## Fluxo editorial e versões

Rascunho → revisão → aprovado → publicado. O revisor pode pedir ajustes com comentário obrigatório; o autor pode retomar o rascunho. Cada ação registra ator, data, versão e comentário. Fora do rascunho, a edição fica bloqueada. É necessário salvar antes de enviar, aprovar ou publicar. Um conflito de revisão não sobrescreve outra versão.

A preparação para publicação exige conteúdo preenchido. O modelo SVO exige os dez tipos de bloco e pelo menos cinco frases de dictation com URLs de áudio HTTPS. O modelo aplicado exige seus oito blocos. Uma aula personalizada exige pelo menos um bloco preparado. Gabaritos, alternativas, referências, URLs, limites de tamanho e rubricas usam os validadores das etapas anteriores. A validação estrutural não substitui a revisão pedagógica nem garante que uma URL externa continue disponível.

Ao enviar um curso para revisão, o banco fixa a lista e as versões das aulas. Publicar uma aula posteriormente não muda o curso que já foi aprovado. Abrir uma nova versão de trabalho mantém a anterior publicada; alterar a oferta também preserva os cursos e versões das matrículas existentes.

O início da aula cria ou reutiliza a atribuição e a tentativa do LMS, com documento e rubrica fixados. Respostas usam `lesson_responses`; áudio usa o bucket privado existente; a correção usa a fila e as funções atuais; o crédito usa a duração da revisão iniciada. Rubricas com escala própria preservam as notas brutas e são normalizadas para 0–4 nos KPIs. O mesmo aluno recebe um crédito por aula canônica.

Existe uma atribuição canônica por aluno/aula. Reutilizar uma aula em dois cursos não cria uma segunda atividade ou um segundo crédito. Uma renovação que inclui a mesma aula permite continuar a atividade anterior, mantendo sua versão e evidências. A troca explícita da versão de uma atividade já iniciada não foi implementada nesta etapa. Alunos novos recebem a revisão referenciada pela nova matrícula.

As aulas do acervo anterior continuam em seus players e endereços originais. Um pacote pode conceder uma aula original sem conceder todo o programa; as verificações de rota e RLS conferem essa aula específica. Não existe um segundo corpo editável da aula antiga.

## Permissões e pagamentos

| Perfil | Capacidades |
| --- | --- |
| Staff ativa, de qualquer área/nível | Consulta completa dos cursos e conteúdos |
| Autor habilitado | Cria e salva rascunhos próprios, envia para revisão e abre nova versão |
| Revisor habilitado | Aprova ou solicita ajustes na versão enviada |
| Publicador habilitado | Publica versões aprovadas e administra ofertas |
| Administrativo habilitado pelo Principal | Matricula pessoas e confere/rejeita pagamentos; não recebe valores ou receita |
| Principal | Todas as capacidades, delegação da conferência e override com motivo obrigatório |
| Aluno sem matrícula liberada | Dashboard vazio e vitrine; sem catálogo interno ou aulas |
| Aluno com alguma matrícula liberada | Catálogo interno; aulas somente dos cursos contratados |

A base atual não possui uma coluna confiável para a área administrativa. A autorização para conferência é concedida explicitamente pelo Principal na tela de ofertas; o sistema não interpreta o cargo livre do perfil como uma permissão.

A oferta aceita combinações das quatro visibilidades: pública, link privado, só equipe, só alunos já matriculados. O link privado permite descobrir e solicitar a oferta; não libera aulas. A matrícula captura os cursos, revisões e prazos da oferta. Solicitar matrícula ou enviar comprovante não concede acesso. A liberação exige confirmação manual ou override do Principal, registrado com ator/data/motivo. Não há gateway, checkout ou confirmação automática.

Rejeitar um pagamento antes da primeira liberação mantém o acesso bloqueado. Depois da liberação, a matrícula entra em regularização pelo prazo da oferta. Suspensão, cancelamento, fim da carência e vencimento são conferidos no banco em cada pedido, sem depender de um processo agendado. Confirmar um novo pagamento de matrícula vencida renova o prazo contratado da mesma matrícula. Essa tela não constitui um sistema completo de recorrência ou contabilidade.

## Segurança

As tabelas novas usam RLS e não aceitam escrita direta dos papéis cliente. Os RPCs públicos de workflow, operações e player são invoker. As funções de acesso privilegiado ficam em schema privado, com `search_path` fixo e checagem de sessão/capacidades no banco. Helpers de validação não podem ser chamados por clientes. IDs de autor, perfil, pagamento, aluno e versão não são aceitos como autoridade de uma tela ou parâmetro de demonstração.

A capacidade de publicar não concede a lista de alunos ou matrículas alheias. A equipe recebe consulta dos conteúdos, mantendo a proteção dos dados pedagógicos privados e do financeiro. Os novos endpoints não apresentam totais financeiros nem dados de outros negócios.

Tentativas, respostas, anexos e tempo de estudo têm verificações adicionais para atividades ligadas às ofertas. A revisão e a rubrica são imutáveis depois do início. Professores inativos não podem reivindicar ou finalizar essas correções. Os arquivos de evidência usam o bucket privado existente e URLs temporárias de 90 segundos; uma URL já emitida pode continuar válida até expirar. URLs externas de áudio/capas são HTTPS, sem credenciais, e não são baixadas pelo servidor.

Áudios anexados são limitados a MP3/MP4/WebM/WAV, até 50 MB. A avaliação de conteúdo e de duração mínima configurada é feita pelo professor; esta etapa não transcreve nem verifica automaticamente a qualidade de um áudio. URLs externas podem exigir uma configuração de proteção no provedor; o gerador não cria hospedagem de vídeo.

Dependências: Supabase JS 2.50.0 incorpora Auth JS 2.70.0; PostCSS é fixado por override em 8.5.34. Isso corrige os alertas encontrados no `npm audit` durante esta etapa, preservando Next 15.5.29. Referências primárias: [Supabase Auth advisory](https://github.com/supabase/auth-js/security/advisories/GHSA-8r88-6cj9-9fh5), [PostCSS advisory](https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp).

## Como testar

1. Abra a demonstração e edite a aula aplicada. Confira os oito blocos na prévia. O exemplo SVO anterior permanece disponível no menu.
2. Como Autor, envie a aula para revisão. Como Revisor, peça um ajuste com comentário; retome, envie e aprove. Como Publicador, publique. Repita no curso que referencia a aula.
3. Crie uma oferta com o curso publicado. Teste as quatro visibilidades e suas combinações. Confira o link privado e que uma solicitação nunca abre aulas.
4. Como Aluno, solicite matrícula na vitrine. Abra o dashboard: o curso ainda não está liberado. O catálogo interno e o player permanecem bloqueados.
5. Como Principal, confirme o pagamento. Volte ao Aluno: o curso aparece no dashboard e na biblioteca. Abra o percurso, inicie a atividade, responda, salve e envie para correção.
6. Na área real, o professor reivindica a tentativa na fila de correções, avalia a rubrica fixada e finaliza. Na demonstração, o roteiro permite simular essa finalização após o envio. Confira o único crédito da aula.
7. Teste rejeição antes e depois da liberação, suspensão e cancelamento. O perfil fictício com Med-English navega no catálogo, mas não abre as aulas de AgroEnglish. A staff consulta tudo.
8. Publique uma atualização e altere a oferta. A matrícula anterior e uma atividade em andamento mantêm sua versão. O teste de banco cobre fim da carência, vencimento, renovação, aluno novo, conflitos e rollback.

Atalho: “Carregar cenário publicado” monta somente dados fictícios com um curso e uma oferta prontos. Não cria uma matrícula liberada. A demonstração nunca grava no banco operacional e seus dados ficam na aba atual.

Verificação automatizada: `npm run typecheck`, `npm run build`, `npm audit --omit=dev --audit-level=low`, `npm run test:authoring:publication`, `npm run test:authoring:player` e as suítes anteriores de autor, acesso, dashboard, catálogo, gestão e professor. Os testes de banco usam PostgreSQL isolado (PGlite), com funções existentes preservadas nas fixtures. Não se criam alunos, pagamentos ou matrículas reais para validar o fluxo.

## Próxima etapa

Etapa 5: geração por IA de planejamento de cursos e aulas. Continua pendente; aguardar “avance”. A publicação continua dependendo de revisão humana. Nenhuma chamada paga a modelos ou criação de chave de API faz parte desta etapa.
