import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Read-only public storefront export for the HTML preview. The Liquid theme
// continues to read collection.products, product variants and money filters.
const storefront = 'https://manz.skin';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.join(root, 'local-preview/catalog/catalog-data.json');

async function readJson(route) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(new URL(route, storefront), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(30000)
    });
    if (response.status === 429 && attempt < 2) {
      const seconds = Number(response.headers.get('retry-after')) || 5;
      await new Promise(resolve => setTimeout(resolve, Math.min(seconds, 30) * 1000));
      continue;
    }
    if (!response.ok) throw new Error(`${route}: HTTP ${response.status}`);
    return response.json();
  }
}

async function readProducts(handle) {
  const products = [];
  for (let page = 1; ; page++) {
    const data = await readJson(`/collections/${handle}/products.json?limit=250&page=${page}`);
    if (!Array.isArray(data.products)) throw new Error(`Resposta de coleção inválida: ${handle}`);
    products.push(...data.products);
    if (data.products.length < 250) return products;
  }
}

const all = await readProducts('all');
const soaps = await readProducts('body');
const cart = await readJson('/cart.js');
if (!cart.currency) throw new Error('A moeda da loja não foi retornada.');
const snapshot = {
  storefront,
  fetchedAt: new Date().toISOString(),
  currency: cart.currency,
  sources: ['/collections/all/products.json', '/collections/body/products.json', '/cart.js'],
  collections: { all: all.map(p => p.handle), body: soaps.map(p => p.handle) },
  products: Array.from(new Map([...all, ...soaps].map(p => [p.handle, {
    id: p.id,
    handle: p.handle,
    title: p.title,
    images: p.images.map(image => ({ src: image.src, width: image.width, height: image.height, alt: image.alt })),
    variants: p.variants.map(variant => ({
      id: variant.id, title: variant.title, price: variant.price,
      compare_at_price: variant.compare_at_price, available: variant.available
    }))
  }])).values())
};
await fs.mkdir(path.dirname(destination), { recursive: true });
await fs.writeFile(destination + '.tmp', JSON.stringify(snapshot, null, 2) + '\n');
await fs.rename(destination + '.tmp', destination);
console.log(`Catálogo público sincronizado: ${all.length} produtos, ${soaps.length} sabonetes; ${snapshot.currency}.`);
console.log(`Somente leitura. Dados de ${snapshot.fetchedAt}; nenhuma alteração na Shopify.`);
