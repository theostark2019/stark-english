# Demonstração da gestão beta

`/gestao/beta` e `/gestao/beta/crm` abrem sem login e reutilizam o componente `BetaWorkspace` da área privada. O objetivo é permitir validar o painel atualizado enquanto o usuário não consegue concluir a recuperação de senha.

O cenário é gerado por código, com 293 pessoas fictícias, 58 alunos, 74 oportunidades e 16 pares de contato em comum. A distribuição comercial inicial acompanha os totais da fotografia da importação, mas os nomes, e-mails, observações, próximos passos, vínculos e ofertas são exemplos. Endereços de e-mail usam o domínio reservado `example.invalid`; nenhum cadastro privado foi copiado para o código ou para a rota pública.

O visitante pode pesquisar e paginar, filtrar por etapa, atraso e lista de espera, abrir fichas, criar ou editar exemplos, registrar próximos passos, exigir motivo de perda e simular vínculo de conta. Marcar Ganho exige a conta fictícia vinculada e uma oferta de exemplo; representa matrícula pendente sem liberar aulas. A conferência de identidades preserva as duas fichas.

As ações são executadas por um adaptador local, sem chamar o RPC de gestão. O estado fica em `sessionStorage`, separado por aba, com validação ao restaurar; há um botão para restaurar o cenário. O botão de restauração não encerra eventual sessão autenticada do visitante. A edição usa o mesmo formulário e layout da beta, com identificação visível de dados fictícios.

Os links internos do painel apontam para as rotas públicas da demonstração. Os atalhos dos demais módulos levam às prévias já existentes. Na ficha de exemplo, ações reais de convite e acesso são substituídas por uma simulação explícita de vínculo. A página inicial, o login, a recuperação de senha e a demonstração anterior passam a mostrar o caminho para o CRM atualizado sem login.

A área `/beta` permanece autenticada e exige Principal ativo. O modo de demonstração não altera políticas RLS, permissões, usuários, senhas ou a liberação dos cursos. Não há nova migração nem importação. A falha relatada de recuperação de senha continua pendente de diagnóstico; a demonstração entrega uma forma de avaliar o painel enquanto isso.

## Verificação

`npm run test:beta:demo` cobre o cenário sintético, restauração, filtros e paginação, próxima ação, conflitos, perda, ganho pendente, conferência, navegação pública, renderização compartilhada, escape de texto e isolamento do cliente de banco. Também são executadas as regressões beta, gestão e acesso, além do build. A aceitação no navegador valida abrir o CRM sem login, editar um exemplo, navegar e reencontrar a alteração na mesma aba.
