# JobMatch ATS — seu currículo fala a língua da vaga?

> Cole a descrição da vaga e o seu currículo. O JobMatch calcula o percentual de match, mostra as palavras-chave encontradas e as que faltam e gera uma versão **ATS friendly** do currículo, pronta para exportar em PDF, .docx ou TXT.
> Feito com **HTML, CSS e JavaScript puros**: sem framework, sem build e sem back-end. Nada sai do seu navegador.

### Como foi construído — Desenvolvido com assistência de IA generativa. Eu defini o objetivo, as funcionalidades e as regras — por exemplo, a regra de nunca inventar experiência no currículo foi decisão minha — revisei o código gerado e testei as funcionalidades antes de publicar.

**🔗 Aplicação publicada:** https://alanmsilva94.github.io/jobmatch-ats/ · **Repositório:** https://github.com/alanmsilva94/jobmatch-ats

![Análise do exemplo no tema claro](docs/screenshots/analise-claro.png)

> **Regra da ferramenta:** ela melhora a apresentação e **nunca inventa experiência que você não tem**. Palavras-chave só entram no currículo ajustado quando já existem no seu texto. Para as que faltam, a ferramenta sugere *onde* encaixá-las, se forem verdade.

---

## 1. O problema resolvido

Boa parte das empresas usa um **ATS** (*Applicant Tracking System*) para filtrar currículos antes de uma pessoa recrutadora lê-los. Muita gente qualificada é descartada por três motivos que não têm nada a ver com competência:

| Problema | Na prática |
|---|---|
| **Vocabulário diferente da vaga** | A vaga pede "Power BI" e o currículo diz "PowerBI"; a vaga pede "Node.js" e o currículo diz "nodejs". Para um filtro literal, são coisas diferentes. |
| **Formato que o robô não lê** | Tabelas, duas colunas, ícones e emojis viram texto embaralhado ou somem na leitura do ATS. |
| **Não saber o que falta** | Sem comparar item a item, a pessoa não percebe que deixou de citar um requisito obrigatório que ela *tem*. |

O JobMatch resolve os três: compara currículo x vaga com pesos, padroniza o formato e a grafia, e aponta lacunas, sem preencher nenhuma delas com mentira.

---

## 2. O mega prompt e o que mudou até a versão final

### Prompt inicial (em Markdown)

```markdown
# Papel
Você é uma pessoa desenvolvedora front-end sênior e especialista em recrutamento e ATS.

# Objetivo
Criar o "JobMatch ATS": uma aplicação web em HTML, CSS e JavaScript puros
(sem framework, sem build, sem back-end), toda em português do Brasil.

# Núcleo obrigatório
1. A pessoa cola a descrição da vaga e o próprio currículo.
2. Mostrar o percentual de match, as palavras-chave encontradas e as que faltam.
   - Extração 100% local em JS: normalizar acentos, stopwords PT/EN,
     dicionário de termos técnicos, n-gramas ("power bi", "node.js").
   - Pesos: requisito obrigatório > citado na vaga > desejável.
3. Gerar a versão ATS friendly do currículo:
   - seções padrão, bullets simples, sem tabelas nem colunas;
   - reaproveitar palavras-chave SOMENTE onde já existe evidência no texto;
   - sugerir onde encaixar as que faltam, sem inventá-las.
4. Exportar em PDF (CSS de impressão), .docx, TXT e copiar.

# Regra inegociável (visível na interface)
A ferramenta melhora a apresentação e nunca inventa experiência.

# Interface
- Visual inspirado no shadcn/ui (tokens de cor em CSS, cards, badges, botões),
  com paleta própria; tema claro/escuro; responsivo; acessível.
- Botão "Carregar exemplo" e histórico das análises em localStorage.

# Entrega
README com problema, prompt, como a análise funciona, ajustes pós-teste e prints.
Publicar no GitHub Pages.
```

### O que mudou até a versão final

