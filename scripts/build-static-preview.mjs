import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = path.resolve(projectRoot, 'preview-dist');
const allowedRoots = ['assets/', 'local-preview/'];
const sourcePages = {
  home: 'local-preview/hero-v2/index.html',
  soaps: 'local-preview/soaps/index.html',
  allProducts: 'local-preview/all-products/index.html',
  cart: 'local-preview/cart/index.html',
  tracking: 'local-preview/tracking/index.html',
  product: 'local-preview/product/index.html',
  about: 'local-preview/quem-somos/index.html'
};
const sharedHeaderPath = 'local-preview/shared/header.html';

const previousManifestPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '.manz-preview-manifest.json'
);
const sourceFiles = new Set();
const missingFiles = [];

function relativeFromUrl(baseFile, reference) {
  const trimmed = reference.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) return null;

  let url;
  try {
    const baseUrl = 'https://preview.invalid/' + baseFile.replaceAll(path.sep, '/');
    url = new URL(trimmed, baseUrl);
  } catch {
    return null;
  }

  if (url.origin !== 'https://preview.invalid') return null;
  let relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  if (relative.endsWith('/')) relative += 'index.html';
  return allowedRoots.some((root) => relative.startsWith(root)) ? relative : null;
}

function referencesIn(filePath, source) {
  const references = [];
  if (/\.html?$/i.test(filePath)) {
    for (const match of source.matchAll(/\b(?:href|src|poster)\s*=\s*(["'])(.*?)\1/gi)) {
      references.push(match[2]);
    }
    for (const match of source.matchAll(/\bsrcset\s*=\s*(["'])(.*?)\1/gi)) {
      // A single inline image has a comma inside its URL.
      if (/^data:\S+$/i.test(match[2].trim())) continue;
      for (const candidate of match[2].split(',')) {
        references.push(candidate.trim().split(/\s+/)[0]);
      }
    }
  } else if (/\.css$/i.test(filePath)) {
    for (const match of source.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)) {
      references.push(match[2]);
    }
    for (const match of source.matchAll(/@import\s+(?:url\()?['"]([^'"]+)['"]/gi)) {
      references.push(match[1]);
    }
  }
  return references;
}

const catalogSettings = JSON.parse(fs.readFileSync(path.join(projectRoot, 'local-preview/catalog/catalog-settings.json'), 'utf8'));
const queue = [...Object.values(sourcePages), sharedHeaderPath, 'assets/manz-liquid-glass-header.css', 'local-preview/catalog/catalog-data.json', 'local-preview/catalog/catalog-settings.json', 'local-preview/soaps/assets/manz-soap-photo-pink-clay-lavender.jpg', ...Object.values(catalogSettings.editorialImages).map(asset => 'assets/' + asset)];
while (queue.length) {
  const relative = queue.shift();
  if (sourceFiles.has(relative)) continue;
  sourceFiles.add(relative);

  const absolute = path.resolve(projectRoot, relative);
  if (!absolute.startsWith(projectRoot + path.sep) || !fs.existsSync(absolute)) {
    missingFiles.push(relative);
    continue;
  }

  const contents = fs.readFileSync(absolute, 'utf8');
  if (!/\.html?$/i.test(relative) && !/\.css$/i.test(relative)) continue;
  for (const reference of referencesIn(relative, contents)) {
    const dependency = relativeFromUrl(relative, reference);
    if (dependency) queue.push(dependency);
  }
}

if (missingFiles.length) {
  throw new Error('Assets referenciados ausentes: ' + missingFiles.join(', '));
}

const generatedFiles = new Set();

function ensureOutputPath(relative) {
  const absolute = path.resolve(outputRoot, relative);
  if (!absolute.startsWith(outputRoot + path.sep)) {
    throw new Error('Destino fora de preview-dist: ' + relative);
  }
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  generatedFiles.add(relative.replaceAll(path.sep, '/'));
  return absolute;
}

function writeOutput(relative, contents) {
  fs.writeFileSync(ensureOutputPath(relative), contents);
}

function copyOutput(sourceRelative, destinationRelative = sourceRelative) {
  const source = path.resolve(projectRoot, sourceRelative);
  if (!source.startsWith(projectRoot + path.sep)) {
    throw new Error('Origem fora do projeto: ' + sourceRelative);
  }
  fs.copyFileSync(source, ensureOutputPath(destinationRelative));
}

function replaceAll(source, pairs) {
  let result = source;
  for (const [before, after] of pairs) result = result.split(before).join(after);
  return result;
}

function injectSharedHeader(html, pageKey) {
  const marker = '<!-- MANZ_SHARED_HEADER -->';
  if (!html.includes(marker)) throw new Error(`Marcador de cabe?alho compartilhado ausente em ${sourcePages[pageKey]}.`);
  let header = fs.readFileSync(path.join(projectRoot, sharedHeaderPath), 'utf8');
  const active = {
    home: 'home',
    soaps: 'soaps',
    allProducts: 'all-products',
    tracking: 'tracking'
  }[pageKey] || '';
  const currentAttribute = (item) => active === item ? 'aria-current="page"' : '';
  header = replaceAll(header, [
    ['{{MANZ_HOME_CURRENT}}', currentAttribute('home')],
    ['{{MANZ_SOAPS_CURRENT}}', currentAttribute('soaps')],
    ['{{MANZ_PRODUCTS_CURRENT}}', currentAttribute('all-products')],
    ['{{MANZ_TRACKING_CURRENT}}', currentAttribute('tracking')]
  ]);
  html = html.replace(marker, header);
  const contrast = ['home', 'soaps', 'tracking', 'product'].includes(pageKey) ? 'dark' : 'light';
  html = html.replace(/<body\b([^>]*)\bclass=(['"])(.*?)\2/i, (match, prefix, quote, classes) =>
    `<body${prefix}class=${quote}${classes} manz-global-header-active manz-header-contrast-${contrast}${quote}`
  );
  if (!html.includes('/assets/manz-liquid-glass-header.css')) {
    html = html.replace('</head>', '  <link rel="stylesheet" href="/assets/manz-liquid-glass-header.css">\n</head>');
  }
  return html;
}

function rewriteStaticPage(pageKey) {
  let html = injectSharedHeader(fs.readFileSync(path.join(projectRoot, sourcePages[pageKey]), 'utf8'), pageKey);
  if (!/<link\b[^>]*\brel=["'](?:shortcut )?icon["']/i.test(html)) {
    html = html.replace('</head>', '  <link rel="icon" href="data:,">\n</head>');
  }
  const common = [['../../assets/', '/assets/']];

  if (pageKey === 'home') {
    html = replaceAll(html, [
      ...common,
      ['../hero-v1/local.css', '/local-preview/hero-v1/local.css'],
      ['../navigation.css', '/local-preview/navigation.css'],
      ['local-v2.css', '/local-preview/hero-v2/local-v2.css'],
      ['../preview-ui.css', '/local-preview/preview-ui.css'],
      ['../hero-v1/local.js', '/local-preview/hero-v1/local.js'],
      ['../navigation.js', '/local-preview/navigation.js'],
      ['href="/local-preview/all-products/"', 'href="/todos-os-produtos/"'],
      ['href="/local-preview/soaps/"', 'href="/sabonetes/"']
    ]);
    html = html.replace(/<title>.*?<\/title>/i, '<title>Manz Skin — Homepage · Prévia visual</title>');
    html = replaceAll(html, [
      [
        'aria-disabled="true" title="Busca disponível na loja Shopify"',
        'aria-disabled="true" data-preview-shopify-only="Busca" title="Busca depende da Shopify e está desativada nesta demonstração"'
      ],
      [
        'aria-disabled="true" title="Perfil disponível na loja Shopify"',
        'aria-disabled="true" data-preview-shopify-only="Perfil" title="Perfil depende da Shopify e está desativado nesta demonstração"'
      ],
      [
        'aria-disabled="true" title="Carrinho disponível na loja Shopify"',
        'aria-disabled="true" data-preview-shopify-only="Carrinho" title="Carrinho depende da Shopify e está desativado nesta demonstração"'
      ]
    ]);
    html = html.replace(
      '</head>',
      '  <script src="/local-preview/shopify-notice.js" defer></script>\n  </head>'
    );
    writeOutput('index.html', html);
    return;
  }

  if (pageKey === 'allProducts') {
    html = replaceAll(html, [
      ...common,
      ['../hero-v1/local.css', '/local-preview/hero-v1/local.css'],
      ['../navigation.css', '/local-preview/navigation.css'],
      ['../preview-ui.css', '/local-preview/preview-ui.css'],
      ['../catalog/', '/local-preview/catalog/'],
      ['../navigation.js', '/local-preview/navigation.js'],
      ['/local-preview/hero-v2/', '/'],
      ['/local-preview/soaps/', '/sabonetes/']
    ]);
    writeOutput(path.join('todos-os-produtos', 'index.html'), html);
    return;
  }

  if (pageKey === 'product') {
    html = replaceAll(html, [
      ...common,
      ['../../assets/manz-soaps-banner-dsc01903-1600.jpg', '/assets/manz-soaps-banner-dsc01903-1600.jpg'],
      ['../../assets/manz-soaps-banner-dsc01903-2600.jpg', '/assets/manz-soaps-banner-dsc01903-2600.jpg'],
      ['../../assets/manz-soaps-banner-dsc01903-3200.jpg', '/assets/manz-soaps-banner-dsc01903-3200.jpg'],
      ['../../assets/manz-soaps-collection.css', '/assets/manz-soaps-collection.css'],
      ['href="product-preview.css"', 'href="/local-preview/product/product-preview.css"'],
      ['src="product-preview.js"', 'src="/local-preview/product/product-preview.js"'],
      ['../navigation.js', '/local-preview/navigation.js']
    ]);
    const snapshot = JSON.parse(fs.readFileSync(path.join(projectRoot, 'local-preview/catalog/catalog-data.json'), 'utf8'));
    for (const product of snapshot.products || []) {
      writeOutput(path.join('products', product.handle, 'index.html'), html);
    }
    return;
  }

  if (pageKey === 'soaps') {
    html = replaceAll(html, [
      ...common,
      ['href="preview.css"', 'href="/local-preview/soaps/preview.css"'],
      ['../catalog/', '/local-preview/catalog/'],
      ['../navigation.css', '/local-preview/navigation.css'],
      ['href="../preview-ui.css"', 'href="/local-preview/preview-ui.css"'],
      ['../navigation.js', '/local-preview/navigation.js'],
      ['href="/local-preview/hero-v2/"', 'href="/"'],
      ['href="/local-preview/all-products/"', 'href="/todos-os-produtos/"']
    ]);
    writeOutput(path.join('sabonetes', 'index.html'), html);
    return;
  }

  if (pageKey === 'cart') {
    html = replaceAll(html, [
      ...common,
      ['../hero-v1/local.css', '/local-preview/hero-v1/local.css'],
      ['../navigation.css', '/local-preview/navigation.css'],
      ['../preview-ui.css', '/local-preview/preview-ui.css'],
      ['../navigation.js', '/local-preview/navigation.js'],
      ['/local-preview/hero-v2/', '/'],
      ['/local-preview/soaps/', '/sabonetes/'],
      ['/local-preview/all-products/', '/todos-os-produtos/']
    ]);
    writeOutput(path.join('cart', 'index.html'), html);
    return;
  }

  if (pageKey === 'tracking') {
    html = replaceAll(html, [
      ...common,
      ['../navigation.css', '/local-preview/navigation.css'],
      ['../preview-ui.css', '/local-preview/preview-ui.css'],
      ['../navigation.js', '/local-preview/navigation.js']
    ]);
    writeOutput(path.join('pages', 'rastreamento-de-pedidos', 'index.html'), html);
    return;
  }

  html = replaceAll(html, [
    ...common,
    ['../navigation.css', '/local-preview/navigation.css'],
    ['href="../preview-ui.css"', 'href="/local-preview/preview-ui.css"'],
    ['src="../navigation.js', 'src="/local-preview/navigation.js']
  ]);
  html = html.replace(/<title>.*?<\/title>/i, '<title>Quem somos nós? | Manz Skin — demonstração visual</title>');
  html = html.replace(
    /<meta name="description" content="[^"]*">/i,
    '<meta name="description" content="Demonstração visual da página Quem somos nós da Manz Skin.">'
  );
  writeOutput(path.join('quem-somos', 'index.html'), html);
}

if (!fs.existsSync(outputRoot)) fs.mkdirSync(outputRoot, { recursive: true });
const resolvedRoot = fs.realpathSync(projectRoot);
const resolvedOutput = path.resolve(outputRoot);
if (!resolvedOutput.startsWith(resolvedRoot + path.sep)) {
  throw new Error('A saída não está isolada dentro do projeto.');
}

if (fs.existsSync(previousManifestPath)) {
  const previous = JSON.parse(fs.readFileSync(previousManifestPath, 'utf8'));
  for (const relative of previous.generatedFiles || []) {
    const oldFile = path.resolve(outputRoot, relative);
    if (!oldFile.startsWith(outputRoot + path.sep)) {
      throw new Error('Manifesto contém um destino inválido.');
    }
  }
}

for (const relative of sourceFiles) {
  if (Object.values(sourcePages).includes(relative)) {
    continue;
  }
  copyOutput(relative);
}

const navigationPath = path.join(outputRoot, 'local-preview', 'navigation.js');
let navigation = fs.readFileSync(navigationPath, 'utf8');
navigation = replaceAll(navigation, [
  ["home: '/local-preview/hero-v2/'", "home: '/'"],
  ["soaps: '/local-preview/soaps/'", "soaps: '/sabonetes/'"],
  ["'all-products': '/local-preview/all-products/'", "'all-products': '/todos-os-produtos/'"],
  ["cart: '/local-preview/cart/'", "cart: '/cart/'"],
  ["tracking: '/pages/rastreamento-de-pedidos/'", "tracking: '/pages/rastreamento-de-pedidos/'"],
  ["about: '/local-preview/quem-somos/'", "about: '/quem-somos/'"]
]);
fs.writeFileSync(navigationPath, navigation);

for (const key of Object.keys(sourcePages)) rewriteStaticPage(key);

writeOutput(
  'local-preview/shopify-notice.js',
  [
    '(() => {',
    '  document.addEventListener("click", (event) => {',
    '    const control = event.target.closest("[data-preview-shopify-only]");',
    '    if (!control) return;',
    '',
    '    event.preventDefault();',
    '    event.stopImmediatePropagation();',
    '    const notice = document.getElementById("LocalPreviewStatus");',
    '    if (!notice) return;',
    '',
    '    notice.textContent = control.dataset.previewShopifyOnly',
    '      + " depende da Shopify e não está conectado nesta demonstração visual.";',
    '    notice.hidden = false;',
    '    window.clearTimeout(notice.hideTimer);',
    '    notice.hideTimer = window.setTimeout(() => { notice.hidden = true; }, 8000);',
    '  }, true);',
    '})();',
    ''
  ].join('\n')
);

writeOutput('staticwebapp.config.json', JSON.stringify({
  routes: [
    { route: '/sabonetes', rewrite: '/sabonetes/index.html' },
    { route: '/sabonetes/', rewrite: '/sabonetes/index.html' },
    { route: '/todos-os-produtos', rewrite: '/todos-os-produtos/index.html' },
    { route: '/todos-os-produtos/', rewrite: '/todos-os-produtos/index.html' },
    { route: '/cart', rewrite: '/cart/index.html' },
    { route: '/cart/', rewrite: '/cart/index.html' },
    { route: '/pages/rastreamento-de-pedidos', rewrite: '/pages/rastreamento-de-pedidos/index.html' },
    { route: '/pages/rastreamento-de-pedidos/', rewrite: '/pages/rastreamento-de-pedidos/index.html' },
    { route: '/quem-somos', rewrite: '/quem-somos/index.html' },
    { route: '/quem-somos/', rewrite: '/quem-somos/index.html' }
  ],
  mimeTypes: { '.woff2': 'font/woff2' }
}, null, 2) + '\n');

const legacyManifestPath = path.join(outputRoot, '.manz-preview-manifest.json');
const previous = fs.existsSync(previousManifestPath)
  ? JSON.parse(fs.readFileSync(previousManifestPath, 'utf8'))
  : fs.existsSync(legacyManifestPath)
    ? JSON.parse(fs.readFileSync(legacyManifestPath, 'utf8'))
    : { generatedFiles: [] };
for (const relative of previous.generatedFiles || []) {
  if (generatedFiles.has(relative)) continue;
  const oldFile = path.resolve(outputRoot, relative);
  if (!oldFile.startsWith(outputRoot + path.sep)) {
    throw new Error('Manifesto contém um destino inválido.');
  }
  if (fs.existsSync(oldFile) && fs.statSync(oldFile).isFile()) fs.unlinkSync(oldFile);
}
fs.writeFileSync(previousManifestPath, JSON.stringify({
  generatedFiles: [...generatedFiles].sort()
}, null, 2) + '\n');

let byteCount = 0;
for (const relative of generatedFiles) {
  const absolute = path.resolve(outputRoot, relative);
  if (fs.existsSync(absolute) && fs.statSync(absolute).isFile()) {
    byteCount += fs.statSync(absolute).size;
  }
}
console.log(JSON.stringify({
  output: outputRoot,
  routes: ['/', '/todos-os-produtos/', '/sabonetes/', '/pages/rastreamento-de-pedidos/', '/cart/', '/quem-somos/'],
  sourceAssets: sourceFiles.size - Object.values(sourcePages).length,
  outputFiles: generatedFiles.size,
  totalBytes: byteCount,
  totalMiB: Number((byteCount / 1024 / 1024).toFixed(2)),
  missingFiles
}, null, 2));
