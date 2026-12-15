import assert from 'node:assert/strict';
import { extractProductFromHtml } from './netlify/functions/product-lookup.mjs';

const html = `<!doctype html><html><head>
<meta property="og:title" content="Lampa wisząca testowa">
<script type="application/ld+json">
{
  "@context":"https://schema.org",
  "@type":"Product",
  "name":"Lampa wisząca testowa",
  "brand":{"@type":"Brand","name":"Przykładowa marka"},
  "offers":{"@type":"Offer","price":"1 249,90","priceCurrency":"PLN","seller":{"@type":"Organization","name":"Testowy sklep"}}
}
</script></head><body><h1>Lampa</h1></body></html>`;
const result = extractProductFromHtml(html, 'https://sklep.example/produkt');
assert.equal(result.name, 'Lampa wisząca testowa');
assert.equal(result.price, 1249.9);
assert.equal(result.currency, 'PLN');
assert.equal(result.vendor, 'Testowy sklep');
console.log('PASS JSON-LD product extraction', result);

const metaHtml = `<html><head><meta property="og:title" content="Krzesło testowe"><meta property="product:price:amount" content="499,99"><meta property="product:price:currency" content="PLN"></head><body></body></html>`;
const metaResult = extractProductFromHtml(metaHtml, 'https://shop.example/item');
assert.equal(metaResult.price, 499.99);
assert.equal(metaResult.currency, 'PLN');
console.log('PASS Open Graph/meta product extraction', metaResult);
