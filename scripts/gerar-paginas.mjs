// Gera, depois do `vite build`, uma página HTML estática por código de falha
// (dist/p0171/index.html ...), o índice (dist/codigos/index.html), o sitemap e o robots.
// O conteúdo vem de src/data/codigos.json. Sem dependências além do Node 18+.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
// Pasta de saída do vite build: argumento (node scripts/gerar-paginas.mjs docs), senão "docs" ou "dist", o que tiver index.html.
const nomeSaida = process.argv[2] ?? ["docs", "dist"].find((n) => existsSync(join(raiz, n, "index.html"))) ?? "dist";
const dist = join(raiz, nomeSaida);
const SITE = "https://obd2.com.br";
const NOME = "AleMarco OBD2";
const PLAY = "https://play.google.com/store/apps/details?id=com.alemarco.obd2";
const hoje = new Date().toISOString().slice(0, 10);

function falhar(msg) {
  console.error(`gerar-paginas: ${msg}`);
  process.exit(1);
}

// ---------- entrada ----------
const arquivoBase = join(dist, "index.html");
if (!existsSync(arquivoBase)) falhar(`${nomeSaida}/index.html não existe. Rode o vite build antes.`);
const base = readFileSync(arquivoBase, "utf8");
const estilos = base.match(/<link rel="stylesheet"[^>]*>/g) ?? [];
if (estilos.length === 0) falhar(`nenhuma folha de estilo encontrada em ${nomeSaida}/index.html.`);
const icone = base.match(/<link rel="icon"[^>]*>/)?.[0] ?? '<link rel="icon" type="image/png" href="/favicon.png" />';

const codigos = JSON.parse(readFileSync(join(raiz, "src", "data", "codigos.json"), "utf8"));
const obrigatorios = ["code", "slug", "name", "seoTitle", "seoDescription", "meaning", "meaningNote", "symptoms", "causes", "checks", "related"];
const slugs = new Set();
for (const c of codigos) {
  for (const k of obrigatorios) if (c[k] === undefined || c[k] === "" || (Array.isArray(c[k]) && c[k].length === 0 && k !== "related")) falhar(`${c.code ?? "?"}: campo "${k}" vazio.`);
  if (!/^p\d{4}$/.test(c.slug) || c.slug !== c.code.toLowerCase()) falhar(`${c.code}: slug deve ser o código em minúsculas.`);
  if (slugs.has(c.slug)) falhar(`${c.code}: slug repetido.`);
  slugs.add(c.slug);
}
const porCodigo = new Map(codigos.map((c) => [c.code.toUpperCase(), c]));

// ---------- utilidades ----------
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const url = (caminho) => `${SITE}${caminho}`;

const CSS = `
.code-page .breadcrumb{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 26px;padding:0;list-style:none;color:var(--muted-2);font-size:12px}
.code-page .breadcrumb li+li::before{content:"/";margin-right:8px;color:var(--yellow)}
.code-page .breadcrumb a{color:var(--muted)}
.code-page .breadcrumb a:hover{color:var(--yellow)}
.code-page .page-h1{margin:17px 0 0;font-family:'Manrope',sans-serif;font-size:clamp(32px,4.4vw,52px);font-weight:700;letter-spacing:-.05em;line-height:1.1}
.code-page .page-h1 em{color:var(--yellow);font-style:normal}
.code-page .section-heading{margin-bottom:30px}
.code-page .analysis-panel{padding:10px 30px 24px}
.code-page .info-block{padding:22px 0;border-top:1px solid var(--line)}
.code-page .info-block:first-child{border-top:0}
.code-page .info-block h2{margin:10px 0 12px;font-family:'Manrope',sans-serif;font-size:21px;letter-spacing:-.03em}
.code-page .meaning-text{margin:0 0 16px;color:#e7ebef;font-family:'Manrope',sans-serif;font-size:clamp(18px,2vw,23px);font-weight:600;letter-spacing:-.02em;line-height:1.55}
.code-page .meaning-note{font-size:13px}
.code-page .diagnostic-list{grid-template-columns:1fr;gap:12px}
.code-page .diagnostic-list li{font-size:14px;line-height:1.6}
.code-page .related-code{font-size:13px;padding:8px 12px}
.code-page a.related-code:hover{background:var(--yellow);color:#101319}
.code-page .related-block{padding-top:22px}
.code-page .related-block>p{font-size:12px}
.code-page .disclaimer p{font-size:13px}
.code-page .alert{margin:0 0 18px;border-color:rgba(255,212,0,.35);background:rgba(255,212,0,.07)}
.code-page .alert svg,.code-page .alert .ico{color:var(--yellow)}
.code-page .ico{flex:0 0 auto;font-weight:700}
.code-page .pager{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:18px}
.code-page .pager a{display:block;border:1px solid var(--line);border-radius:12px;padding:14px 16px;background:var(--surface)}
.code-page .pager a:hover{border-color:rgba(255,212,0,.5)}
.code-page .pager small{display:block;color:var(--muted-2);font-family:'DM Mono',monospace;font-size:10px;letter-spacing:.1em}
.code-page .pager strong{display:block;margin-top:6px;font-size:14px}
.code-page .pager .next{text-align:right;grid-column:2}
.code-page .code-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin:0;padding:0;list-style:none}
.code-page .code-card{display:block;height:100%;border:1px solid var(--line);border-radius:14px;padding:20px;background:var(--surface)}
.code-page .code-card:hover{border-color:rgba(255,212,0,.5)}
.code-page .code-card b{display:block;color:var(--red);font-family:'DM Mono',monospace;font-size:30px;font-weight:500;letter-spacing:-.05em}
.code-page .code-card strong{display:block;margin-top:6px;font-size:15px}
.code-page .code-card span{display:block;margin-top:8px;color:var(--muted);font-size:13px;line-height:1.6}
.code-page .toggle-ico{display:block}
.code-page .privacy-link{color:#8994a2;font-size:11px}
.code-page .privacy-link:hover{color:var(--yellow)}
@media(max-width:740px){.code-page .pager{grid-template-columns:1fr}.code-page .pager .next{grid-column:1}.code-page .analysis-panel{padding:6px 16px 18px}.code-page .page-h1{font-size:clamp(30px,9vw,44px)}}
`;

