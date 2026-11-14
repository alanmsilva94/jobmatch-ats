/* JobMatch ATS — motor de análise (100% local, sem rede).
 * Extrai palavras-chave da vaga, compara com o currículo e gera a versão ATS friendly.
 * Exposto em window.JobMatch para a interface e para testes no console. */
(function () {
  'use strict';

  /* ---------- Normalização ---------- */
  function norm(s) {
    return String(s || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[‘’“”]/g, "'")
      .toLowerCase();
  }
  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); }

  /* ---------- Stopwords PT/EN (+ termos genéricos de anúncio de vaga) ---------- */
  var STOPWORDS = new Set((
    'a o e é de do da dos das em no na nos nas um uma uns umas para por pelo pela pelos pelas com sem sob sobre ' +
    'que se ou ao aos as os mais menos muito muita muitos muitas como seu sua seus suas nosso nossa nossos nossas ' +
    'este esta estes estas esse essa isso isto aquele aquela entre ate até também tambem já ja não nao sim ser ter ' +
    'estar será sera são sao foi era há ha onde quando qual quais quem cada todo toda todos todas outro outra ' +
    'the and or of to in on for with without by at from as is are be an a this that these those you your we our ' +
    'will can must should have has it its their they them who what which how not but if into over per ' +
    'vaga vagas empresa empresas time times area areas experiencia experiencias conhecimento conhecimentos ' +
    'requisito requisitos desejavel desejaveis diferencial diferenciais obrigatorio obrigatoria obrigatorios ' +
    'atividades responsabilidades beneficios beneficio buscamos procuramos pessoa pessoas profissional ' +
    'atuar atuacao trabalhar trabalho junto apoiar apoio garantir realizar desenvolver criar fazer ' +
    'nivel boa bom bons boas forte solida solido grande novos novas novo nova anos ano mes meses dia dias ' +
    'local modelo hibrido remoto presencial contratacao salario horario semana ' +
    'experience knowledge team company role job work working years strong good plus nice requirements ' +
    'responsibilities benefits skills ability ' +
    'dados analise analises analista analistas negocio negocios resultados relatorios processos rotinas ferramentas pessoa gestores clientes'
  ).split(/\s+/).map(norm));

  /* Siglas que aparecem em vagas mas não são competências */
  var ACRONYM_IGNORE = new Set(('CLT PJ RH TI LTDA SA S/A CNPJ CPF VR VA VT PLR EUA BR SP RJ MG PR RS SC BA PE CE DF ' +
    'PCD CEO CTO CFO COO HR OK USD BRL CV ATS').split(' '));

  /* ---------- Dicionário de termos (canônico, categoria, apelidos normalizados) ---------- */
  var RAW_TERMS = [
    // linguagens
    ['Python', 'lang', 'python'], ['Java', 'lang', 'java'], ['JavaScript', 'lang', 'javascript|js|ecmascript'],
    ['TypeScript', 'lang', 'typescript'], ['C#', 'lang', 'c#|csharp'], ['C++', 'lang', 'c++|cpp'],
    ['PHP', 'lang', 'php'], ['Ruby', 'lang', 'ruby'], ['Kotlin', 'lang', 'kotlin'], ['Swift', 'lang', 'swift'],
    ['Go', 'lang', 'golang|linguagem go'], ['Rust', 'lang', 'rust'], ['Scala', 'lang', 'scala'],
    ['R', 'lang', 'linguagem r|r studio|rstudio'], ['VBA', 'lang', 'vba|macros'], ['Dart', 'lang', 'dart'],
    ['Shell Script', 'lang', 'shell script|bash|shell'],
    // web e mobile
    ['HTML', 'web', 'html|html5'], ['CSS', 'web', 'css|css3'], ['React', 'web', 'react|react.js|reactjs'],
    ['Angular', 'web', 'angular|angularjs'], ['Vue.js', 'web', 'vue.js|vuejs|vue'],
    ['Node.js', 'web', 'node.js|nodejs|node js|node'], ['Next.js', 'web', 'next.js|nextjs', ['React']],
    ['Express', 'web', 'express.js|expressjs|express', ['Node.js']], ['Django', 'web', 'django', ['Python']],
    ['Flask', 'web', 'flask', ['Python']], ['FastAPI', 'web', 'fastapi', ['Python']],
    ['Spring Boot', 'web', 'spring boot|spring', ['Java']], ['.NET', 'web', '.net|dotnet|asp.net|.net core'],
    ['Laravel', 'web', 'laravel', ['PHP']], ['APIs REST', 'web', 'api rest|apis rest|rest api|rest apis|restful|rest'],
    ['GraphQL', 'web', 'graphql'], ['Tailwind CSS', 'web', 'tailwind css|tailwindcss|tailwind', ['CSS']],
    ['Bootstrap', 'web', 'bootstrap'], ['jQuery', 'web', 'jquery'],
    ['React Native', 'web', 'react native', ['React']], ['Flutter', 'web', 'flutter', ['Dart']],
    ['Front-end', 'web', 'front-end|frontend|front end'], ['Back-end', 'web', 'back-end|backend|back end'],
    ['Full stack', 'web', 'full stack|fullstack|full-stack'],
    ['Microsserviços', 'web', 'microsservicos|microservicos|microsservico|microservices|microservice'],
    // dados
    ['SQL', 'data', 'sql'], ['Power BI', 'data', 'power bi|powerbi|power-bi'], ['Tableau', 'data', 'tableau'],
    ['Excel', 'data', 'excel|excel avancado|planilhas'], ['ETL', 'data', 'etl|elt'],
    ['Pandas', 'data', 'pandas', ['Python']], ['NumPy', 'data', 'numpy', ['Python']],
    ['Machine Learning', 'data', 'machine learning|aprendizado de maquina'],
    ['Deep Learning', 'data', 'deep learning|redes neurais'], ['Estatística', 'data', 'estatistica|statistics|estatisticas'],
    ['Data Warehouse', 'data', 'data warehouse|datawarehouse'], ['Data Lake', 'data', 'data lake|datalake'],
    ['Big Data', 'data', 'big data'], ['Spark', 'data', 'spark|pyspark|apache spark'],
    ['Airflow', 'data', 'airflow|apache airflow'], ['dbt', 'data', 'dbt'], ['DAX', 'data', 'dax', ['Power BI']],
    ['Power Query', 'data', 'power query', ['Power BI']], ['Looker Studio', 'data', 'looker studio|google data studio|data studio'],
    ['Looker', 'data', 'looker'], ['Qlik', 'data', 'qlik|qlik sense|qlikview'],
    ['Scikit-learn', 'data', 'scikit-learn|sklearn|scikit learn', ['Python']], ['TensorFlow', 'data', 'tensorflow'],
    ['PyTorch', 'data', 'pytorch'], ['Modelagem de dados', 'data', 'modelagem de dados|data modeling|modelagem dimensional'],
    ['Databricks', 'data', 'databricks'], ['Inteligência Artificial', 'data', 'inteligencia artificial|artificial intelligence|ia generativa|genai'],
    ['LLM', 'data', 'llm|llms'], ['Business Intelligence', 'data', 'business intelligence'],
    ['Análise de dados', 'data', 'analise de dados|analises de dados|data analysis|analise de dado'],
    ['Dashboards', 'data', 'dashboards|dashboard|paineis gerenciais'],
    ['Data Storytelling', 'data', 'data storytelling|storytelling'],
    // bancos
    ['PostgreSQL', 'db', 'postgresql|postgres', ['SQL']], ['MySQL', 'db', 'mysql', ['SQL']],
    ['SQL Server', 'db', 'sql server|mssql', ['SQL']], ['Oracle', 'db', 'oracle', ['SQL']],
    ['MongoDB', 'db', 'mongodb|mongo'], ['Redis', 'db', 'redis'], ['NoSQL', 'db', 'nosql'],
    ['BigQuery', 'db', 'bigquery|big query', ['SQL']], ['Snowflake', 'db', 'snowflake'], ['Firebase', 'db', 'firebase'],
    // cloud e devops
    ['AWS', 'cloud', 'aws|amazon web services'], ['Azure', 'cloud', 'azure|microsoft azure'],
    ['GCP', 'cloud', 'gcp|google cloud|google cloud platform'], ['Docker', 'cloud', 'docker'],
    ['Kubernetes', 'cloud', 'kubernetes|k8s'], ['Terraform', 'cloud', 'terraform'],
    ['CI/CD', 'cloud', 'ci/cd|ci cd|cicd|integracao continua|entrega continua'], ['Jenkins', 'cloud', 'jenkins'],
    ['GitHub Actions', 'cloud', 'github actions', ['GitHub', 'Git', 'CI/CD']], ['Linux', 'cloud', 'linux'],
    ['Cloud', 'cloud', 'cloud|computacao em nuvem|nuvem'],
    // ferramentas
    ['Git', 'tool', 'git'], ['GitHub', 'tool', 'github', ['Git']], ['GitLab', 'tool', 'gitlab', ['Git']],
    ['Jira', 'tool', 'jira'], ['Confluence', 'tool', 'confluence'], ['Figma', 'tool', 'figma'],
    ['Trello', 'tool', 'trello'], ['Notion', 'tool', 'notion'], ['SAP', 'tool', 'sap'],
    ['Salesforce', 'tool', 'salesforce'], ['HubSpot', 'tool', 'hubspot'],
    ['Google Analytics', 'tool', 'google analytics|ga4'], ['Postman', 'tool', 'postman'],
    ['Pacote Office', 'tool', 'pacote office|microsoft office|ms office'], ['Selenium', 'tool', 'selenium'],
    ['Cypress', 'tool', 'cypress'], ['Jest', 'tool', 'jest'],
    ['Testes automatizados', 'tool', 'testes automatizados|automacao de testes|test automation|testes automaticos'],
    ['Testes unitários', 'tool', 'testes unitarios|teste unitario|unit tests|unit testing'], ['TDD', 'tool', 'tdd'],
    ['ERP', 'tool', 'erp'], ['CRM', 'tool', 'crm'],
    // métodos e gestão
    ['Scrum', 'method', 'scrum', ['Metodologias ágeis']], ['Kanban', 'method', 'kanban', ['Metodologias ágeis']],
    ['Metodologias ágeis', 'method', 'metodologias ageis|metodologia agil|agil|ageis|agile'],
    ['OKR', 'method', 'okr|okrs'], ['KPIs', 'method', 'kpi|kpis|indicadores de desempenho|indicadores'],
    ['Lean', 'method', 'lean'], ['Six Sigma', 'method', 'six sigma|seis sigma'], ['ITIL', 'method', 'itil'],
    ['Gestão de projetos', 'method', 'gestao de projetos|gerenciamento de projetos|project management'],
    ['Design Thinking', 'method', 'design thinking'], ['LGPD', 'method', 'lgpd|gdpr'],
    ['Gestão de equipes', 'method', 'gestao de equipes|gestao de equipe|lideranca de equipe|lideranca de equipes|team management'],
    // design
    ['UX', 'design', 'ux|user experience|experiencia do usuario'], ['UI', 'design', 'ui|user interface'],
    ['UX Research', 'design', 'ux research|pesquisa com usuarios|user research'],
    ['Prototipação', 'design', 'prototipacao|prototipagem|prototyping|prototipos|prototipo'],
    ['Design System', 'design', 'design system|design systems'],
    ['Acessibilidade', 'design', 'acessibilidade|accessibility|wcag'],
    // marketing e negócios
    ['SEO', 'mkt', 'seo'], ['Marketing digital', 'mkt', 'marketing digital|digital marketing'],
    ['Google Ads', 'mkt', 'google ads|adwords'], ['Meta Ads', 'mkt', 'meta ads|facebook ads'],
    ['Inbound marketing', 'mkt', 'inbound marketing|inbound'], ['Copywriting', 'mkt', 'copywriting|copy'],
    ['Mídias sociais', 'mkt', 'midias sociais|redes sociais|social media'], ['Growth', 'mkt', 'growth|growth hacking'],
    ['Atendimento ao cliente', 'biz', 'atendimento ao cliente|customer service|customer success|sucesso do cliente'],
    ['Negociação', 'biz', 'negociacao|negotiation'], ['Vendas', 'biz', 'vendas|sales'],
    // comportamentais
    ['Comunicação', 'soft', 'comunicacao|communication|comunicativo|comunicativa'],
    ['Trabalho em equipe', 'soft', 'trabalho em equipe|teamwork|colaboracao|colaborativo|colaborativa'],
    ['Liderança', 'soft', 'lideranca|leadership'], ['Proatividade', 'soft', 'proatividade|proativo|proativa|proactive'],
    ['Resolução de problemas', 'soft', 'resolucao de problemas|solucao de problemas|problem solving|problem-solving'],
    ['Pensamento analítico', 'soft', 'pensamento analitico|perfil analitico|analytical thinking'],
    ['Autonomia', 'soft', 'autonomia|autonomo|autonoma'], ['Adaptabilidade', 'soft', 'adaptabilidade|flexibilidade'],
    ['Organização', 'soft', 'organizacao|organizado|organizada'],
    // idiomas
    ['Inglês', 'idioma', 'ingles|english'], ['Espanhol', 'idioma', 'espanhol|spanish']
  ];

  var TERMS = RAW_TERMS.map(function (r) {
    var aliases = r[2].split('|');
    var canonNorm = norm(r[0]);
    if (aliases.indexOf(canonNorm) === -1) aliases.unshift(canonNorm);
    return { name: r[0], cat: r[1], aliases: aliases, implies: r[3] || [] };
  });
  var TERM_BY_NAME = {};
  TERMS.forEach(function (t) { TERM_BY_NAME[t.name] = t; });

  /* Todos os apelidos, do maior para o menor: n-gramas longos têm prioridade ("react native" antes de "react"). */
  var ALIAS_INDEX = [];
  TERMS.forEach(function (t) {
    t.aliases.forEach(function (a) {
      ALIAS_INDEX.push({
        alias: a, term: t,
        re: new RegExp('(?<![a-z0-9])' + escapeRe(a) + '(?![a-z0-9#+])', 'g')
      });
    });
  });
  ALIAS_INDEX.sort(function (x, y) { return y.alias.length - x.alias.length; });

  var CATEGORY_LABEL = {
    lang: 'Linguagem', web: 'Desenvolvimento', data: 'Dados', db: 'Banco de dados', cloud: 'Cloud e DevOps',
    tool: 'Ferramenta', method: 'Método e gestão', design: 'Design', mkt: 'Marketing', biz: 'Negócios',
    soft: 'Comportamental', idioma: 'Idioma', outro: 'Termo da vaga'
  };

  /* Encontra termos do dicionário em um texto já normalizado. Spans já usados por um n-grama
   * maior não contam de novo ("power bi" não vira também "bi"). Retorna Map nome -> {term, alias, count}. */
  function findTerms(normText) {
    var used = [];
    var found = new Map();
    ALIAS_INDEX.forEach(function (entry) {
      entry.re.lastIndex = 0;
      var m;
      while ((m = entry.re.exec(normText)) !== null) {
        var s = m.index, e = s + m[0].length;
        var overlap = used.some(function (u) { return s < u[1] && e > u[0]; });
        if (overlap) continue;
        used.push([s, e]);
        found.spans = used;
        var cur = found.get(entry.term.name);
        if (cur) cur.count++;
        else found.set(entry.term.name, { term: entry.term, alias: entry.alias, count: 1 });
      }
    });
    found.spans = used;
    return found;
  }
  /* Apaga do texto os trechos já reconhecidos como termos (para não contar "power" de "power bi" de novo). */
  function maskTerms(normText) {
    var f = findTerms(normText), out = normText.split('');
    f.spans.forEach(function (sp) { for (var i = sp[0]; i < sp[1]; i++) out[i] = ' '; });
    return out.join('');
  }

  /* ---------- Leitura da vaga ---------- */
  var REQ_RE = /(requisito|obrigatori|exigid|imprescindivel|indispensavel|must[- ]have|required|requirements|qualificac|o que esperamos|o que voce precisa|voce precisa ter)/;
  var DES_RE = /(desejav|diferencia|nice[- ]to[- ]have|preferred|bonus|sera um plus|e um plus|seria otimo|plus)/;
  var IGNORE_RE = /(beneficio|benefits|o que oferecemos|oferecemos|remuneracao|salario|sobre a empresa|sobre nos|quem somos|about us)/;
  var NEUTRAL_RE = /(responsabilidade|atividades|atribuic|o que voce vai fazer|sobre a vaga|descricao|responsibilities|what you will do)/;

  var WEIGHT = { req: 3, neutral: 2, des: 1 };
  var WEIGHT_LABEL = { 3: 'Obrigatório', 2: 'Citado na vaga', 1: 'Desejável' };

  function isHeaderLine(raw) {
    var t = raw.trim();
    if (!t || t.length > 70) return false;
    if (/[:：]\s*$/.test(t)) return true;
    if (/^#+\s/.test(t)) return true;
    var words = t.split(/\s+/).length;
    return words <= 6 && !/[.;,]$/.test(t) && !/^[-•*·▪●◦–]/.test(t);
  }

  function parseJob(jobText) {
    var lines = String(jobText || '').split(/\r?\n/);
    var context = 'neutral';
    var keywords = new Map(); // name -> {name, cat, weight, count}
    var jobLines = [];

    function add(name, cat, weight, count) {
      var cur = keywords.get(name);
      if (cur) { cur.weight = Math.max(cur.weight, weight); cur.count += count; }
      else keywords.set(name, { name: name, cat: cat, weight: weight, count: count });
    }

    lines.forEach(function (raw) {
      var n = norm(raw).trim();
      if (!n) return;
      if (isHeaderLine(raw)) {
        if (IGNORE_RE.test(n)) context = 'ignore';
        else if (DES_RE.test(n)) context = 'des';
        else if (REQ_RE.test(n)) context = 'req';
        else if (NEUTRAL_RE.test(n)) context = 'neutral';
      }
      if (context === 'ignore') return;
      var lineCtx = context;
      // marcações na própria linha vencem o contexto da seção
      if (/\((desejavel|diferencial|plus)\)|desejavel|diferencial|nice to have/.test(n) && !isHeaderLine(raw)) lineCtx = 'des';
      else if (/obrigatori|imprescindivel|indispensavel|\(required\)/.test(n) && !isHeaderLine(raw)) lineCtx = 'req';
      var w = WEIGHT[lineCtx];
      jobLines.push({ text: raw.trim(), norm: n, masked: maskTerms(n), weight: w });

      findTerms(n).forEach(function (v, name) { add(name, v.term.cat, w, v.count); });
      var masked = maskTerms(n);

      // siglas fora do dicionário (ex.: "SAP", "PMP", "ANBIMA")
      var acr = isHeaderLine(raw) ? [] : (raw.match(/(?<![A-Za-zÀ-ÿ0-9])[A-Z][A-Z0-9]{1,5}(?![A-Za-zÀ-ÿ0-9])/g) || []);
      acr.forEach(function (a) {
        if (ACRONYM_IGNORE.has(a)) return;
        var an = norm(a);
        if (STOPWORDS.has(an)) return;
        if (findTerms(an).size) return; // já coberta pelo dicionário
        // sigla que é só pedaço de um termo já reconhecido ("BI" de "Power BI")
        if (!new RegExp('(?<![a-z0-9])' + escapeRe(an) + '(?![a-z0-9])').test(masked)) return;
        add(a, 'outro', w, 1);
      });
    });

    // termos repetidos (3+ vezes) que não são stopwords nem do dicionário
    var freq = new Map();
    jobLines.forEach(function (l) {
      (l.masked.match(/[a-z][a-z0-9+#.-]{3,}/g) || []).forEach(function (tok) {
        tok = tok.replace(/[.-]+$/, '');
        if (tok.length < 4 || STOPWORDS.has(tok)) return;
        if (findTerms(tok).size) return;
        var cur = freq.get(tok) || { count: 0, weight: 0 };
        cur.count++; cur.weight = Math.max(cur.weight, l.weight);
        freq.set(tok, cur);
      });
    });
    Array.from(freq.entries())
      .filter(function (e) { return e[1].count >= 3; })
      .sort(function (a, b) { return b[1].count - a[1].count; })
      .slice(0, 5)
      .forEach(function (e) { add(e[0], 'outro', Math.min(e[1].weight, 2), e[1].count); });

    // título: primeira linha não vazia
    var title = (lines.find(function (l) { return l.trim(); }) || 'Vaga sem título').trim().replace(/[:#]/g, '').slice(0, 80);
    return { title: title, keywords: Array.from(keywords.values()), lines: jobLines };
  }

  /* ---------- Comparação ---------- */
  function analyze(jobText, resumeText) {
    var job = parseJob(jobText);
    var resumeNorm = norm(resumeText);
    var resumeTerms = findTerms(resumeNorm);
    // termos implícitos: "SQL Server" comprova "SQL", "Pandas" comprova "Python"
    var implied = new Map();
    resumeTerms.forEach(function (v) {
      v.term.implies.forEach(function (name) { if (!resumeTerms.has(name)) implied.set(name, v.term.name); });
    });

    var found = [], missing = [], total = 0, got = 0;
    job.keywords.forEach(function (k) {
      total += k.weight;
      var hit = null;
      if (k.cat === 'outro') {
        var re = new RegExp('(?<![a-z0-9])' + escapeRe(norm(k.name)) + '(?![a-z0-9])');
        if (re.test(resumeNorm)) hit = { via: null };
      } else if (resumeTerms.has(k.name)) {
        var r = resumeTerms.get(k.name);
        hit = { via: null, alias: r.alias };
      } else if (implied.has(k.name)) {
        hit = { via: implied.get(k.name) };
      }
      if (hit) { got += k.weight; found.push(Object.assign({}, k, hit)); }
      else missing.push(k);
    });
    var sortFn = function (a, b) { return b.weight - a.weight || b.count - a.count || a.name.localeCompare(b.name); };
    found.sort(sortFn); missing.sort(sortFn);
    var score = total ? Math.round((got / total) * 100) : 0;

    var ats = buildAtsResume(resumeText, found, resumeTerms);
    var suggestions = buildSuggestions(missing, job, ats.parsed, resumeTerms);
    return {
      title: job.title, score: score, found: found, missing: missing,
      totalWeight: total, gotWeight: got,
      atsText: ats.text, atsBlocks: ats.blocks, changes: ats.changes, suggestions: suggestions
    };
  }

  /* ---------- Currículo: leitura por seções ---------- */
  var SECTIONS = [
    { key: 'resumo', title: 'RESUMO PROFISSIONAL', re: /^(resumo( profissional)?|perfil( profissional)?|objetivo( profissional)?|sobre( mim)?|apresentacao|summary|professional summary|profile|about( me)?)$/ },
    { key: 'habilidades', title: 'HABILIDADES', re: /^(habilidades( tecnicas| e competencias)?|competencias( tecnicas)?|conhecimentos( tecnicos)?|skills|technical skills|hard skills|soft skills|tecnologias|ferramentas|stack)$/ },
    { key: 'experiencia', title: 'EXPERIÊNCIA PROFISSIONAL', re: /^(experiencias?( profissionais?)?|historico profissional|trajetoria profissional|experience|work experience|professional experience)$/ },
    { key: 'formacao', title: 'FORMAÇÃO ACADÊMICA', re: /^(formacao( academica)?|educacao|escolaridade|education|academic background)$/ },
    { key: 'certificacoes', title: 'CERTIFICAÇÕES E CURSOS', re: /^(certificac(oes|ao)|certificados?|cursos( e certificac(oes|ao))?|cursos complementares|formacao complementar|certifications|courses)$/ },
    { key: 'idiomas', title: 'IDIOMAS', re: /^(idiomas?|linguas|languages)$/ },
    { key: 'projetos', title: 'PROJETOS', re: /^(projetos( pessoais)?|portfolio|projects)$/ }
  ];
  var ORDER = ['resumo', 'habilidades', 'experiencia', 'projetos', 'formacao', 'certificacoes', 'idiomas'];

  var DECOR_RE = /[☀-➿⬀-⯿\u{1F000}-\u{1FAFF}️‍]/gu;
  var DECOR_TEST = new RegExp(DECOR_RE.source, 'u');
  var BULLET_RE = /^\s*(?:[-•*·▪●◦○■□➤►▶→>–—✓✔]|\d{1,2}[.)])\s*/;
  var CONTACT_RE = /(@|https?:\/\/|www\.|linkedin|github\.com|\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}|\+\d{2})/i;
  var DATE_RE = /((19|20)\d{2}|\batual\b|\bpresente\b|o momento|\bpresent\b|\bcurrent\b|\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*\/?\s*\d{2,4})/i;

  function matchSection(raw) {
    var t = norm(raw).replace(DECOR_RE, '').replace(/^[#\s*_=-]+|[\s:*_=-]+$/g, '').trim();
    if (!t || t.length > 45) return null;
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].re.test(t)) return SECTIONS[i];
    return null;
  }

  function cleanLine(raw, changes) {
    var line = raw;
    if (DECOR_TEST.test(line)) { changes.emoji++; line = line.replace(DECOR_RE, ''); }
    if (/\|/.test(line)) {
      if (/^\s*\|/.test(line) || line.split('|').length > 3) changes.table++;
      var cells = line.split('|').map(function (c) { return c.trim(); }).filter(Boolean);
      line = cells.join(' - ');
    }
    if (/\t/.test(line) || /\S {3,}\S/.test(line)) {
      changes.columns++;
      line = line.split(/\t+| {3,}/).map(function (c) { return c.trim(); }).filter(Boolean).join(' - ');
    }
    return line.replace(/\s{2,}/g, ' ').trim();
  }

  function parseResume(text) {
    var changes = { table: 0, columns: 0, emoji: 0, bullets: 0, headers: 0, spelling: [] };
    var lines = String(text || '').split(/\r?\n/);
    var header = [];
    var sections = {}; // key -> {title, lines[]}
    var extra = [];    // seções desconhecidas preservadas
    var current = null;

    lines.forEach(function (raw) {
      if (/^\s*[|:\-\s]+\s*$/.test(raw) && /-{3,}/.test(raw)) { changes.table++; return; } // linha separadora de tabela
      var sec = matchSection(raw);
      if (sec) {
        changes.headers++;
        current = sections[sec.key] || (sections[sec.key] = { title: sec.title, lines: [] });
        return;
      }
      // "Habilidades: Python, SQL" na mesma linha, em qualquer ponto do texto
      var m = raw.match(/^\s*([^:]{3,40}):\s*(.+)$/);
      var s2 = m && matchSection(m[1]);
      if (s2) {
        changes.headers++;
        current = sections[s2.key] || (sections[s2.key] = { title: s2.title, lines: [] });
        current.lines.push(m[2]);
        return;
      }
      if (!current) {
        if (raw.trim()) header.push(raw);
        return;
      }
      // título que não reconhecemos (curto, em CAIXA ALTA): vira seção extra
      var t = raw.trim();
      if (t && t.length <= 40 && t === t.toUpperCase() && /[A-ZÀ-Ú]{3,}/.test(t) && !BULLET_RE.test(t) && !/\d/.test(t)) {
        current = { title: cleanLine(t, changes).replace(/:$/, '').toUpperCase(), lines: [] };
        extra.push(current);
        return;
      }
      current.lines.push(raw);
    });
    return { header: header, sections: sections, extra: extra, changes: changes };
  }

  var TABLE_HEAD_RE = /^(ferramentas?|tecnologias?|habilidades?|competencias?|skills?|nivel|niveis|level|conhecimento|experiencia|tempo)$/;
  function splitSkills(lines, changes) {
    var items = [];
    lines.forEach(function (l) {
      // linha de tabela "| SQL | Avançado |" vira "SQL (Avançado)"
      if (/\|/.test(l)) {
        var cells = l.split('|').map(function (c) { return c.replace(DECOR_RE, '').trim(); }).filter(Boolean);
        if (cells.every(function (c) { return TABLE_HEAD_RE.test(norm(c)); })) { changes.table++; return; }
        if (cells.length === 2 && cells[1].length <= 20) { changes.table++; items.push(cells[0] + ' (' + cells[1] + ')'); return; }
      }
      var c = cleanLine(l, changes).replace(BULLET_RE, '');
      c.split(/\s*[,;•·|]\s*|\s+-\s+|\s*\/\s+/).forEach(function (s) {
        s = s.replace(/\.$/, '').trim();
        if (s && s.length <= 60) items.push(s);
      });
    });
    return items;
  }

  /* Padroniza a grafia de termos que JÁ estão no currículo para a grafia usada na vaga (ex.: "PowerBI" -> "Power BI"). */
  var CASE_FIX_CATS = ['lang', 'web', 'db', 'cloud', 'tool', 'data'];
  var NO_CASE_FIX = ['Front-end', 'Back-end', 'Full stack', 'Microsserviços', 'APIs REST', 'Excel', 'Estatística', 'Machine Learning',
    'Deep Learning', 'Big Data', 'Modelagem de dados', 'Inteligência Artificial', 'Business Intelligence', 'Análise de dados',
    'Dashboards', 'Data Storytelling', 'Testes automatizados', 'Testes unitários', 'Cloud', 'Data Warehouse', 'Data Lake'];
  function standardizeSpelling(text, found, changes) {
    var out = text;
    found.forEach(function (k) {
      if (!k.alias || k.cat === 'outro') return;
      var term = TERM_BY_NAME[k.name];
      if (!term) return;
      var caseFix = CASE_FIX_CATS.indexOf(term.cat) > -1 && NO_CASE_FIX.indexOf(term.name) === -1;
      term.aliases.forEach(function (a) {
        if (/[^a-z0-9 .+#-]/.test(a)) return;
        if (a === norm(k.name) && !caseFix) return;
        // só troca apelidos de grafia (sem espaço extra de sentido), nunca palavras comuns
        if (a.length < 3 || ['node', 'vue', 'react', 'spring', 'express', 'shell', 'copy', 'inbound', 'growth', 'cloud', 'nuvem', 'indicadores', 'planilhas', 'macros', 'agil', 'ageis', 'agile', 'sales', 'vendas'].indexOf(a) > -1) return;
        var re = new RegExp('(?<![A-Za-zÀ-ÿ0-9])' + escapeRe(a) + '(?![A-Za-zÀ-ÿ0-9#+])', 'gi');
        out = out.replace(re, function (m, offset, whole) {
          if (m === k.name) return m;
          // já faz parte da grafia certa ("REST" dentro de "APIs REST"): não mexe
          var lo = whole.toLowerCase(), nm = k.name.toLowerCase(), p = lo.indexOf(nm);
          while (p > -1 && nm.length > m.length) {
            if (p <= offset && offset + m.length <= p + nm.length) return m;
            p = lo.indexOf(nm, p + 1);
          }
          if (norm(m) === norm(k.name) && !caseFix) return m;
          var label = m + ' → ' + k.name;
          if (m.toLowerCase() === k.name.toLowerCase()) label = '"' + m + '" → "' + k.name + '"';
          if (changes.spelling.indexOf(label) === -1) changes.spelling.push(label);
          return k.name;
        });
      });
    });
    return out;
  }

  function buildAtsResume(resumeText, found, resumeTerms) {
    var parsed = parseResume(resumeText);
    var ch = parsed.changes;
    var blocks = []; // {type:'name'|'contact'|'headline'|'h'|'p'|'li'|'role', text}

    // Cabeçalho: nome, título e contatos em uma linha
    var contacts = [], headLines = [];
    parsed.header.forEach(function (l) {
      var c = cleanLine(l, ch).replace(BULLET_RE, '');
      if (!c) return;
      if (CONTACT_RE.test(c)) c.split(/\s+-\s+|\s*[|•·]\s*/).forEach(function (p) { if (p.trim()) contacts.push(p.trim()); });
      else headLines.push(c);
    });
    if (headLines[0]) blocks.push({ type: 'name', text: headLines[0] });
    headLines.slice(1).forEach(function (h) { blocks.push({ type: 'headline', text: h }); });
    if (contacts.length) blocks.push({ type: 'contact', text: contacts.join(' | ') });

    // Habilidades: as do currículo + termos do dicionário comprovados no texto, vaga primeiro
    var matchedNames = new Set(found.map(function (f) { return f.name; }));
    var skillItems = parsed.sections.habilidades ? splitSkills(parsed.sections.habilidades.lines, ch) : [];
    var seen = new Set(), skills = [];
    function pushSkill(s) { var k = norm(s); if (!seen.has(k)) { seen.add(k); skills.push(s); } }
    var usedItems = new Set();
    // 1) termos da vaga comprovados no currículo, primeiro (usando o item da pessoa quando ela já o listou)
    found.forEach(function (f) {
      if (['soft', 'idioma', 'outro', 'biz'].indexOf(f.cat) > -1 || f.via) return;
      var idx = -1;
      skillItems.some(function (s, i) { if (!usedItems.has(i) && findTerms(norm(s)).has(f.name)) { idx = i; return true; } return false; });
      if (idx > -1) { usedItems.add(idx); pushSkill(skillItems[idx]); } else pushSkill(f.name);
    });
    // 2) demais itens listados pela pessoa
    skillItems.forEach(function (s, i) { if (!usedItems.has(i)) pushSkill(s); });
    // 3) outras ferramentas citadas no corpo do currículo (não no cabeçalho: "github.com/..." não é habilidade)
    var bodyText = Object.keys(parsed.sections).map(function (k) { return parsed.sections[k].lines.join('\n'); })
      .concat(parsed.extra.map(function (s) { return s.lines.join('\n'); })).join('\n');
    findTerms(norm(bodyText)).forEach(function (v) {
      if (['soft', 'idioma', 'biz'].indexOf(v.term.cat) === -1 && !matchedNames.has(v.term.name)) {
        var already = skills.some(function (s) { return findTerms(norm(s)).has(v.term.name); });
        if (!already) pushSkill(v.term.name);
      }
    });

    function sectionBlocks(key, title, lines) {
      var out = [{ type: 'h', text: title }];
      if (key === 'habilidades') {
        if (skills.length) out.push({ type: 'p', text: skills.join(', ') });
        return out;
      }
      lines.forEach(function (raw) {
        if (!raw.trim()) return;
        var isBullet = BULLET_RE.test(raw);
        var c = cleanLine(raw, ch);
        if (isBullet) { c = c.replace(BULLET_RE, ''); ch.bullets++; }
        if (!c) return;
        if (key === 'experiencia' || key === 'projetos') {
          if (!isBullet && DATE_RE.test(c) && c.length < 120) out.push({ type: 'role', text: c });
          else out.push({ type: 'li', text: c.charAt(0).toUpperCase() + c.slice(1) });
        } else if (key === 'formacao' && !isBullet && DATE_RE.test(c) && c.length < 140) {
          out.push({ type: 'role', text: c });
        } else if (key === 'resumo') {
          out.push({ type: 'p', text: c });
        } else {
          out.push({ type: isBullet || c.length < 140 ? 'li' : 'p', text: c });
        }
      });
      return out;
    }

    ORDER.forEach(function (key) {
      var sec = parsed.sections[key];
      if (key === 'habilidades') {
        if (sec || skills.length) blocks.push.apply(blocks, sectionBlocks(key, 'HABILIDADES', []));
        return;
      }
      if (sec && sec.lines.some(function (l) { return l.trim(); })) {
        blocks.push.apply(blocks, sectionBlocks(key, sec.title, sec.lines));
      }
    });
    parsed.extra.forEach(function (sec) {
      if (sec.lines.some(function (l) { return l.trim(); })) blocks.push.apply(blocks, sectionBlocks('extra', sec.title, sec.lines));
    });

    // grafia padronizada pela vaga (apenas onde o termo já existe)
    blocks.forEach(function (b) { b.text = standardizeSpelling(b.text, found, ch); });

    var text = blocksToText(blocks);
    var changes = [];
    if (ch.headers) changes.push('Seções reorganizadas na ordem padrão de ATS (' + ch.headers + ' títulos reconhecidos).');
    if (ch.table) changes.push('Tabela convertida em texto corrido (' + ch.table + ' linha(s)).');
    if (ch.columns) changes.push('Colunas/tabulações transformadas em uma linha só (' + ch.columns + ' ocorrência(s)).');
    if (ch.emoji) changes.push('Ícones e emojis removidos (' + ch.emoji + ' linha(s)) — ATS costumam ler esses símbolos como lixo.');
    if (ch.bullets) changes.push('Marcadores variados padronizados como "-" (' + ch.bullets + ' bullet(s)).');
    if (ch.spelling.length) changes.push('Grafia alinhada à da vaga, só onde o termo já existia: ' + ch.spelling.join('; ') + '.');
    if (!parsed.sections.resumo) changes.push('Seu currículo não tem resumo profissional. Não criamos um por você; veja a sugestão abaixo.');
    return { text: text, blocks: blocks, changes: changes, parsed: parsed };
  }

  function blocksToText(blocks) {
    var out = [];
    blocks.forEach(function (b, i) {
      if (b.type === 'h') { if (out.length) out.push(''); out.push(b.text); }
      else if (b.type === 'li') out.push('- ' + b.text);
      else if (b.type === 'role') { if (i > 0 && blocks[i - 1].type === 'li') out.push(''); out.push(b.text); }
      else out.push(b.text);
    });
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /* ---------- Sugestões para o que falta (sem inventar) ---------- */
  var WHERE = {
    lang: 'Habilidades + um bullet de Experiência ou Projetos dizendo onde você usou',
    web: 'Habilidades + um bullet de Experiência ou Projetos dizendo onde você usou',
    data: 'Habilidades + um bullet de Experiência com o resultado que você entregou',
    db: 'Habilidades + o bullet de Experiência em que você consultou/modelou os dados',
    cloud: 'Habilidades + um bullet de Experiência ou Projetos com o serviço que você usou',
    tool: 'Habilidades (ferramentas) ou no bullet da atividade em que você a usou',
    method: 'Bullet de Experiência que descreve como o time trabalhava',
    design: 'Habilidades + um bullet de Experiência ou Projetos com o que você entregou',
    mkt: 'Habilidades + um bullet de Experiência com o resultado da campanha',
    biz: 'Bullet de Experiência com um exemplo concreto',
    soft: 'Resumo profissional ou um bullet de Experiência com um exemplo concreto (não basta listar)',
    idioma: 'Seção Idiomas, com o seu nível real (básico, intermediário, avançado, fluente)',
    outro: 'Onde fizer sentido: Habilidades, Experiência ou Certificações'
  };

  function tokens(n) {
    return (n.match(/[a-z0-9+#.]{3,}/g) || []).filter(function (t) { return !STOPWORDS.has(t); });
  }

  function buildSuggestions(missing, job, parsed, resumeTerms) {
    var bullets = [];
    ['experiencia', 'projetos'].forEach(function (k) {
      if (parsed.sections[k]) parsed.sections[k].lines.forEach(function (l) {
        var c = l.replace(BULLET_RE, '').replace(DECOR_RE, '').trim();
        if (c.length > 25) bullets.push({ text: c, toks: new Set(tokens(norm(c))) });
      });
    });

    var out = missing.map(function (k) {
      var s = { name: k.name, weight: k.weight, weightLabel: WEIGHT_LABEL[k.weight], where: WHERE[k.cat] || WHERE.outro, related: [], bullet: null };
      // termos da mesma categoria que você já tem
      resumeTerms.forEach(function (v) { if (v.term.cat === k.cat && k.cat !== 'outro' && k.cat !== 'soft') s.related.push(v.term.name); });
      s.related = s.related.slice(0, 4);
      // bullet do currículo com mais palavras em comum com a linha da vaga que cita o termo
      var kn = norm(k.name);
      var jobLine = job.lines.find(function (l) {
        if (k.cat === 'outro') return l.norm.indexOf(kn) > -1;
        return findTerms(l.norm).has(k.name);
      });
      if (jobLine && bullets.length) {
        var jt = new Set(tokens(jobLine.norm));
        var best = null, bestScore = 0;
        bullets.forEach(function (b) {
          var sc = 0; b.toks.forEach(function (t) { if (jt.has(t)) sc++; });
          if (sc > bestScore) { bestScore = sc; best = b; }
        });
        if (best && bestScore >= 1) s.bullet = best.text.length > 140 ? best.text.slice(0, 137) + '…' : best.text;
      }
      return s;
    });
    if (!parsed.sections.resumo) {
      out.unshift({ name: 'Resumo profissional', weight: 0, weightLabel: 'Estrutura', where: 'Topo do currículo, logo abaixo do contato: 3 a 4 linhas com cargo, anos de experiência e as principais ferramentas que você realmente usa', related: [], bullet: null });
    }
    return out;
  }

  window.JobMatch = {
    norm: norm, findTerms: findTerms, parseJob: parseJob, analyze: analyze,
    blocksToText: blocksToText, CATEGORY_LABEL: CATEGORY_LABEL, WEIGHT_LABEL: WEIGHT_LABEL,
    STOPWORDS: STOPWORDS, TERMS: TERMS
  };
})();
