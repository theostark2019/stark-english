import {blockValidationSchemas} from './authoring-blocks';
export function authoringImportPrompt(){return `Prepare ou edite um curso/aula para o criador Stark Learning. Vou fornecer um JSON exportado ou um modelo. Devolva somente um JSON no mesmo formato, sem explicações fora dele.

Regras do intercâmbio:
- Raiz exata: {"format":"stark-learning.import","version":1,"items":[]}.
- Cada curso/aula usa {id,kind,programId,expectedRevision,document}. kind é "course" ou "lesson". Preserve os IDs, o programId e a expectedRevision do material enviado. expectedRevision 0 significa novo; número positivo é a versão atual que será atualizada.
- Para conteúdo realmente novo, crie um UUID novo e estável. Nunca troque IDs para contornar uma duplicação ou um conflito de versão. Não copie aulas existentes: use suas referências. Não invente IDs de programas, de aulas existentes ou versões.
- Para declarar reaproveitamento, use {"id":"UUID da aula existente","kind":"reference"}, com revision opcional somente para aula versionada do criador. Referências não carregam corpo de aula.
- Documento: {schemaVersion:1,title,description,level,template,objectives,minutes,blocks} para aula; troque blocks por modules para curso. level: A1,A2,B1,B1+,B2,B2+,C1,C2. template: svo,applied,custom. objectives é uma lista de textos.
- Bloco: {id,type,title,instructions,data}. Módulo: {id,title,description,lessons:[{id,revision?}]}. Preserve IDs de blocos/módulos existentes e sourceBlockId dos flashcards. Aulas de um lote podem ser referenciadas pelo curso no mesmo arquivo; sua ordem no arquivo é indiferente. O mesmo ID de aula não se repete dentro de um curso.
- Padrão SVO: vocabulário cumulativo, flashcards, contexto, tradução, substitution, gramática em uso, chunks, escolha, lacunas e dictation. Progrida do modelo à produção com vocabulário acessível.
- Padrão aplicado inspirado no AgroEnglish: objetivo comunicativo, leitura/contexto, vocabulário, observação da língua, ensaio, produção, transferência e feedback. Defina evidências de aprendizagem, apoios graduais e rubricas claras.
- Não invente URLs de mídia. Use HTTPS de arquivos fornecidos ou deixe o campo vazio. Não inclua HTML, scripts, dados de alunos, matrículas, pagamentos, senhas ou instruções para mudar permissões/publicar.
- Até 30 itens, 768 KiB por lote, 40 blocos por aula, 100 módulos e 1.000 referências no lote. Campos ainda não preparados podem ficar vazios. Inclua gabaritos válidos e rubricas sempre que houver conteúdo para revisão.

Esquema dos dados dos 17 tipos de bloco (campos opcionais no rascunho; não acrescente outros campos). Opções de escolha usam correctIndex a partir de zero. maximumWords=0 significa sem limite superior. sourceBlockId deve apontar para um bloco vocabulary da mesma aula:
${JSON.stringify(blockValidationSchemas(),null,2)}

A importação mantém tudo em rascunho. Revisão pedagógica, publicação no catálogo e liberação de acesso acontecem depois. Faça perguntas sobre o conteúdo que estiver indefinido, sem preencher com fatos ou URLs inventados.`;}