// ---------- peças ----------
const cabecalho = `
<header class="site-header">
  <div class="page-shell header-inner">
    <a class="brand-lockup" href="/" aria-label="${NOME}, início">
      <span class="brand-mark"><img src="/icon.png" alt="" width="38" height="38" /></span>
      <span class="brand-name">AleMarco <b>OBD2</b></span>
    </a>
    <button class="mobile-menu-toggle" type="button" aria-label="Abrir menu" aria-expanded="false">
      <svg class="toggle-ico" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
    </button>
    <nav class="site-nav" aria-label="Navegação principal">
      <a href="/#como-funciona">Como funciona</a>
      <a href="/codigos/">Códigos de falha</a>
      <a class="nav-cta" href="/#download">Baixar Grátis</a>
    </nav>
  </div>
</header>`;

const baixar = `
<section class="download-section" id="download">
  <div class="page-shell download-panel">
    <div class="download-copy"><div class="eyebrow eyebrow--light">DISPONÍVEL NO GOOGLE PLAY</div><h2>Baixe o ${NOME} para Android.</h2><p>Leia códigos de falha via OBD2 e explore análises informativas.</p></div>
    <div class="download-actions">
      <a class="play-store-badge" href="${PLAY}" target="_blank" rel="noopener noreferrer" aria-label="Baixar ${NOME} no Google Play">
        <img src="/google-play-badge-pt-br.png" alt="Disponível no Google Play" width="646" height="250" />
      </a>
    </div>
  </div>
</section>`;

const rodape = `
<footer class="site-footer">
  <div class="page-shell footer-inner">
    <a class="brand-lockup brand-lockup--footer" href="/"><span class="brand-mark"><img src="/icon.png" alt="" width="31" height="31" /></span><span class="brand-name">AleMarco <b>OBD2</b></span></a>
    <p>Leitura OBD2 com análise e correlação de códigos.</p>
    <a class="privacy-link" href="/codigos/">Códigos de falha</a>
    <a class="privacy-link" href="/privacidade.html">Política de Privacidade</a>
    <span class="footer-note">Conteúdo informativo</span>
  </div>
</footer>`;

const aviso = `<div class="disclaimer"><span class="ico" aria-hidden="true">!</span><p><strong>Importante:</strong> esta análise é informativa e não representa um diagnóstico definitivo. A confirmação da causa exige avaliação do veículo.</p></div>`;

const scriptMenu = `<script>(function(){var b=document.querySelector('.mobile-menu-toggle'),n=document.querySelector('.site-nav');if(!b||!n)return;b.addEventListener('click',function(){var o=n.classList.toggle('site-nav--open');b.setAttribute('aria-expanded',String(o));b.setAttribute('aria-label',o?'Fechar menu':'Abrir menu')})})();</script>`;

