# Manz Skin — instruções para agentes

## Arquitetura e fontes de verdade

- O tema comercial Shopify segue Dawn e Online Store 2.0. Liquid, templates JSON, schemas das sections e dados da loja são a fonte de verdade para páginas, produtos, variantes, estoque, preços, carrinho e checkout.
- `local-preview/` é uma aplicação estática de prototipagem. Usa HTML, JavaScript, localStorage e um snapshot JSON de catálogo. Não comprova comportamento Shopify nem deve substituir os fluxos nativos no tema.
- `scripts/build-static-preview.mjs` gera `preview-dist/`. O servidor local é `python scripts/serve-preview.py`, na porta 8001. A prévia é auxiliar e pode divergir da implementação Liquid.
- Leia `MANZ-SKIN-RELEASE-AUDIT.md` antes de atuar nos itens MS-01–MS-19. Evite repetir a auditoria sem solicitação. Priorize evidências e limites explicitados no relatório.

## Preservação e edição

- Preserve o trabalho existente, inclusive alterações e arquivos não rastreados. Não apague, reverta ou substitua material sem autorização explícita.
- Preserve o design aprovado e compatibilidade com Theme Editor. Em mudanças Liquid/JSON, mantenha IDs de settings e blocks, valores e conteúdo administrativo existentes. Prefira ajustes pequenos e snippets reutilizáveis.
- `config/settings_data.json`, `sections/header-group.json`, `sections/footer-group.json` e templates JSON contêm estado editável da loja. Compare e preserve-os durante qualquer pacote de entrega. Não os trate como arquivos descartáveis ou automaticamente substituíveis pelo Git.
- `assets/`, `layout/`, `sections/`, `snippets/`, `templates/`, `config/` e `locales/` formam a implementação de tema. A Shopify também precisa receber todos os assets e snippets não rastreados referenciados pelo candidato.
- `local-preview/`, `scripts/`, `tests/`, `preview-dist/`, `node_modules/`, logs e `audit-results/` são prévia, ferramentas ou artefatos, não conteúdo comercial do tema. Consulte `.shopifyignore` e valide referências antes de preparar pacote. Não descarte arquivos por estarem ignorados pelo Git.
- Nenhuma compra, pagamento, publicação, deploy ou alteração administrativa sem solicitação e autorização explícitas. Testes comerciais devem usar prévia Shopify e dados controlados.

## Comandos disponíveis

- `npm run preview:build` — compila a prévia local.
- `npm run preview:serve` — serve `preview-dist/` em `http://localhost:8001/`.
- `npm run test:unit` — testes unitários.
- `npm run test:e2e` — suíte integrada local e recompilação da prévia.
- `npm run test:catalog-refinement` e `npm run test:home2` — suítes locais específicas.
- `npm run test:shopify` — exige `SHOPIFY_DRAFT_URL` com `preview_theme_id`; sem URL, casos Shopify são ignorados.
- `npm run test:theme` — Theme Check via Shopify CLI autenticada/disponível.

## Critérios de validação

- Diferencie explicitamente prévia estática, tema no disco, loja pública e tema não publicado na Shopify. A prévia local não valida Liquid, Theme Editor, estoque, carrinho ou checkout reais.
- Para mudanças comerciais, confira produto, variante, disponibilidade, quantidades, totais, nota, erros e integração Yampi na prévia Shopify. Nunca efetue uma compra real.
- Execute verificações proporcionais à alteração e registre comandos e resultados reais. As suítes E2E podem conter expectativas antigas. Consulte a auditoria antes de interpretar falhas.
- Antes de qualquer release, inventarie arquivos modificados, excluídos e não rastreados, confira dependências de assets/snippets e compare as configurações administrativas com o rascunho remoto.
