const base = require('./catalog-refinement-playwright.config.cjs');
module.exports = { ...base, testMatch: 'cart-presentation.spec.cjs', outputDir: '../test-results-cart' };