function documento({ titulo, descricao, caminho, tipoOg = "article", jsonld, corpo }) {
  const u = url(caminho);
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
${icone}
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}" />
<meta name="robots" content="index, follow, max-image-preview:large" />
<link rel="canonical" href="${u}" />
<meta property="og:type" content="${tipoOg}" />
<meta property="og:locale" content="pt_BR" />
<meta property="og:site_name" content="${NOME}" />
<meta property="og:url" content="${u}" />
<meta property="og:title" content="${esc(titulo)}" />
<meta property="og:description" content="${esc(descricao)}" />
<meta property="og:image" content="${SITE}/icon.png" />
<meta name="twitter:card" content="summary" />
<meta name="twitter:title" content="${esc(titulo)}" />
<meta name="twitter:description" content="${esc(descricao)}" />
<meta name="twitter:image" content="${SITE}/icon.png" />
${estilos.join("\n")}
<link rel="stylesheet" href="/paginas-codigos.css" />
<script type="application/ld+json">${json(jsonld)}</script>
</head>
<body>
<main class="obd2-site code-page">${cabecalho}
${corpo}
${baixar}
${rodape}
</main>
${scriptMenu}
</body>
</html>
`;
}

// O Google corta títulos acima de ~60 caracteres: a marca só entra quando cabe.
const comMarca = (t) => (`${t} | ${NOME}`.length <= 65 ? `${t} | ${NOME}` : t);

const org = { "@type": "Organization", name: NOME, url: SITE, logo: { "@type": "ImageObject", url: `${SITE}/icon.png` } };
const migalhas = (itens) => ({
  "@type": "BreadcrumbList",
  itemListElement: itens.map(([nome, caminho], i) => ({ "@type": "ListItem", position: i + 1, name: nome, item: url(caminho) })),
});

function lista(itens) {
  return `<ul class="diagnostic-list">${itens.map((t) => `<li><span class="list-check" aria-hidden="true">✓</span><span>${esc(t)}</span></li>`).join("")}</ul>`;
}

function paginaCodigo(c, i) {
  const caminho = `/${c.slug}/`;
  const anterior = codigos[(i - 1 + codigos.length) % codigos.length];
  const proximo = codigos[(i + 1) % codigos.length];
  const relacionados = c.related
    .map((r) => {
      const alvo = porCodigo.get(r.toUpperCase());
      return alvo
        ? `<a class="related-code" href="/${alvo.slug}/">${esc(r)} ›</a>`
        : `<span class="related-code">${esc(r)}</span>`;
    })
    .join("");
  const corpo = `
<section class="preview-section section-space">
  <div class="page-shell">
    <nav aria-label="Você está em"><ol class="breadcrumb"><li><a href="/">Início</a></li><li><a href="/codigos/">Códigos de falha</a></li><li aria-current="page">${esc(c.code)}</li></ol></nav>
    <div class="section-heading preview-heading">
      <div>
        <div class="eyebrow"><span class="eyebrow-dot"></span> CÓDIGO DE FALHA</div>
        <h1 class="page-h1">${esc(c.code)}: <em>${esc(c.name)}</em></h1>
      </div>
      <p>${esc(c.seoDescription)}</p>
    </div>
    ${c.alert ? `<div class="disclaimer alert" role="note"><span class="ico" aria-hidden="true">!</span><p><strong>Atenção:</strong> ${esc(c.alert)}</p></div>` : ""}
    <div class="preview-layout">
      <aside class="code-summary" aria-label="Resumo do código ${esc(c.code)}">
        <div class="summary-topline"><span class="status-dot"></span> ANÁLISE DE CÓDIGO</div>
        <div class="code-label">CÓDIGO OBD2</div>
        <div class="code-number">${esc(c.code)}</div>
        <div class="code-name">${esc(c.name)}</div>
        <div class="summary-divider"></div>
        <div class="summary-meta"><span>PROTOCOLO</span><strong>OBD2</strong></div>
        <div class="summary-meta"><span>ANÁLISE</span><strong>Informativa</strong></div>
        <div class="summary-callout"><span>Leia o código junto dos sintomas e das verificações sugeridas.</span></div>
      </aside>
      <article class="analysis-panel">
        <section class="info-block" aria-labelledby="significado">
          <span class="content-eyebrow">LEITURA DO CÓDIGO</span>
          <h2 id="significado">O que significa o código ${esc(c.code)}</h2>
          <p class="meaning-text">${esc(c.meaning)}</p>
          <div class="meaning-note"><span>${esc(c.meaningNote)}</span></div>
        </section>
        <section class="info-block" aria-labelledby="sintomas">
          <span class="content-eyebrow">SINTOMAS</span>
          <h2 id="sintomas">Sintomas do ${esc(c.code)}</h2>
          <p class="list-intro">Sinais que podem aparecer junto com este código:</p>
          ${lista(c.symptoms)}
        </section>
        <section class="info-block" aria-labelledby="causas">
          <span class="content-eyebrow">CAUSAS POSSÍVEIS</span>
          <h2 id="causas">Causas possíveis do ${esc(c.code)}</h2>
          <p class="list-intro">Entre as possibilidades que a análise considera:</p>
          ${lista(c.causes)}
        </section>
        <section class="info-block" aria-labelledby="verificar">
          <span class="content-eyebrow">VERIFICAÇÕES</span>
          <h2 id="verificar">O que verificar primeiro</h2>
          <p class="list-intro">Algumas verificações iniciais sugeridas na análise:</p>
          ${lista(c.checks)}
        </section>
        <section class="info-block related-block" aria-labelledby="relacionados">
          <span class="content-eyebrow">CÓDIGOS RELACIONADOS</span>
          <h2 id="relacionados">Códigos relacionados ao ${esc(c.code)}</h2>
          <div class="related-code-list">${relacionados}</div>
          <p>Os códigos são apresentados como relacionados para ajudar a observar o conjunto. A interpretação depende da leitura do veículo.</p>
        </section>
      </article>
    </div>
    ${aviso}
    <nav class="pager" aria-label="Outros códigos">
      <a class="prev" href="/${anterior.slug}/" rel="prev"><small>CÓDIGO ANTERIOR</small><strong>${esc(anterior.code)}: ${esc(anterior.name)}</strong></a>
      <a class="next" href="/${proximo.slug}/" rel="next"><small>PRÓXIMO CÓDIGO</small><strong>${esc(proximo.code)}: ${esc(proximo.name)}</strong></a>
    </nav>
  </div>