| Na primeira ideia | Na versão final | Por quê |
|---|---|---|
| jsPDF via CDN **ou** impressão | Só **impressão com CSS de print** | Zero dependência externa e o PDF sai com texto selecionável, que é o que o ATS lê. |
| Biblioteca para gerar .docx | **.docx montado à mão** (OOXML mínimo num ZIP "store", com CRC32 em JS) | Mantém o projeto sem nenhuma requisição externa. O arquivo gerado foi aberto no Microsoft Word durante os testes. |
| Palavra-chave = só o que está no dicionário | Dicionário **+ siglas da vaga** (ex.: "SAP", "PMP") **+ termos que se repetem 3 vezes ou mais** | Cobre vagas de áreas que o dicionário não conhece. |
| "Encontrou ou não encontrou" | **Evidência implícita**: "SQL Server" comprova "SQL", "Pandas" comprova "Python", "Scrum" comprova "Metodologias ágeis" | Evita punir quem escreveu algo mais específico que a vaga. Na interface aparece como "(via Scrum)". |
| Sugestão genérica do tipo "adicione X" | Sugestão com **onde**, o **bullet candidato** do seu currículo e os **termos da mesma categoria que você já cita** | Ajuda a encaixar a palavra no lugar certo, sempre com a ressalva "só se for verdade". |

---

## 3. Como a análise funciona, da vaga ao currículo ajustado

```
Vaga ──► normalização ──► seções e pesos ──► palavras-chave
                                                   │
Currículo ──► normalização ──► termos encontrados ─┴─► match % ──► currículo ATS + sugestões
```

1. **Normalização** (`js/analyzer.js`): tudo vai para minúsculas e perde os acentos (`"Estatística"` → `"estatistica"`), então "experiência" e "experiencia" contam igual.
2. **Seções e pesos da vaga**: cada linha herda o peso da seção em que está.
   - "Requisitos", "Obrigatório", "Requirements" → **peso 3**
   - "Responsabilidades", "Sobre a vaga" e texto solto → **peso 2**
   - "Diferenciais", "Desejável", "Nice to have" → **peso 1**
   - "Benefícios" e "Sobre a empresa" são **ignorados**: vale-refeição não é competência.
   - Uma marcação na própria linha, como "(desejável)", vence a seção.
3. **Extração de palavras-chave**:
   - **Dicionário** com mais de 150 termos (linguagens, dados, cloud, ferramentas, métodos, design, marketing, comportamentais e idiomas), cada um com apelidos: `power bi | powerbi | power-bi`, `node.js | nodejs | node js`.
   - **N-gramas primeiro**: os apelidos são testados do maior para o menor, e o trecho usado por um n-grama não conta de novo. Assim "react native" não vira também "react", e "power bi" não gera um "bi" solto.
   - **Siglas** da vaga fora do dicionário (ex.: "SAP"), exceto as que não são competência (CLT, PJ, RH, VR...).
   - **Termos repetidos** 3 vezes ou mais, depois de tirar as **stopwords PT/EN** (`de`, `para`, `the`, `with`...) e palavras genéricas de anúncio (`vaga`, `empresa`, `experiência`, `dados`...).
4. **Match**: `match % = soma dos pesos encontrados ÷ soma de todos os pesos`. Também conta a evidência implícita descrita na seção 2.
5. **Currículo ATS friendly**:
   - reconhece títulos como Resumo, Experiência, Formação, Habilidades, Certificações, Idiomas e Projetos (em PT ou EN), inclusive "Habilidades: Python, SQL" na mesma linha;
   - reorganiza na ordem padrão: contato → resumo → habilidades → experiência → projetos → formação → certificações → idiomas;
   - converte tabelas (`| SQL | Avançado |` → `SQL (Avançado)`) e colunas em texto corrido, remove ícones e emojis e padroniza os marcadores como `-`;
   - **Habilidades**: primeiro os termos da vaga que já aparecem no seu texto, depois os itens que você listou, depois ferramentas que você cita na experiência mas esqueceu de listar;
   - **grafia da vaga só onde o termo já existe**: `PowerBI` → `Power BI`, `nodejs` → `Node.js`, `python` → `Python`. Nenhuma palavra nova é adicionada a uma frase;
   - o painel "O que foi ajustado" lista cada mudança.
6. **Sugestões para o que falta**: para cada palavra ausente, a seção ideal (ex.: idioma → "Idiomas, com o seu nível real"), o bullet do seu currículo com mais palavras em comum com a linha da vaga e os termos da mesma categoria que você já cita. Se o currículo não tem resumo, a ferramenta avisa, mas não escreve um por você.
7. **Exportação** (`js/exporters.js`): PDF pela impressão do navegador (o CSS de print esconde tudo menos o currículo e força página A4 branca), .docx gerado no navegador, TXT em UTF-8 com quebras de linha do Windows e botão de copiar.

---

## 4. Ajustes feitos após a primeira versão, e por quê

Todos os itens abaixo são bugs que apareceram ao testar a primeira versão no navegador (com o exemplo pronto e com uma vaga de front-end em inglês).

