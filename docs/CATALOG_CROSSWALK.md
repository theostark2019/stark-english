# Cruzamento do acervo com a gestão

Conferência em 7 de dezembro de 2026. Foram lidos somente metadados de cursos, séries, episódios, coleções e unidades. O projeto Supabase estava pausado e foi reativado para a consulta; não foram alterados conteúdos, matrículas, usuários ou políticas.

## Resultado por programa

| Programa | Organização | Aulas e revisões cadastradas | Publicadas |
| --- | --- | ---: | ---: |
| Stark English | 24 coleções; SVO e DVC têm unidades cadastradas | 60 | 20 |
| AgroEnglish | 8 séries: 48 unidades anteriores e 96 novas | 144 | 12 |
| Med-English | Anatomy & Body Systems | 32 | 1 |
| Business English | Programa cadastrado, ainda sem séries ou aulas | 0 | 0 |
| Total | 33 coleções/séries e 1 programa sem aulas | 236 | 33 |

SVO preserva 15 aulas e 5 revisões, em 5 blocos. DVC preserva 30 aulas e 10 revisões, em 10 blocos. As 96 unidades AgroEnglish 0.2 continuam como rascunhos; as 48 anteriores são preservadas. Os quantitativos planejados de Tell Your Story, cursos curtos e Grammar in Use não foram transformados em aulas fictícias.

## Correspondência no painel

| Programa | Curso, coleção ou série | Tipo | Unidades cadastradas | Publicadas | Estado do acervo |
| --- | --- | --- | ---: | ---: | --- |
| Stark English | The SVO Protocol | Série | 20 | 20 | Publicado |
| Stark English | The English Way — DVC | Série | 40 | 0 | Materiais identificados |
| AgroEnglish | A1 Foundations | Série | 12 | 12 | Publicado |
| AgroEnglish | A2 Agricultural Practice | Série | 12 | 0 | Em preparação |
| AgroEnglish | Meet the farm | Série | 24 | 0 | Em preparação |
| AgroEnglish | Make things happen | Série | 24 | 0 | Em preparação |
| AgroEnglish | Work with confidence | Série | 24 | 0 | Em preparação |
| AgroEnglish | Lead the conversation | Série | 24 | 0 | Em preparação |
| AgroEnglish | B1 Professional Agronomy | Série | 12 | 0 | Em preparação |
| AgroEnglish | B2 Global Agriculture | Série | 12 | 0 | Em preparação |
| Med-English | Anatomy & Body Systems | Série | 32 | 1 | Publicado |
| Stark English | People & Stories | Entrevistas | 0 | 0 | Planejado |
| Stark English | Careers & Experiences | Entrevistas | 0 | 0 | Planejado |
| Stark English | Bluey: The Magic Xylophone | Curso curto | 0 | 0 | Planejado |
| Stark English | Dumbledore's Army — Troll Hunt | Curso curto | 0 | 0 | Planejado |
| Stark English | My City, My House, My Room | Curso curto | 0 | 0 | Planejado |
| Stark English | Big City or Countryside? | Curso curto | 0 | 0 | Planejado |
| Stark English | Tell Me About Yourself | Curso curto | 0 | 0 | Planejado |
| Stark English | AI: Before and After | Curso curto | 0 | 0 | Planejado |
| Stark English | Rainwater Collection | Curso curto | 0 | 0 | Planejado |
| Stark English | Coffee with V60 | Curso curto | 0 | 0 | Planejado |
| Stark English | Tell Your Story | Série | 0 | 0 | Planejado |
| Stark English | Stark 1.0 | Série | 0 | 0 | Planejado |
| Stark English | Real Easy English | Série | 0 | 0 | Materiais identificados |
| Stark English | 6 Minute English | Série | 0 | 0 | Materiais identificados |
| Stark English | The London Letter Challenge | Série | 0 | 0 | Materiais identificados |
| Stark English | Songs & Transcripts | Série | 0 | 0 | Planejado |
| Stark English | Grammar in Use: Present Simple | Short | 0 | 0 | Materiais identificados |
| Stark English | Grammar in Use: Articles | Short | 0 | 0 | Materiais identificados |
| Stark English | Grammar in Use: Many / Much / Very | Short | 0 | 0 | Materiais identificados |
| Stark English | Grammar in Use: Adjectives | Short | 0 | 0 | Materiais identificados |
| Stark English | Grammar in Use: Adverbs | Short | 0 | 0 | Materiais identificados |
| Stark English | Grammar in Use: Past Simple | Short | 0 | 0 | Materiais identificados |
| Business English | Business English | Programa | 0 | 0 | Planejado |

## Regras de integração

- Códigos de episódio são a chave de correspondência: SVO e DVC não aparecem duas vezes como coleção e série.
- Os quatro programas mantêm seus nomes; coleções e séries viram percursos de gestão e agrupam as aulas reais.
- Aulas e revisões mantêm a ordem, o código, o nível e o estado de publicação.
- A gestão mantém apenas metadados e vínculos. Selecionar qualquer aula do acervo abre diretamente sua interface original, na mesma aba, com as atividades, mídias e registros existentes.
- A prévia de leitura em modal foi removida. Nenhum texto ou exercício é reconstruído no painel; a atualização remove as cópias guardadas pela versão anterior no mesmo navegador.
- Rascunhos locais abrem somente o formulário de autoria. O editor não cria outra tela de aula nem permite editar uma referência do acervo.
- A identidade escura, as capas e a navegação ligam gestão e catálogo do aluno; as coleções são exibidas em prateleiras horizontais.
- Referências e planos ficam identificados como tais. Quantidade prevista não conta como aula cadastrada ou publicada.
- A visão do aluno de exemplo filtra unidades do acervo para mostrar somente as publicadas.
- Cursos, módulos e aulas de teste criados localmente são preservados ao integrar um novo catálogo no mesmo navegador e origem.
- Os IDs de demonstração usados nas ofertas foram mantidos, para preservar os vínculos de teste.
- Pessoas, leads, preços, pagamentos e matrículas continuam fictícios; os cursos e aulas do acervo são reais. As edições do painel são locais e não escrevem no banco operacional.

## Verificação

O teste de cruzamento exige correspondência de todos os 236 códigos, sem duplicação, e preservação de todos os estados de publicação. Verifica também SVO 15+5, DVC 30+10, AgroEnglish 48+96, Med-English 32, Business sem aulas fictícias preservação de rascunhos locais, destinos das aulas originais e remoção das cópias persistidas pela prévia anterior.

```bash
npm run test:catalog
npm run test:management
npm run typecheck
node scripts/test-stark02-content.mjs
npm run build
```

A captura está em src/data/existing-learning-catalog.json. Ela não contém alunos reais, respostas de alunos, valores financeiros, chaves ou corpos privados de aulas. A sincronização permanente e a edição operacional do catálogo no Supabase são uma etapa distinta desta demonstração.
