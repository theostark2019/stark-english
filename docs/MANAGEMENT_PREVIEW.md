# Painel de gestão navegável — Stark Learning

Este protótipo responde à revisão de 7 de dezembro de 2026: o ponto de entrada agora é o painel de gestão, com Alunos, CRM e Cursos visíveis. O catálogo anterior de aulas continua em `/courses`.

## O que é possível testar

- `/gestao`: visão geral e atalhos para os três fluxos principais.
- `/gestao/alunos`: seis alunos fictícios, busca, filtros, cadastro e ficha individual.
- `/gestao/crm`: leads fictícios, etapas do funil, próxima ação, motivo de perda obrigatório, conversão para matrícula e visão da lista de espera de turmas.
- `/gestao/cursos`: cadastro de cursos, edição das informações, criação de módulos e aulas de texto, vídeo, atividade ou encontro. A publicação de um curso exige pelo menos uma aula.
- `/gestao/ofertas`: cursos e horas incluídos, preço, duração de acesso, carência e quatro visibilidades combináveis. São configurações da demonstração; não existem vitrine comercial nem links privados operacionais nesse protótipo.
- `/gestao/matriculas`: matrícula pendente, simulação de comprovante, confirmação manual e liberação pelo Principal com motivo.
- `/gestao/financeiro`: valores fictícios para o Principal; conferência sem totais para o Administrativo; histórico local das ações.
- `/gestao/portal/[id]`: visão do aluno de exemplo, com cursos efetivamente liberados pelas ações da demonstração e leitura das aulas criadas.

## Percurso de aceite

1. Abra o painel. Em Alunos, localize Ana Clara e abra sua ficha.
2. Em Cursos, crie um curso, acrescente um módulo e uma aula. Abra a aula para conferir o conteúdo e publique o curso.
3. Em Ofertas, crie uma oferta que inclua o novo curso.
4. Em CRM, cadastre uma pessoa fictícia, selecione a oferta e conclua a venda. A pessoa deve ser reaproveitada na ficha e na matrícula, que começa pendente.
5. Na matrícula, simule o comprovante. O acesso continua pendente.
6. Confirme o pagamento. Na visão do aluno, o curso e a aula devem aparecer.
7. Recarregue a página. Os registros criados devem permanecer neste navegador.
8. Troque o Perfil de teste para Administrativo. A conferência continua disponível, e os valores e totais deixam de ser exibidos.
9. Volte a Principal. Libere uma matrícula pendente com motivo. O acesso deve ficar ativo sem transformar o pagamento em confirmado.
10. Use Recomeçar demonstração para restaurar os exemplos locais.

## Dados e limites

Todos os nomes, contatos, preços e vínculos do painel são exemplos. As alterações são persistidas em `localStorage`, por navegador e por origem. Não há sincronização entre computadores; mudar para outra URL de preview cria outro ambiente local. Os registros do painel não são importados do Notion nem do Supabase, e o painel não grava nos sistemas operacionais.

O seletor de perfis é uma simulação visual e funcional dos fluxos, não autenticação nem autorização de produção. Os dados fictícios estão no cliente. Os controles reais de RLS e permissões da plataforma anterior não foram alterados por esta entrega.

O motivo, o autor e a data das ações ficam em um histórico local editável pelo proprietário do navegador; não é uma trilha de auditoria inviolável. Comprovantes são simulados, sem upload de documentos ou confirmação bancária. Não há checkout, cobrança real, envio de e-mail ou WhatsApp.

Os campos de prazo, carência e horas são demonstrativos; expiração automática, suspensão por inadimplência e consumo de créditos não foram implementados neste protótipo. A lista de espera é um exemplo de visualização: não envia convites nem cria turmas operacionais. Conteúdos de exemplo e aulas escritas no editor são exibidos como texto seguro; vídeos aceitam somente links HTTPS e abrem em aba separada.

## Verificação

```bash
npm ci --ignore-scripts
npm run typecheck
npm run test:management
node scripts/test-stark02-content.mjs
npm run build
```

Os testes de domínio cobrem cadastro e deduplicação de pessoas, autoria de cursos, rejeição de URLs inseguras, configuração de ofertas, conversão sem duplicar matrícula, envio de comprovante sem liberar acesso, confirmação manual idempotente, simulação de papéis e liberação excepcional com motivo e preservação do status financeiro.

As dependências da implementação anterior foram preservadas. Os alertas de segurança já identificados nesse conjunto não são considerados corrigidos por este protótipo. O banco operacional, os usuários reais e o upload autenticado de evidências exigem uma etapa própria de integração e homologação.