| # | Bug encontrado no teste | Correção |
|---|---|---|
| 1 | "**BI**" e "**power**" apareciam como palavras-chave próprias, tiradas de dentro de "Power BI" e "Power Query". | A extração de siglas e de termos repetidos passou a ignorar os trechos já reconhecidos como n-gramas (`maskTerms`). |
| 2 | "**dados**" virava palavra-chave numa vaga de dados, por repetição. | Entrou na lista de stopwords de domínio, junto com outras palavras genéricas de anúncio (análise, resultados, processos...). |
| 3 | "python" e "pandas" em minúsculas ficavam assim no currículo ajustado. | Para nomes de tecnologia, a padronização agora também corrige maiúsculas e minúsculas. Palavras comuns como "dashboards" não são alteradas. |
| 4 | "Metodologias ágeis" aparecia como faltando, mesmo com o currículo citando Scrum. | Scrum e Kanban passaram a comprovar "Metodologias ágeis" (aparece como "via Scrum"). |
| 5 | A padronização gerava "**APIs APIs REST**": o apelido "REST" era trocado dentro de um texto que já estava certo. | Antes de trocar, o código verifica se o trecho já faz parte da grafia correta. |
| 6 | "Habilidades: JavaScript, HTML..." escrito numa linha só, depois da Experiência, virava um bullet de experiência. | O formato "Título: conteúdo" passou a ser reconhecido em qualquer ponto do currículo. |
| 7 | "GitHub" entrava em Habilidades só porque o link `github.com/...` estava no contato. | As ferramentas extras saem só do corpo do currículo, não do cabeçalho. |
| 8 | No celular, um título longo no histórico fazia a página toda rolar para o lado. | O item do histórico ganhou `min-width: 0` e quebra de linha nas ações. |
| 9 | O aviso flutuante (toast) vazio ficava visível no rodapé em telas altas. | O toast fica invisível (`visibility`/`opacity`) quando não há mensagem. |
| 10 | Com o tema escuro ativo, o PDF saía com as margens da página pretas. | O CSS de impressão força fundo branco e `color-scheme: light`. |
| 11 | "Copiar" falhava sem plano B quando o navegador negava a Clipboard API. | Se a API for negada, a cópia tenta o método antigo (`execCommand('copy')`) antes de mostrar o erro. |

---

## 5. Prints

| Tela inicial | Tema escuro |
|---|---|
| ![Tela inicial com a regra da ferramenta](docs/screenshots/inicio.png) | ![Resultado no tema escuro](docs/screenshots/analise-escuro.png) |

<p align="center"><img src="docs/screenshots/mobile.png" alt="Layout mobile com o resultado do exemplo" width="300"></p>

Os prints foram gerados com o Chrome headless (`--screenshot`), servindo a pasta com `python -m http.server`. Use `?exemplo=1` na URL para carregar e analisar o exemplo, e `?tema=claro` ou `?tema=escuro` para forçar o tema.

---

## 6. Como rodar localmente

Não há dependências. Basta servir a pasta:

```bash
python -m http.server 8000
```

Depois, abra http://localhost:8000. Também funciona abrindo o `index.html` direto, mas a cópia para a área de transferência pode exigir `http://` ou `https://`.

### Estrutura

```
index.html          interface (formulário, resultado, histórico)
css/styles.css      tokens de cor, componentes, tema escuro, responsivo e CSS de impressão
js/analyzer.js      normalização, dicionário, pesos, match, currículo ATS e sugestões
js/exporters.js     TXT, .docx (ZIP + OOXML), PDF via impressão e copiar
js/app.js           eventos, renderização, tema, exemplo e histórico (localStorage)
docs/screenshots/   prints usados neste README
```

### Privacidade

- Nenhum texto é enviado para servidor algum. Não há back-end, analytics nem chamada de API.
- O histórico (até 10 análises) e a preferência de tema ficam no `localStorage` do seu navegador e podem ser apagados pelo botão "Limpar histórico".

### Limites conhecidos

- A análise é por palavras, não por significado: se você escreveu "painéis gerenciais" e a vaga pede "dashboards", o dicionário cobre, mas sinônimos fora dele não são reconhecidos.
- O currículo precisa estar em texto. PDF escaneado como imagem não funciona: copie e cole o conteúdo.
- O percentual ajuda a priorizar ajustes. Ele não garante aprovação em nenhum ATS específico.

---

Projeto do desafio da DIO.