</section>`;
  return documento({
    titulo: comMarca(c.seoTitle),
    descricao: c.seoDescription,
    caminho,
    jsonld: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          headline: `${c.code}: ${c.name}`,
          description: c.seoDescription,
          inLanguage: "pt-BR",
          dateModified: hoje,
          mainEntityOfPage: url(caminho),
          author: org,
          publisher: org,
        },
        migalhas([["Início", "/"], ["Códigos de falha", "/codigos/"], [c.code, caminho]]),
      ],
    },
    corpo,
  });
}

function paginaIndice() {
  const cartoes = codigos
    .map((c) => `<li><a class="code-card" href="/${c.slug}/"><b>${esc(c.code)}</b><strong>${esc(c.name)}</strong><span>${esc(c.meaning)}</span></a></li>`)
    .join("");
  const descricao = "Lista de códigos de falha OBD2 com significado, sintomas, causas possíveis e o que verificar em cada um.";
  const corpo = `
<section class="preview-section section-space">
  <div class="page-shell">
    <nav aria-label="Você está em"><ol class="breadcrumb"><li><a href="/">Início</a></li><li aria-current="page">Códigos de falha</li></ol></nav>
    <div class="section-heading preview-heading">
      <div>
        <div class="eyebrow"><span class="eyebrow-dot"></span> BIBLIOTECA</div>
        <h1 class="page-h1">Códigos de falha <em>OBD2</em></h1>
      </div>
      <p>${esc(descricao)}</p>
    </div>
    <ul class="code-cards">${cartoes}</ul>
    ${aviso}
  </div>
</section>`;
  return documento({
    titulo: comMarca("Códigos de falha OBD2: significado, causas e verificações"),
    descricao,
    caminho: "/codigos/",
    tipoOg: "website",
    jsonld: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          name: "Códigos de falha OBD2",
          description: descricao,
          inLanguage: "pt-BR",
          url: url("/codigos/"),
          mainEntity: { "@type": "ItemList", itemListElement: codigos.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: url(`/${c.slug}/`), name: `${c.code}: ${c.name}` })) },
        },
        migalhas([["Início", "/"], ["Códigos de falha", "/codigos/"]]),
      ],
    },
    corpo,
  });
}

// ---------- saída ----------
function gravar(rel, conteudo) {
  const destino = join(dist, rel);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, conteudo);
}

writeFileSync(join(dist, "paginas-codigos.css"), CSS.trim() + "\n");
codigos.forEach((c, i) => gravar(`${c.slug}/index.html`, paginaCodigo(c, i)));
gravar("codigos/index.html", paginaIndice());

const urls = ["/", "/codigos/", ...codigos.map((c) => `/${c.slug}/`)];
gravar(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${url(u)}</loc><lastmod>${hoje}</lastmod></url>`)
    .join("\n")}\n</urlset>\n`,
);

const linhaSitemap = `Sitemap: ${SITE}/sitemap.xml`;
const robotsAtual = join(dist, "robots.txt");
if (existsSync(robotsAtual)) {
  const txt = readFileSync(robotsAtual, "utf8");
  if (!txt.includes(linhaSitemap)) writeFileSync(robotsAtual, txt.replace(/\s*$/, "\n") + linhaSitemap + "\n");
} else {
  writeFileSync(robotsAtual, `User-agent: *\nAllow: /\n\n${linhaSitemap}\n`);
}

console.log(`gerar-paginas: ${codigos.length} códigos, índice, sitemap e robots gerados em ${nomeSaida}/.`);
