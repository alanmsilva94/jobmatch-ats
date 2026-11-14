/* JobMatch ATS — interface: formulário, renderização, tema, histórico e exportações. */
(function () {
  'use strict';
  var JM = window.JobMatch, EX = window.JobMatchExport;
  var $ = function (id) { return document.getElementById(id); };

  var EXAMPLE_JOB = [
    'Analista de Dados Pleno — Varejo Online',
    '',
    'Sobre a vaga',
    'Buscamos uma pessoa analista de dados para apoiar as áreas de vendas e marketing com indicadores e dashboards.',
    '',
    'Responsabilidades',
    '- Construir e manter dashboards no Power BI para as áreas de negócio',
    '- Escrever consultas SQL e modelar dados para relatórios gerenciais',
    '- Automatizar rotinas de dados com Python',
    '- Apresentar resultados com data storytelling para gestores',
    '',
    'Requisitos obrigatórios',
    '- SQL avançado',
    '- Power BI (DAX e Power Query)',
    '- Python com Pandas',
    '- Experiência com processos de ETL',
    '- Inglês intermediário para leitura técnica',
    '',
    'Diferenciais',
    '- Airflow ou dbt',
    '- Experiência com Azure ou outra cloud',
    '- Metodologias ágeis (Scrum)',
    '- Conhecimento de LGPD',
    '',
    'Benefícios',
    '- Vale-refeição, plano de saúde e auxílio home office'
  ].join('\n');

  var EXAMPLE_RESUME = [
    'Mariana Costa',
    'Analista de Dados Júnior',
    'mariana.costa@email.com | (11) 91234-5678 | linkedin.com/in/mariana-costa-exemplo',
    '',
    '★ Resumo',
    'Analista de dados com 2 anos de experiência em varejo, transformando dados de vendas em relatórios e painéis para tomada de decisão.',
    '',
    'Experiência',
    'Analista de Dados Júnior — Loja Exemplo S.A. | mar/2023 – atual',
    '• Criei dashboards no PowerBI com DAX para acompanhar as vendas diárias de 40 lojas',
    '• Escrevi consultas em SQL Server para consolidar dados de estoque e vendas',
    '• Automatizei relatórios semanais com python e pandas, reduzindo 6 horas de trabalho manual por semana',
    '• Participei das cerimônias de Scrum do time de BI',
    '',
    'Estagiária de Inteligência de Mercado — Empresa Modelo Ltda. | jan/2022 – fev/2023',
    '• Atualizava planilhas de Excel com indicadores comerciais',
    '• Apresentava os resultados mensais para a gerência',
    '',
    'Formação',
    'Bacharelado em Estatística — Universidade Exemplo | 2018 – 2022',
    '',
    'Habilidades',
    '| Ferramenta | Nível |',
    '|---|---|',
    '| SQL | Avançado |',
    '| PowerBI | Avançado |',
    '| Python | Intermediário |',
    '| Excel | Avançado |',
    '',
    'Idiomas',
    'Inglês intermediário 📘',
    'Espanhol básico'
  ].join('\n');

  var HISTORY_KEY = 'jobmatch:historico';
  var THEME_KEY = 'jobmatch:tema';
  var current = null;

  /* ---------- utilidades ---------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function words(s) { var m = s.trim().match(/\S+/g); return m ? m.length : 0; }
  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function level(score) { return score >= 75 ? 'high' : score >= 50 ? 'mid' : 'low'; }
  function weightBadge(w) {
    var cls = w === 3 ? 'badge-req' : w === 1 ? 'badge-des' : 'badge-neutral';
    var label = w === 3 ? 'Obrigatório' : w === 1 ? 'Desejável' : 'Citado';
    return '<span class="badge badge-sm ' + cls + '">' + label + '</span>';
  }

  /* ---------- tema ---------- */
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* modo privado */ }
    $('themeToggle').setAttribute('aria-pressed', String(t === 'dark'));
  }
  $('themeToggle').addEventListener('click', function () {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  $('themeToggle').setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));

  /* ---------- contadores ---------- */
  ['job', 'resume'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      $(id + 'Count').textContent = words(this.value) + ' palavras';
      this.removeAttribute('aria-invalid');
      $('formError').hidden = true;
    });
  });
  function refreshCounters() { ['job', 'resume'].forEach(function (id) { $(id + 'Count').textContent = words($(id).value) + ' palavras'; }); }

  /* ---------- renderização ---------- */
  function render(r) {
    current = r;
    $('results').hidden = false;
    $('scoreJob').textContent = r.title;
    $('scoreValue').textContent = r.score + '%';
    var ring = $('scoreRing');
    ring.style.setProperty('--value', r.score);
    ring.className = 'score-ring ' + level(r.score);
    $('scoreBar').setAttribute('aria-valuenow', r.score);
    $('scoreBar').setAttribute('aria-valuetext', r.score + '% de match');
    $('scoreBar').firstElementChild.style.width = r.score + '%';
    var reqTotal = r.found.concat(r.missing).filter(function (k) { return k.weight === 3; }).length;
    var reqOk = r.found.filter(function (k) { return k.weight === 3; }).length;
    $('statFound').textContent = r.found.length;
    $('statMissing').textContent = r.missing.length;
    $('statReq').textContent = reqOk + '/' + reqTotal;
    var verdict = r.score >= 75 ? 'Ótimo alinhamento com a vaga.'
      : r.score >= 50 ? 'Bom ponto de partida: ajuste o que for verdade.'
      : 'Baixo alinhamento: revise se a vaga combina com você.';
    $('scoreVerdict').textContent = verdict;

    $('foundList').innerHTML = r.found.length ? r.found.map(function (k) {
      var via = k.via ? ' <span class="via">(via ' + esc(k.via) + ')</span>' : '';
      return '<li class="kw-ok" title="' + esc(JM.CATEGORY_LABEL[k.cat] || '') + '">' + esc(k.name) + via + weightBadge(k.weight) + '</li>';
    }).join('') : '<li class="empty-badge">Nenhuma palavra-chave da vaga apareceu no currículo.</li>';
    $('missingList').innerHTML = r.missing.length ? r.missing.map(function (k) {
      return '<li class="kw-miss" title="' + esc(JM.CATEGORY_LABEL[k.cat] || '') + '">' + esc(k.name) + weightBadge(k.weight) + '</li>';
    }).join('') : '<li class="empty-badge">Nada faltando. 🎉</li>';

    var html = blocksToHtml(r.atsBlocks);
    $('atsPreview').innerHTML = html;
    $('printArea').innerHTML = html;
    $('changesList').innerHTML = (r.changes.length ? r.changes : ['O currículo já estava em formato simples; só reorganizamos as seções.'])
      .map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('');

    $('suggestionsList').innerHTML = r.suggestions.length ? r.suggestions.map(function (s) {
      var parts = '<div class="sug-top"><strong>' + esc(s.name) + '</strong>' +
        (s.weight ? weightBadge(s.weight) : '<span class="badge badge-sm badge-neutral">' + esc(s.weightLabel) + '</span>') + '</div>' +
        '<p><b>Onde:</b> ' + esc(s.where) + '.</p>';
      if (s.bullet) parts += '<p><b>Bullet candidato:</b> <q>' + esc(s.bullet) + '</q> — se ' + esc(s.name) + ' fez parte desse trabalho, cite ali.</p>';
      if (s.related.length) parts += '<p><b>Você já cita:</b> ' + esc(s.related.join(', ')) + '. Se usou ' + esc(s.name) + ' junto, deixe isso explícito.</p>';
      if (s.weight) parts += '<p>Não tem essa experiência? Deixe de fora.</p>';
      return '<li>' + parts + '</li>';
    }).join('') : '<li><p class="sug-ok">Todas as palavras-chave da vaga já aparecem no seu currículo.</p></li>';
  }

  function blocksToHtml(blocks) {
    var out = '', inList = false;
    blocks.forEach(function (b) {
      if (b.type === 'li') { if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + esc(b.text) + '</li>'; return; }
      if (inList) { out += '</ul>'; inList = false; }
      var tag = { name: 'h1', h: 'h2' }[b.type] || 'p';
      out += '<' + tag + ' class="r-' + b.type + '">' + esc(b.text) + '</' + tag + '>';
    });
    if (inList) out += '</ul>';
    return out;
  }

  /* ---------- análise ---------- */
  function runAnalysis(opts) {
    opts = opts || {};
    var job = $('job').value, resume = $('resume').value;
    var err = [];
    if (words(job) < 15) { err.push('cole uma descrição de vaga mais completa (mín. 15 palavras)'); $('job').setAttribute('aria-invalid', 'true'); }
    if (words(resume) < 30) { err.push('cole o seu currículo completo (mín. 30 palavras)'); $('resume').setAttribute('aria-invalid', 'true'); }
    if (err.length) {
      $('formError').textContent = 'Quase lá: ' + err.join(' e ') + '.';
      $('formError').hidden = false;
      (words(job) < 15 ? $('job') : $('resume')).focus();
      return;
    }
    var r = JM.analyze(job, resume);
    if (!r.found.length && !r.missing.length) {
      $('formError').textContent = 'Não encontramos palavras-chave nessa vaga. Confira se colou o texto certo (requisitos, ferramentas, responsabilidades).';
      $('formError').hidden = false;
      return;
    }
    render(r);
    if (opts.save !== false) saveHistory(r, job, resume);
    if (opts.scroll !== false) {
      $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('results').focus({ preventScroll: true });
    }
  }

  $('form').addEventListener('submit', function (e) { e.preventDefault(); runAnalysis(); });

  function loadExample() {
    $('job').value = EXAMPLE_JOB;
    $('resume').value = EXAMPLE_RESUME;
    refreshCounters();
    $('formError').hidden = true;
    runAnalysis();
    toast('Exemplo carregado e analisado.');
  }
  $('exampleBtn').addEventListener('click', loadExample);
  $('exampleLink').addEventListener('click', loadExample);
  $('clearBtn').addEventListener('click', function () {
    $('job').value = ''; $('resume').value = '';
    refreshCounters();
    $('results').hidden = true; current = null;
    $('formError').hidden = true;
    $('job').focus();
  });

  /* ---------- exportações ---------- */
  function need() { if (!current) { toast('Faça uma análise primeiro.'); return false; } return true; }
  function fileName() {
    var first = current.atsBlocks.find(function (b) { return b.type === 'name'; });
    return first ? first.text : 'curriculo';
  }
  $('pdfBtn').addEventListener('click', function () { if (need()) EX.exportPdf(fileName()); });
  $('docxBtn').addEventListener('click', function () { if (need()) { EX.exportDocx(current.atsBlocks, fileName()); toast('Arquivo .docx gerado.'); } });
  $('txtBtn').addEventListener('click', function () { if (need()) { EX.exportTxt(current.atsText, fileName()); toast('Arquivo .txt gerado.'); } });
  $('copyBtn').addEventListener('click', function () {
    if (!need()) return;
    EX.copyText(current.atsText).then(function () { toast('Currículo copiado para a área de transferência.'); },
      function () { toast('Não foi possível copiar. Selecione o texto da prévia manualmente.'); });
  });

  /* ---------- histórico (localStorage) ---------- */
  function readHistory() {
    try { var v = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function writeHistory(list) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }
  function saveHistory(r, job, resume) {
    var list = readHistory().filter(function (h) { return !(h.job === job && h.resume === resume); });
    list.unshift({ id: Date.now(), date: new Date().toISOString(), title: r.title, score: r.score, found: r.found.length, missing: r.missing.length, job: job, resume: resume });
    list = list.slice(0, 10);
    while (!writeHistory(list) && list.length > 1) list.pop(); // cota cheia: descarta as mais antigas
    renderHistory();
  }
  function renderHistory() {
    var list = readHistory();
    $('historyEmpty').hidden = list.length > 0;
    $('clearHistoryBtn').hidden = list.length === 0;
    var fmt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    $('historyList').innerHTML = list.map(function (h) {
      return '<li><span class="h-score ' + level(h.score) + '" aria-label="' + h.score + '% de match">' + h.score + '%</span>' +
        '<div class="h-info"><div class="h-title">' + esc(h.title) + '</div>' +
        '<div class="h-date">' + fmt.format(new Date(h.date)) + ' · ' + h.found + ' encontradas, ' + h.missing + ' faltando</div></div>' +
        '<div class="h-actions"><button class="btn btn-outline btn-sm" type="button" data-open="' + h.id + '">Abrir</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-del="' + h.id + '" aria-label="Excluir análise ' + esc(h.title) + '">Excluir</button></div></li>';
    }).join('');
  }
  $('historyList').addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    var list = readHistory();
    if (btn.dataset.open) {
      var h = list.find(function (x) { return String(x.id) === btn.dataset.open; });
      if (!h) return;
      $('job').value = h.job; $('resume').value = h.resume;
      refreshCounters();
      runAnalysis({ save: false });
    } else if (btn.dataset.del) {
      writeHistory(list.filter(function (x) { return String(x.id) !== btn.dataset.del; }));
      renderHistory();
      toast('Análise removida do histórico.');
    }
  });
  $('clearHistoryBtn').addEventListener('click', function () {
    if (!confirm('Apagar todas as análises salvas neste navegador?')) return;
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* ignore */ }
    renderHistory();
    toast('Histórico apagado.');
  });

  renderHistory();

  /* ?exemplo=1 carrega e analisa o exemplo (usado nos prints do README) */
  if (new URLSearchParams(location.search).has('exemplo')) {
    $('job').value = EXAMPLE_JOB; $('resume').value = EXAMPLE_RESUME;
    refreshCounters();
    runAnalysis({ save: false, scroll: false });
  }
})();
