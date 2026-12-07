# Painel de gestão navegável — Stark Learning

Este protótipo responde à revisão de 7 de dezembro de 2026: o ponto de entrada é o painel de gestão, com Alunos, CRM e Cursos visíveis. O catálogo foi cruzado com os registros atuais do Supabase e com os conteúdos nativos do repositório. Os programas reúnem 236 aulas e revisões, 33 publicadas. Veja [o cruzamento do acervo](CATALOG_CROSSWALK.md). O catálogo de aulas continua em `/courses`. A gestão compartilha o tema escuro e as capas do portal, com prateleiras por programa e navegação de ida e volta. Abrir uma aula existente leva diretamente à sua interface original; não há outra tela de leitura no painel.

## O que é possível testar

- `/gestao`: visão geral e atalhos para os três fluxos principais.
- `/gestao/alunos`: seis alunos fictícios, busca, filtros, cadastro e ficha individual.
- `/gestao/crm`: leads fictícios, etapas do funil, próxima ação, motivo de perda obrigatório, conversão para matrícula e visão da lista de espera de turmas.
- `/gestao/cursos`: 33 coleções e séries identificadas, além do programa Business English ainda sem aulas, com busca por curso, título e código de aula; cadastro e edição local, módulos e aulas de texto, vídeo, atividade ou encontro. A publicação de um curso exige pelo menos uma aula.
- `/gestao/ofertas`: cursos e horas incluídos, preço, duração de acesso, carência e quatro visibilidades combináveis. São configurações da demonstração; não existem vitrine comercial nem links privados operacionais nesse protótipo.
- `/gestao/matriculas`: matrícula pendente, simulação de comprovante, confirmação manual e liberação pelo Principal com motivo.
- `/gestao/financeiro`: valores fictícios para o Principal; conferência sem totais para o Administrativo; histórico local das ações.
- `/gestao/portal/[id]`: o mesmo componente do dashboard pós-login, em tela inteira, com cursos liberados, próximas atividades, fila de correção e KPIs ilustrativos. A faixa de demonstração identifica que os dados são fictícios. Veja [o dashboard do aluno](STUDENT_DASHBOARD.md).

## Percurso de aceite

1. Abra o painel. Em Alunos, localize Ana Clara e abra sua ficha.
2. Em Cursos, abra The SVO Protocol e selecione To Drink / To Study. A navegação deve abrir `/courses/stark-english/svo/lesson-1` diretamente, com os dez passos da aula original e sem modal de leitura. Use Gestão de cursos no cabeçalho para voltar. Depois crie um curso, acrescente um módulo e um rascunho. Abra o rascunho para editar suas instruções e publique o curso de teste.
3. Em Ofertas, crie uma oferta que inclua o novo curso.
4. Em CRM, cadastre uma pessoa fictícia, selecione a oferta e conclua a venda. A pessoa deve ser reaproveitada na ficha e na matrícula, que começa pendente.
5. Na matrícula, simule o comprovante. O acesso continua pendente.
6. Confirme o pagamento. Na visão do aluno, o curso deve aparecer. Aulas do acervo publicado abrem no player existente; rascunhos locais aparecem em preparação até a integração operacional.
7. Recarregue a página. Os registros criados devem permanecer neste navegador.
8. Troque o Perfil de teste para Administrativo. A conferência continua disponível, e os valores e totais deixam de ser exibidos.
9. Volte a Principal. Libere uma matrícula pendente com motivo. O acesso deve ficar ativo sem transformar o pagamento em confirmado.
10. Use Recomeçar demonstração para restaurar os exemplos locais.

## Dados e limites

Nomes de pessoas, contatos, preços e vínculos comerciais são exemplos. Os títulos, códigos e estágios dos cursos e aulas foram conferidos no acervo existente em 7 de dezembro de 2026. As alterações são persistidas em `localStorage`, por navegador e por origem. Não há sincronização entre computadores; mudar para outra URL de preview cria outro ambiente local. O catálogo contém uma captura dos metadados do Supabase, cruzada com as aulas SVO e AgroEnglish já presentes no código. Pessoas e registros comerciais não são importados do Notion ou do Supabase. As edições deste painel são rascunhos locais e não gravam nos sistemas operacionais.

O seletor de perfis é uma simulação visual e funcional dos fluxos, não autenticação nem autorização de produção. Os dados fictícios estão no cliente. Os controles reais de RLS e permissões da plataforma anterior não foram alterados por esta entrega.

O motivo, o autor e a data das ações ficam em um histórico local editável pelo proprietário do navegador; não é uma trilha de auditoria inviolável. Comprovantes são simulados, sem upload de documentos ou confirmação bancária. Não há checkout, cobrança real, envio de e-mail ou WhatsApp.

Os campos de prazo, carência e horas são demonstrativos; expiração automática, suspensão por inadimplência e consumo de créditos não foram implementados neste protótipo. A lista de espera é um exemplo de visualização: não envia convites nem cria turmas operacionais. A gestão armazena somente referências das aulas do acervo, com código, estado e destino original. Nenhum corpo de aula é copiado para uma tela de leitura paralela. A integração limpa os textos copiados pelas versões anteriores e preserva os rascunhos de autoria. A visão do aluno de exemplo filtra as unidades do acervo para mostrar somente as publicadas; rascunhos locais não têm um segundo player. Os formulários aceitam somente URLs de vídeo HTTPS. Os links das aulas preservam a autenticação e as permissões das rotas originais; liberar uma matrícula de demonstração não concede acesso operacional no Supabase.

## Verificação

```bash
npm ci --ignore-scripts
npm run typecheck
npm run test:management
npm run test:catalog
npm run test:dashboard
node scripts/test-stark02-content.mjs
npm run build
```

Os testes de domínio cobrem cadastro e deduplicação de pessoas, autoria de cursos e edição de rascunhos sem duplicação, impedimento de copiar ou sobrescrever referências do acervo, rejeição de URLs inseguras, configuração de ofertas, conversão sem duplicar matrícula, envio de comprovante sem liberar acesso, confirmação manual idempotente, simulação de papéis e liberação excepcional com motivo e preservação do status financeiro.

As dependências da implementação anterior foram preservadas. Os alertas de segurança já identificados nesse conjunto não são considerados corrigidos por este protótipo. O banco operacional, os usuários reais e o upload autenticado de evidências exigem uma etapa própria de integração e homologação.
