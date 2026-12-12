# Auditoria funcional Manz Skin

Requer Node/npm, Python 3 e Chrome instalado. Execute na raiz do repositório:

```powershell
npm ci
npm run test:unit
npm run test:e2e
npm run test:theme
node scripts/audit-source.cjs
npm run test:shopify
```

Playwright inicia `python tests/serve.py` na porta 8001, ou reutiliza um servidor já ativo. O wrapper reutiliza o handler existente da prévia, com fila maior e logs silenciosos para os testes; os arquivos e headers de cache continuam iguais. A suíte usa um worker para reduzir interferência de carregamento. Não instala nem autentica Shopify CLI. `test:theme` requer o CLI no PATH e preserva seu código de saída. Não há dependências de runtime do tema; Playwright é dependência de desenvolvimento. Chrome pode ser substituído por Chromium na configuração caso o ambiente não tenha Chrome, após instalar o browser pelo Playwright.

Saídas: `audit-results/unit.tap`, `e2e.json`, `shopify.json`, `theme-check.json`, `source-inventory.json`, capturas em `audit-results/screenshots/` e relatório HTML em `playwright-report/`. Traces são opcionais com `AUDIT_TRACE=1`, em `test-results/`: sua coleta no Chrome deste ambiente prolongou o teardown de falhas até o timeout. Por padrão são usados os JSONs e as capturas explícitas dos testes. A falha de sugestões permanece vermelha com ou sem trace.

`npm test` combina unitários e E2E. As lacunas de sugestões no localhost são falhas explícitas, sem `test.fail`, retries ou exclusão do teste. O comando E2E termina com status diferente de zero enquanto a lacuna existir. Testes chamados DIAGNOSTIC aprovam somente a captura da observação: não aprovam carrinho, produtos, login, rastreamento ou resultados Shopify. Navegações externas são interceptadas antes de executar scripts da produção; fotografias públicas externas podem ser carregadas por GET.

Filtros, ordenação e contagem são exercitados no navegador usando o JS real e o snapshot salvo. Unitários executam os métodos reais do carrossel, busca e modal em VM, sem reescrever a lógica ou alterar os arquivos comerciais. A classe privada do carrossel é exposta somente na cópia em memória do teste. Testes de integridade conferem handles, imagens e variantes do snapshot.

## Rascunho Shopify — execução futura

Sem URL de rascunho, os seis testes Shopify são ignorados com motivo explícito. Não há fallback para o site publicado. Após disponibilizar e autorizar a validação do rascunho, informar uma URL de preview válida, com `preview_theme_id`; a presença da barra de preview é verificada:

```powershell
$env:SHOPIFY_DRAFT_URL='https://SUA-LOJA.myshopify.com/?preview_theme_id=ID_DO_RASCUNHO'
npm run test:shopify
```

Os cenários de leitura cobrem catálogo, sugestões reais, resultados/zero resultados, estrutura de produto e configuração de rastreamento. O teste de sessão/carrinho exige ainda `ALLOW_SHOPIFY_CART_TESTS=1` e `SHOPIFY_TEST_VARIANT_ID` de uma variante de teste disponível. Usa sessão isolada, exige carrinho inicialmente vazio e limpa apenas essa sessão no final. Não executa checkout, compra, pagamento, mudança de produto ou estoque. Scripts Yampi de carrinho podem fazer POST automaticamente; o teste de página de carrinho bloqueia seus endpoints. Sua integração deverá ser validada em procedimento separado e autorizado.

Conferências manuais ainda obrigatórias: Theme Editor e reload das seções; troca de imagem/metafield; troca entre variantes disponíveis e indisponíveis; mensagens de estoque e erros de rede; consistência monetária; carrinho via botões reais; escolha do checkout Shopify/Yampi e redirecionamento sem concluir pedido; conta de cliente; políticas e canais de atendimento. Testes preparados não equivalem a testes executados.
