# Garage Customs

O Garage Customs é um jogo web de customização automotiva inspirado nos antigos jogos de Flash. O jogador personaliza um Sedan, registra diferentes combinações na própria garagem, pesquisa os projetos, marca favoritos e desbloqueia conquistas.

## Como executar

1. Extraia o arquivo ZIP.
2. Abra a pasta `garage-customs` no Visual Studio Code.
3. Abra `index.html` com a extensão Live Server ou diretamente em um navegador atualizado.

Não é necessário instalar Node.js, React, Vite ou qualquer dependência. O projeto utiliza HTML, CSS e JavaScript puros.

## Funcionalidades implementadas

- **Editor do Sedan:** 13 opções de pintura, quatro estilos de rodas, ajuste visual da altura da suspensão (0 a 100), aerofólio, faixas laterais, neon e kit aerodinâmico. A prévia muda imediatamente conforme as escolhas.
- **Cadastro de projetos:** cada projeto recebe nome, estilo, identificador único, data de criação e sua própria configuração.
- **Minha Garagem:** lista os projetos registrados e permite editar ou excluir cada um. A exclusão pede confirmação.
- **Filtros e pesquisa:** busca por nome e combinação de filtros por estilo, cor da carroceria e tipo de roda. Também é possível exibir somente os favoritos e limpar todos os filtros.
- **Favoritos:** cada projeto pode ser marcado ou desmarcado como favorito.
- **Identidade da garagem:** o jogador pode alterar o nome exibido no cabeçalho e alternar entre tema claro e escuro.
- **Painel de estatísticas:** apresenta o total de projetos, favoritos, conquistas e a distribuição de projetos por estilo.
- **Conquistas:** Primeiro Projeto, Colecionador, Garagem Variada e Favoritos. Cada conquista é desbloqueada uma única vez.
- **JSON:** exporta projetos, configurações da garagem, conquistas e o rascunho atual. A importação valida os dados antes de substituir a sessão.
- **Compatibilidade:** arquivos JSON da versão anterior do editor são aceitos; a customização antiga é recuperada como rascunho para que o usuário possa registrá-la na garagem.
- **Responsividade:** os painéis e cartões se reorganizam em telas menores.

## Regras e limites

- O único modelo de veículo é o Sedan; os diferentes registros representam configurações distintas desse mesmo modelo.
- O nome de cada projeto é obrigatório e pode ter até 60 caracteres.
- A garagem aceita até 100 projetos por arquivo/sessão.
- Cada registro tem ID próprio. Editar um projeto preserva seu ID.
- O nome da garagem pode ter até 30 caracteres. Um campo vazio retorna ao nome padrão “Minha Garagem”.
- Os filtros podem ser combinados; quando nada corresponde à pesquisa, a interface informa que nenhum projeto foi encontrado.
- A exclusão exige confirmação.
- Não há `localStorage`, conta, banco de dados ou salvamento automático. As alterações ficam na memória da página até o jogador exportar o JSON.

## Conquistas

| Conquista | Regra |
|---|---|
| Primeiro Projeto | Registrar pelo menos um projeto |
| Colecionador | Registrar três projetos |
| Garagem Variada | Registrar projetos de três estilos diferentes |
| Favoritos | Marcar três projetos como favoritos |

As conquistas já desbloqueadas continuam registradas no JSON, mesmo que o jogador remova algum projeto depois.

## Formato do JSON

O formato atual utiliza o identificador `garage-customs` e a versão `2`. O arquivo contém `settings`, `projects`, `achievements` e `currentDraft`. Cada projeto armazena seu nome, modelo, estilo, configuração, favorito, raridade, status e datas.

A importação aceita somente arquivos JSON válidos de até 1 MB, com no máximo 100 projetos e identificadores sem repetição. A aplicação só troca os dados da sessão depois de validar o arquivo inteiro. Arquivos da versão antiga são carregados no editor como rascunho, sem criar automaticamente um registro na garagem.

## Organização dos arquivos

- `index.html`: estrutura das telas, formulários e controles.
- `styles.css`: aparência, temas e adaptação para diferentes larguras de tela.
- `app.js`: estado dos projetos, personalização, operações da garagem, filtros, favoritos, estatísticas, conquistas e JSON.
- `README.md`: documentação do projeto.

## Tecnologias

- HTML5
- CSS3
- JavaScript (ES6+)
- SVG para a prévia vetorial do carro
- JSON para importar e exportar os dados

Não existe etapa de compilação. O projeto pode ser hospedado em um serviço de páginas estáticas, como GitHub Pages ou Vercel.
