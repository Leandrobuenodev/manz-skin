# Manz Skin — plano de release

Plano de execução baseado em `MANZ-SKIN-RELEASE-AUDIT.md`. Preservar design aprovado, dados administrativos e alterações existentes. Sprints 01–05 são correções e validações locais. Sprint 06 depende de acesso autorizado ao rascunho Shopify e, para checkout, ambiente controlado da Yampi. Não publicar neste plano.

## Sprint 00 — Context Engineering e integridade do Git

- Registrar branch, estado inicial e inventário categorizado dos arquivos. Preservar alterações, exclusões e arquivos não rastreados.
- Documentar a separação `local-preview/` versus tema comercial Shopify/Liquid em `AGENTS.md`.
- Confirmar dependências do candidato sem inferir que arquivos ignorados ou não rastreados são descartáveis.
- Identificar configurações que precisam ser preservadas: `config/settings_data.json`, `sections/header-group.json`, `sections/footer-group.json`, templates JSON e estado editável no Theme Editor.
- Referências: MS-03, MS-15, MS-17.
- Saída: contexto de agentes e plano organizados. Nenhum arquivo funcional alterado.

## Sprint 01 — Carrinho e checkout Yampi

- Corrigir MS-01: sincronizar o carrinho atualizado antes do checkout; tratar falhas, evitar perda de itens e conferir notas, descontos, variante, frete e total com a Yampi.
- Corrigir MS-04: compatibilizar formulários de sugestões com o componente Dawn e validar no carrinho vazio, inclusive no mobile.
- Referências de implementação: `snippets/YampiSnippet.liquid`, `sections/main-cart-footer.liquid`, `sections/main-cart-items.liquid`, `assets/cart.js`, `assets/product-form.js`.
- Critério de saída pendente — fluxo real no rascunho Shopify e na Yampi controlada, sem pagamento.

**Estado em 12/12/2026 — implementação local testada, homologação comercial pendente.**

- **MS-01 · parcialmente corrigido.** A URL gerada na abertura ficava desatualizada e as gravações do Dawn podiam concorrer. O checkout agora aguarda as edições por chave de linha e a nota, confere os dados exibidos, envia o carrinho integral pelo contrato do snippet instalado e compara uma nova leitura antes de navegar. Erros liberam nova tentativa. O rodapé não oferece checkout acelerado alternativo. O fluxo mantém `skip_cart` sem limpar itens antes da navegação.
- **MS-04 · corrigido no tema local.** O formulário da variante disponível ganhou spinner e mensagem de erro. O componente carrega mesmo quando a última linha é removida por AJAX. Após a adição, a página do carrinho recarrega com totais e botão atualizados. Mantida a ocultação das sugestões até 989 px.
- **Evidência local.** `node --test tests/cart-checkout.test.cjs` passou em 11/11 cenários no Chrome com JS do tema, HTML de seções e serviços simulados. `node --test tests/unit/theme-logic.test.cjs` passou em 12/12. `shopify theme check --path . --output json` manteve os 4 erros e 40 avisos da linha de base. `npm run test:shopify -- --output=audit-results/sprint01-draft` ignorou 6/6 casos sem `SHOPIFY_DRAFT_URL`. Nenhum teste comercial real.
- **Homologação necessária.** Com dados controlados, repetir adição, estoque insuficiente, remoção, carrinho vazio e retorno em desktop e celular. Conferir no destino produto, variante, quantidade, nota, vale-presente, cupons, descontos, frete e total. Validar falhas, retorno do checkout e ambos os modos de `skip_cart`, inclusive a retenção do carrinho. O [guia da Yampi](https://help.yampi.com.br/pt-BR/articles/6067119-como-configurar-o-checkout-da-yampi-na-shopify) documenta o fluxo e as opções da integração, sem especificar o contrato HTTP completo nem uma regra geral de limpeza. Confirmar esses pontos com o fornecedor antes de liberar MS-01.

## Sprint 02 — Página individual dos produtos

- Integrar a apresentação aprovada ao template nativo, preservando formulário, mídia, descrição, disponibilidade e Theme Editor.
- Validar 14 produtos, galeria, seletores, quantidade, preço, estoque e mensagens de erro; priorizar faixa de cabelo e vale-presente.
- Remover dados simulados da experiência comercial e assegurar textos e metafields aplicáveis.
- Referências: MS-06, MS-10, MS-14.
- Critério de saída pendente — conferir a página renderizada pela Shopify em desktop e mobile no rascunho.

**Estado em 12/12/2026 — implementação local concluída, homologação pendente.**

- **MS-06 · parcialmente corrigido.** Descrição, preço, variantes e fotos vêm do produto Shopify. A descrição e os acordeões sem conteúdo ficam ocultos. O vínculo existente de Ingredientes foi preservado. Os blocos de Benefícios, Como usar, Indicação de uso e Especificações aceitam fontes dinâmicas no Theme Editor, conforme o cadastro disponível. Na Sprint 04, confirmar descrições e metadescrições da argila amarela, branca, rosa e vermelha, do sérum de lavanda e do tônico facial. Revisar os ingredientes nos produtos aplicáveis e solicitar à cliente benefícios, instruções, indicações e especificações que faltarem. A auditoria encontrou dez painéis de ingredientes vazios, incluindo faixa e vale-presente, para os quais o painel pode ser inaplicável.
- **MS-10 · parcialmente corrigido.** Composição da página de produto integrada ao Dawn, com banner editável, Header Liquid Glass, galeria nativa com miniaturas, preço, variantes, disponibilidade, estoque, quantidade, mensagens e formulário. A comparação em Chrome com LiquidJS e dados simulados reproduziu a composição, tipografia e proporções da galeria em 1440 e 390 px. Capturas em `audit-results/sprint02/`. A mídia e os textos publicados dependem do cadastro real. A busca continua no escopo da Sprint 03.
- **MS-14 · corrigido no escopo local.** Removido o conteúdo de demonstração indevidamente repetido. A prévia usa as imagens do snapshot com a foto editorial quando configurada, exibe o preço e a disponibilidade da variante selecionada e identifica o carrinho como demonstrativo. Exibe a opção escolhida, limpa a nota quando esvazia e mantém o checkout indisponível.
- **Evidência local.** `npm run preview:build` gerou 137 arquivos sem dependências ausentes. `node --test tests/product-integration.test.cjs tests/cart-checkout.test.cjs tests/unit/*.cjs` aprovou 35 testes. Foram 8 de produto, 11 do carrinho e 16 unitários. O render local percorreu os 14 produtos e 22 variantes, incluindo quatro opções da faixa, seis valores do vale e cinco produtos com mais de uma foto. A suíte executou o JavaScript nativo e simulou adição, troca de preço, quantidade, erros, indisponibilidade, galeria e troca rápida de variante. Os mocks unitários do Dawn foram atualizados para acompanhar a fila de gravações da Sprint 01. Theme Check permaneceu em 4 erros e 40 avisos. Os 6 testes Shopify foram ignorados sem `SHOPIFY_DRAFT_URL`.
- **Homologação necessária.** Validar o produto no Liquid da Shopify e no Theme Editor, incluindo vínculos de metafields, ordem dos blocos e configurações do rascunho. Conferir fotos de cadastro, variante por URL, troca de preço e disponibilidade, estoque e limites reais, quantidade, adição, carrinho e vale-presente em desktop e celular. Conferir o comportamento após a adição e o encaminhamento à Yampi em ambiente controlado.

## Sprint 03 — Catálogo, navegação e interface

- Resolver fotografias pendentes e correspondência visual em catálogo, coleção e produto (MS-05).
- Alinhar botões e âncoras de Sabonetes à navegação Shopify (MS-09).
- Conferir filtros, ordenação, busca, histórico, header, contraste, foco e sobreposições (MS-08, MS-10, MS-13).
- Reativar e validar a página 404 (MS-12).
- Saída: percursos Home → coleção → produto e busca → produto funcionais no tema.

**Estado em 12/12/2026 — Sprint 03 implementada e validada localmente. Homologação no rascunho Shopify pendente.**

- **MS-05 · comportamento corrigido, fotos definitivas pendentes.** Nos cartões, a imagem escolhida no Theme Editor tem prioridade, seguida pelo metafield de imagem, pelo asset editorial aprovado quando habilitado e pela mídia nativa do produto. A marcação de foto pendente só aparece quando todas essas fontes estão vazias. A prévia também tenta a próxima imagem disponível se o carregamento falhar. A galeria do produto continua usando a mídia nativa.
- **MS-08 · corrigido localmente.** O Liquid Glass usa fundo claro com texto escuro nas superfícies claras e fundo escuro com texto branco sobre as fotografias. O menu compacto passa a cobrir até 1023 px para evitar a sobreposição dos links com o logo. Busca e menu mantêm áreas de interação distintas, e a busca devolve o foco ao acionador. O cálculo com os valores CSS sobre fundos extremos deu contraste mínimo de 6,50:1 na versão escura e 8,97:1 na clara. A validação em Chrome conferiu os controles de 320 a 1440 px.
- **MS-09 · corrigido localmente.** Os cartões de Sabonetes usam “Ver produto” com o URL nativo do produto em `/collections/body` e no template alternativo `collection.sabonetes`. “Ver todos os sabonetes” aponta para a grade na própria página e o link personalizado continua editável. A composição dos cartões foi preservada. Os controles Dawn de filtros e ordenação ficam disponíveis quando habilitados no template.
- **MS-11 · código preparado, associações pendentes.** `/search` usa `search.json`, com tipografia e cores Manz, formulário GET nativo, sugestões da Shopify e parâmetros de consulta corretamente codificados. O CSS de `/policies/*` atende ao HTML nativo, quebra links longos e limita mídia e tabelas à largura disponível. O arquivo legado `templates/policy.json` foi preservado no repositório e excluído das operações de tema pela Shopify CLI. As políticas continuam sendo servidas pela Shopify, com o conteúdo original. [Tipos de template](https://shopify.dev/docs/storefronts/themes/architecture/templates#template-types) · [Busca preditiva](https://shopify.dev/docs/storefronts/themes/navigation-search/search/predictive-search) · [Exclusões da Shopify CLI](https://shopify.dev/docs/storefronts/themes/tools/cli#excluding-files-from-shopify-cli)
- **MS-12 · corrigido no tema local.** `404.json` renderiza a seção novamente, com links nativos para o início e para o catálogo. O status 404 foi exercitado com resposta simulada no Chrome.
- **MS-13 · corrigido na prévia local e no header compartilhado.** `/quem-somos/` carrega o script com seu parâmetro de versão, abre busca e menu e retorna à Home pelo logo. Na abertura editorial, o header fica acima do título e rola junto com a fotografia para não cobrir o texto. O texto institucional foi preservado.

**Arquivos alterados**

- Tema — `layout/theme.liquid`, `.shopifyignore`, `templates/404.json`, `sections/main-404.liquid`, `sections/main-collection-product-grid.liquid`, `sections/main-policy.liquid`, `sections/main-search.liquid`, `sections/manz-soaps-how-to.liquid`, `snippets/card-product.liquid`, `snippets/facets.liquid` e `snippets/header-search.liquid`.
- CSS e JavaScript compartilhados — `assets/manz-about.css`, `assets/manz-liquid-glass-header.css`, `assets/manz-policy.css`, `assets/manz-soaps-collection.css`, `assets/details-modal.js`, `assets/global.js` e `assets/predictive-search.js`.
- Prévia e testes — `local-preview/catalog/catalog.js`, `local-preview/quem-somos/index.html`, `local-preview/shared/header.html`, `scripts/build-static-preview.mjs`, `tests/e2e/catalog-refinement.spec.cjs`, `tests/e2e/integrated-site.spec.cjs`, `tests/sprint03-interface.test.cjs` e este plano.

**Evidências visuais em Chrome na prévia estática**

- Home sobre fotografia — desktop [antes](audit-results/sprint03/antes-home-top-1440.png) e [depois](audit-results/sprint03/depois-home-top-1440.png), mobile [antes](audit-results/sprint03/antes-home-top-390.png) e [depois](audit-results/sprint03/depois-home-top-390.png).
- Carrinho sobre fundo claro — desktop [antes](audit-results/sprint03/antes-cart-top-1440.png) e [depois](audit-results/sprint03/depois-cart-top-1440.png), mobile [antes](audit-results/sprint03/antes-cart-top-390.png) e [depois](audit-results/sprint03/depois-cart-top-390.png).
- Quem somos com busca aberta — desktop [antes](audit-results/sprint03/antes-about-search-1440.png) e [depois](audit-results/sprint03/depois-about-search-1440.png), mobile [antes](audit-results/sprint03/antes-about-search-390.png) e [depois](audit-results/sprint03/depois-about-search-390.png). Menu mobile [antes](audit-results/sprint03/antes-about-menu-390.png) e [depois](audit-results/sprint03/depois-about-menu-390.png). Busca com sugestões [desktop](audit-results/sprint03/depois-about-suggestions-1440.png) e [mobile](audit-results/sprint03/depois-about-suggestions-390.png).
- Catálogo em rolagem após a correção — [desktop](audit-results/sprint03/depois-catalog-scroll-1440.png) e [mobile](audit-results/sprint03/depois-catalog-scroll-390.png).

**Testes executados**

- Prévia estática — `npm run preview:build` gerou 137 arquivos sem dependências ausentes. `npx playwright test --config tests/integrated-navigation-playwright.config.cjs --reporter=line` passou em 6/6. Cobriu Home, Sabonetes, catálogo, produto, carrinho, Rastreamento, Quem somos, histórico, foco, busca e header de 320 a 1440 px. `npx playwright test --config tests/catalog-refinement-playwright.config.cjs --grep 'all four sort orders|calendula and wheat-germ|theme catalog source' --reporter=line` passou em 12/12, com quatro ordenações e decodificação das duas fotos do cadastro em quatro larguras.
- LiquidJS e Chrome com dados e serviços simulados — `node --test tests/sprint03-interface.test.cjs tests/product-integration.test.cjs tests/cart-checkout.test.cjs tests/unit/*.cjs` passou em 39/39. Incluiu precedência de fotos e placeholders, os dois templates de Sabonetes, seleção de sugestão, resultados, filtros e ordenação Dawn, 404 e largura das políticas, além das regressões de produto, carrinho e integração Yampi das Sprints 01 e 02.
- Tema no disco — `shopify theme check --path . --output json` manteve os 4 erros herdados e 40 avisos, com código de saída 1. Os erros continuam em `snippets/YampiSnippet.liquid` e `templates/index.pwhatsapp.liquid`. [Antes](audit-results/sprint03/theme-check-antes.json) · [Depois](audit-results/sprint03/theme-check-depois.json)
- Shopify — `npm run test:shopify` ignorou 6/6 casos sem `SHOPIFY_DRAFT_URL`. Os resultados locais e simulados cobrem código e interações do navegador. A renderização da plataforma e os dados reais dependem da prévia Shopify.

**Dependência da cliente**

Confirmar qual foto pertence ao sabonete de calêndula e qual pertence ao de germe de trigo, ou fornecer as fotos definitivas. Os dois URLs carregam na prévia, mas a auditoria registrou bytes idênticos no CDN. Os arquivos locais com nomes semelhantes ficaram sem associação por falta de confirmação.

**Associações administrativas**

Em acesso autenticado autorizado, associar `/pages/quem-somos-nos` ao sufixo `quem-somos` e `/pages/rastreamento-de-pedidos` ao sufixo `rastreamento`. Abrir ambos pelas rotas normais e conferir a associação no Theme Editor. Conferir também qual template está atribuído à coleção `body` e as opções de filtros e ordenação cadastradas.

**Homologação no rascunho Shopify**

Verificar Home → Sabonetes ou catálogo → produto e busca → produto, incluindo filtros, ordenação, histórico, abertura e fechamento do header, fotos por produto, políticas nativas em celular e status HTTP 404 de URL inexistente. Repetir as verificações comerciais pendentes das duas sprints anteriores com dados controlados.

## Sprint 04 - Conteudo e autonomia da cliente

**Estado em 12/12/2026 - implementacao local concluida; confirmacoes comerciais e homologacao Shopify pendentes.**

### MS-02 - Composicao do sabonete preto - parcialmente corrigido; bloqueador P0

A pagina de produto continua lendo titulo, descricao e metafield `custom.ingredientes` do cadastro Shopify; nao foi adicionada composicao hardcoded ao tema. Permanecem contradicoes no cadastro identificado pela auditoria: titulo cita alecrim, metafield cita oleo essencial de tangerina sem alecrim e o nome da foto editorial inclui rosemary. A imagem nao prova a formula. Nenhum lado foi escolhido; a Carol precisa confirmar formula e rotulo e alinhar o cadastro antes da publicacao. O nome do asset editorial permanece apenas como identificador de arquivo, sem alegacao de composicao no texto do tema.

### MS-06 - Conteudo dos produtos - parcialmente atendido; conteudo pendente

Descricoes e ingredientes permanecem ligados ao produto Shopify e ao metafield existente. Os blocos de conteudo da pagina de produto continuam aceitando texto ou fonte dinamica do Theme Editor e os acordeoes vazios sao omitidos. A auditoria identificou seis produtos sem descricao e sem meta description: argilas amarela, branca, rosa e vermelha, serum de lavanda e tonico facial. Dez registros de ingredientes estavam vazios; faixa de cabelo e vale-presente parecem nao aplicaveis a ingredientes, sujeitos a confirmacao. Nos demais produtos cosmeticos, solicitar ingredientes aprovados quando faltarem. Beneficios, modo de uso, indicacoes e especificacoes nao foram inventados; a Carol deve fornecer o conteudo aplicavel ou confirmar explicitamente que um campo nao se aplica a cada produto. O cadastro real precisa ser conferido no administrador.

### MS-07 - Politicas e contatos - links centralizados no tema; conteudo cliente pendente

Nao foram editados textos de politicas, frete, reembolso ou devolucao. Foram registrados os placeholders `[valor minimo]`, `[regioes especificas, se aplicavel]` na politica de frete e `INSERIR IDADE` e campos incompletos de publicidade/pagamentos na politica de privacidade. A auditoria tambem registra contato `contato@manzskin.com.br` nas politicas e na pagina publica de rastreio, versus `manzskinn@gmail.com` no rodape e no texto configurado localmente para rastreio, alem de R$ 200 na barra de frete. O tema agora oferece configuracoes globais opcionais de e-mail e WhatsApp e usa os destinos configurados para links do rodape/rastreio; vazios preservam os destinos atuais. A mensagem atual do WhatsApp segue como fallback. Os textos e valores atuais do Theme Editor e dos grupos de cabecalho/rodape nao foram sobrescritos. A cliente deve confirmar canal monitorado, contato oficial, idade/termos legais, limite, regioes, prazos e correspondencia do frete com a Yampi antes de publicar.

### MS-15 - Autonomia no Theme Editor - ampliada; verificar no editor autenticado

- Menu principal: a navegacao global e o drawer mobile agora recebem o menu nativo configurado na section Header. O seletor nativo existente foi preservado.
- Marca: o header utiliza `settings.logo` e sua largura configuravel; sem imagem, mantem o wordmark e usa a identificacao da loja como texto acessivel.
- Sugestoes no carrinho: a section nativa de itens do carrinho agora expoe ativacao, titulo, ate quatro produtos por seletor `product_list` e visibilidade mobile. Configuracao vazia recorre aos quatro produtos atuais; visibilidade mobile inicia desativada, preservando o comportamento vigente.
- Rastreamento: a imagem mobile pode ser selecionada; vazia usa a fotografia mobile aprovada atual. A imagem desktop e o fallback permanecem inalterados.
- Textos editoriais e fotografias de catalogo continuam nos campos de section/metafields implementados anteriormente; nao foram duplicados novos controles.

**Arquivos alterados nesta sprint**

- `config/settings_schema.json`
- `sections/main-cart-items.liquid`, `sections/footer.liquid`, `sections/manz-order-tracking.liquid`
- `snippets/manz-cart-recommendations.liquid`, `snippets/manz-global-header.liquid`, `snippets/manz-order-tracking-notes.liquid`, `snippets/header-drawer.liquid`
- `assets/manz-cart.css`, `assets/manz-order-tracking.css`
- `RELEASE-PLAN.md`

As demais alteracoes preexistentes no workspace foram preservadas. `config/settings_data.json`, `sections/header-group.json`, `sections/footer-group.json` e templates administrativos nao foram alterados nesta sprint.

**Testes e evidencias**

- JSON/Schema: `config/settings_schema.json`, `templates/page.rastreamento.json` e os schemas Liquid de `main-cart-items`, `manz-order-tracking` e `header` foram analisados por JSON parser. Templates que nao existem como arquivos locais nao foram considerados. Templates com cabecalho JSONC sao gerenciados pelo Shopify Theme Editor; a validacao da CLI e complementar.
- Regressao local: `node --test tests/sprint03-interface.test.cjs tests/product-integration.test.cjs tests/cart-checkout.test.cjs tests/unit/*.cjs` passou em 39/39, incluindo catalogo, produto, busca, navegacao, carrinho e integracao simulada do checkout Yampi. Um render LiquidJS adicional de `manz-order-tracking-notes` verificou fallbacks vazios e destinos configurados.
- Theme Check no tema em disco: `npm run test:theme` manteve 4 erros e 40 avisos, igual ao baseline. Os quatro erros permanecem nos scripts do `snippets/YampiSnippet.liquid` e no template alternativo `templates/index.pwhatsapp.liquid`; nenhum e atribuido aos arquivos desta sprint.
- Shopify draft: `npm run test:shopify` pulou 6/6 testes porque `SHOPIFY_DRAFT_URL` nao esta configurada. Nenhuma renderizacao Liquid da plataforma foi alegada.
- Evidencia visual: comparativos de header desktop/mobile das capturas da Sprint 03 permanecem em `audit-results/sprint03/`. Nesta sprint nao houve captura de Theme Editor nem do tema Liquid renderizado; as mudancas editoriais novas precisam de conferencia no rascunho autenticado.

**Validacao por ambiente**

- Tema no disco: schemas, filtros Liquid e testes simulados verificados; Theme Check manteve o baseline.
- Previa estatica: cobre apenas a aplicacao auxiliar e nao comprova as novas configuracoes Liquid/Theme Editor. Testes locais de Sprints 01-03 aprovados conforme acima.
- LiquidJS do rastreamento: render de `manz-order-tracking-notes` com configuracoes vazias preservou os links atuais; com e-mail/WhatsApp preenchidos gerou os destinos configurados (passou). As novas opcoes de Theme Editor ainda precisam de renderizacao no Shopify.
- Loja publica: os registros usados pela auditoria anterior nao foram alterados.
- Tema nao publicado Shopify: indisponivel sem URL/autenticacao; associacoes, dados nativos, menu e seletores precisam de homologacao.

### Pendencias da Carol antes da publicacao

**Bloqueadores de publicacao**

1. Confirmar a formula e o rotulo do sabonete preto (alecrim ou tangerina), revisar titulo, ingredientes e foto correspondente.
2. Fornecer/confirmar conteudo comercial aplicavel ausente por produto: descricoes/meta description dos seis itens listados acima; ingredientes para cosmeticos com metafield vazio; beneficios, modo de uso, indicacoes e especificacoes ou a declaracao de nao aplicabilidade por campo/produto.
3. Confirmar e-mail e WhatsApp oficiais/monitorados e aprovar destinos de contato. Resolver placeholders e campos incompletos das politicas com orientacao juridica/comercial da responsavel.
4. Confirmar valor minimo e regioes do frete e validar a mensagem de R$ 200 com a regra efetiva de frete/Yampi. Confirmar prazos de postagem/entrega, reembolso e devolucao sem alterar unilateralmente as condicoes.
5. Resolver a dependencia fotografica da Sprint 03: os URLs publicos de Calendula e Germe de Trigo entregaram bytes identicos. Carol deve identificar qual imagem pertence a cada produto ou fornecer as duas fotos corretas; nenhuma foto de outro produto foi atribuida.

**Melhorias opcionais**

- Escolher se as sugestoes do carrinho devem aparecer em mobile (o padrao permanece oculto).
- Revisar a curadoria de ate quatro produtos sugeridos e a imagem mobile de Rastreamento no Theme Editor, caso queira substituir os fallbacks atuais.

### Pendencias de homologacao

Associar administrativamente as paginas Quem somos e Rastreamento aos templates preparados, inspecionar menus, logotipo, sugestoes e fontes dinamicas no Theme Editor e conferir que campos vazios usam fallbacks corretos. Homologar produto, politicas, rastreio, carrinho vazio e responsividade 320-1440 px no tema nao publicado Shopify. Estas associacoes exigem acesso autenticado e nao foram feitas localmente. Repetir tambem os gates comerciais pendentes nas Sprints 01-03 antes de qualquer decisao de publicacao.

## Sprint 05 — Performance, SEO e testes

- Otimizar imagens e carregamento responsivo sem alterar direção de arte (MS-16).
- Validar metadados, indexação, hierarquia editorial e textos secundários (MS-19).
- Atualizar testes para as rotas e interações vigentes; separar falhas de testes obsoletos de defeitos reais (MS-17).
- Revisar erros herdados de Theme Check e dependências comerciais sem remover integrações às cegas (MS-18).
- Saída: testes proporcionais aprovados e exceções técnicas registradas.

### MS-16 — Concluído no escopo local

- A Hero seleciona a versão desktop ou mobile por mídia no `picture`, mantendo os blocos do Theme Editor e evitando baixar as fotografias da versão oculta. O primeiro slide visível mantém prioridade alta. O fundo decorativo deixa de disputar prioridade alta e não é solicitado no mobile. A transição de rocha já está oculta pelo CSS em todos os tamanhos e passou a usar carregamento tardio. O snippet e os arquivos da transição foram preservados.
- Os slides secundários mantêm lazy loading e prioridade baixa. O carrossel continua preparando o próximo slide e decodificando a foto antes da transição. Em cache frio, o Chrome ainda pode buscar slides vizinhos pela proximidade do viewport. GSAP, enquadramentos, foco, overlays e tempos do carrossel foram preservados.
- Foram adicionados WebP sem perdas para quatro fotografias, com PNG como fallback, e uma versão de 1200 px da foto principal desktop para telas intermediárias. As quatro conversões em resolução original tiveram os pixels RGBA comparados com os PNGs. Os originais continuam disponíveis. Imagens configuradas na Shopify mantêm `image_url` e `image_tag`, com candidatos adicionais para a imagem mobile da segunda seção. A negociação de formato fica a cargo do CDN. A resposta AVIF/WebP para uploads e o comportamento real do CDN dependem do rascunho.
- O peso dos arquivos convertidos caiu de 2.160.845 para 1.480.546 B na Hero desktop, de 1.866.937 para 1.248.912 B na segunda seção mobile, de 2.073.029 para 1.369.222 B na segunda seção desktop e de 2.134.791 para 1.415.806 B no fallback intermediário dessa seção. A variante de 1200 px da Hero tem 830.540 B. A compilação estática completa cresceu de 55,17 para 61,23 MiB por incluir originais e derivados.

**Comparação na prévia estática.** Cinco navegações com contexto novo por viewport e versão, no mesmo Chrome local, DPR 1, movimento reduzido, sem rolagem antes da coleta, rede local sem limitação artificial e requisições externas interrompidas. Medição da navegação e dos recursos concluídos até 1,2 s após o evento `load`. Os bytes de resposta são `encodedBodySize` e os transferidos são `transferSize`, com a estimativa do navegador para cabeçalhos. Tempos em mediana, incluindo a primeira execução de cada série. São medidas de laboratório no localhost e não validam Core Web Vitals em produção.

| Viewport | Resposta, bytes antes → depois | Transferência, bytes antes → depois | Requisições com transferência | LCP | Evento load |
| --- | ---: | ---: | ---: | ---: | ---: |
| 390 × 844 | 5.280.942 → 1.913.537 | 5.289.942 → 1.921.637 (−63,7%) | 30 → 27 | 96 → 80 ms | 97,4 → 75,4 ms |
| 1440 × 900 | 7.100.466 → 3.892.546 | 7.109.166 → 3.900.646 (−45,1%) | 29 → 27 | 148 → 124 ms | 105,5 → 82,4 ms |

No mobile, deixaram de ser baixados o retrato desktop de 2,16 MB, o fundo de 339 kB e a transição de 252 kB. No desktop, deixaram de ser baixados o retrato mobile de 880 kB e a transição de 946 kB. As séries de LCP variaram entre 88–748 ms e 80–728 ms no mobile e entre 132–344 ms e 108–332 ms no desktop, respectivamente antes e depois.

**Comparação visual.** Hero e segunda seção comparadas em 390 × 844 e 1440 × 900. Hero mobile e segunda seção nas duas larguras coincidiram pixel a pixel. Na Hero desktop houve 53 pixels com diferença máxima de um nível por canal RGB, sem diferença nas dimensões da captura. A suíte Home 2 conferiu também fluxo editorial, os quatro benefícios, rodapé, controles e troca de versão no breakpoint. [Capturas e medições brutas](audit-results/sprint05/comparacao/)

### MS-17 — Concluído no escopo local

- O baseline dirigido registrou 6/6 na suíte integrada, 13/16 em Catálogo, 0/4 em Home 2 e 0/12 em Carrinho visual. As expectativas desatualizadas incluíam cabeçalho mobile com pelo menos 52 px, links nas rotas antigas e carrinho preenchido por uma fixture estática sem sessão. Os contratos atuais verificam cabeçalho de 42/53 px, navegação e foco, rotas da prévia compilada, sugestões, seleção de variante, quantidades, totais, remoção e persistência. As specs históricas `local.spec.cjs` e `integrated-navigation.spec.cjs`, fora das configurações em uso, foram preservadas como registro das rotas e contratos antigos. Os fluxos vigentes foram exercitados nas suítes ativas.
- A suíte principal cobre Home → Sabonetes → Produto → Carrinho, Catálogo → Filtros → Produto, Busca → Resultados → Produto → Carrinho, navegação e rastreamento em desktop e mobile. A prévia de carrinho cobre vazio → sugestões → item adicionado, limite responsivo das sugestões, edição, remoção e o checkout desabilitado na demonstração. A integração simulada exerce o formulário de produto, requisição de variante e quantidade, carrinho resultante e redirecionamento Yampi interceptado, incluindo cenários existentes de estoque, erros, nota, descontos, concorrência e recuperação.
- A busca local por sugestão navega primeiro para resultados filtrados. A busca nativa renderizada com LiquidJS foi exercitada separadamente. O carrinho estático usa `localStorage`. Os testes de integração executam JS real do tema com HTML, estoque, API de carrinho e endpoints comerciais simulados. Os casos Shopify permanecem separados.

| Comando ou verificação | Resultado local |
| --- | --- |
| `npm run preview:build` | Concluído, 142 arquivos e 0 referências locais ausentes |
| `npm run test:unit` | 16/16, incluindo 4 casos Dawn que o script antes não executava |
| `npm run test:e2e` | 8/8 em 390 e 1440 px |
| `npm run test:catalog-refinement` | 16/16 em 375, 390, 430 e 1440 px |
| `npx playwright test -c tests/home2-playwright.config.cjs` | 8/8 em 375, 390, 430 e 1440 px |
| `npx playwright test -c tests/cart-playwright.config.cjs` | 12/12 em 375, 390, 430 e 1440 px |
| `node --test tests/product-integration.test.cjs tests/cart-checkout.test.cjs tests/sprint03-interface.test.cjs` | 24/24, sendo 8 de produto, 12 de carrinho/Yampi e 4 de interface |
| LiquidJS dirigido | GTIN com zero inicial, perfis da Organization e fontes da Hero com fallback, uploads e configuração legada verificados |
| `git diff --check` | Passou |

**Shopify.** `npm run test:shopify` ignorou os seis casos por ausência de `SHOPIFY_DRAFT_URL`. São catálogo, busca preditiva, resultados de busca, produto/variantes, carrinho vazio/rastreamento e carrinho descartável. O seletor de rastreamento foi atualizado para o CTA vigente. O cenário de carrinho via API continua dependente de autorização e variante de teste. Checkout Yampi real requer validação controlada separada.

### MS-18 — Revisado localmente, com exceções

O comando `npm run test:theme` passou de **4 erros e 40 avisos** para **4 erros e 33 avisos** e mantém saída 1. Foram corrigidos os sete avisos seguros de inicialização do acumulador de esquemas de cor (2), atributos de bloco do anúncio (2), nomes de variáveis (2) e captura sem uso em busca (1). [Baseline](audit-results/sprint05/theme-check-antes.json) · [Resultado final](audit-results/sprint05/theme-check-depois.json)

| Remanescente | Impacto e dependência |
| --- | --- |
| 3 erros `ParserBlockingScript` e 6 avisos `RemoteAsset` em Yampi/Mercado Pago | Impacto potencial no carregamento e no checkout. Alterações de origem ou execução dependem de fornecedores e de validação dos ramos no rascunho. |
| 1 erro `ContentForHeaderModification` e 7 avisos `VariableName` no template alternativo WhatsApp | Dependência do contrato com o app e do conteúdo gerado pela Shopify. Confirmar uso, parâmetros e campos retornados com o fornecedor. |
| 8 avisos `AssetPreload` e 5 de fontes descontinuadas | Performance, cache e identidade visual. Homologar fontes e preloads com os dados administrativos e o CDN reais. |
| 2 avisos `DeprecatedTag` no include Yampi | Compatibilidade futura. Validar escopo e comportamento da integração antes de migrar. |
| 3 avisos `OrphanedSnippet`, 1 `LiquidComplexity` e 1 `UndefinedObject` | Manutenção. Os snippets continuam disponíveis. A complexidade está em filtros. O aviso de objeto aponta para `offset: continue` no loop nativo de recomendações de produto. |

### MS-19 — Concluído no escopo local

- Localizados “Collections” e “Share” nos dois valores padrão afetados, com seus IDs preservados. A Home tem o título editorial da Hero como H1. A marca mantém o link de início no cabeçalho. Os títulos das páginas continuam dinâmicos, com escape, fallback de marca e paginação pelo locale. Canonical e links internos continuam baseados nas rotas existentes. Open Graph usa HTTPS para a imagem; a Hero aproveita o alt do upload quando o bloco não tem alt próprio.
- Os dados estruturados existentes mantêm as fontes Shopify. GTIN passa a ser serializado como texto, conservando zeros à esquerda. Organization e WebSite usam a raiz da loja; Organization filtra perfis vazios. Article referencia o canonical. O destino editorial do blog vazio e seu título público dependem do cadastro da loja. O heading do blog continua lendo `blog.title`. Nenhuma descrição comercial, fórmula ou ingrediente foi acrescentado.

### Arquivos alterados na Sprint 05

- Imagens novas em `assets/`: `manz-hero-slide-01-retrato-tres-mulheres.webp`, `manz-hero-slide-01-retrato-tres-mulheres-1200.webp`, `manz-more-home2-mobile-final.webp`, `manz-more-home-web-plate.webp` e `manz-more-plate-v1.webp`. A conversão e a comparação usaram Pillow em diretório temporário, sem alteração das dependências do repositório.
- Tema: `assets/manz-hero-v2.css`; `layout/{theme,password}.liquid`; `sections/{announcement-bar,header,main-article,main-list-collections,main-product,main-search,manz-hero-v2,manz-more-than-skincare}.liquid`; `snippets/{manz-global-header,manz-hero-carousel,manz-hero-carousel-fallback-image,manz-rock-transition,meta-tags}.liquid`; `templates/{list-collections,product}.json`.
- Prévia e testes: `local-preview/hero-v2/index.html`, `local-preview/cart/cart-preview.js` (remoção de listener duplicado), `local-preview/catalog/catalog.js` (singular na contagem), `scripts/build-static-preview.mjs`, `scripts/run-unit.cjs`, `tests/e2e/{integrated-site,catalog-refinement,home2-mobile-layout,cart-presentation}.spec.cjs`, `tests/cart-checkout.test.cjs` e `tests/shopify/draft.spec.cjs`. Relatório neste plano e evidências em `audit-results/sprint05/`.

As execuções do baseline regeneraram capturas nos diretórios históricos das suítes de Catálogo e Home 2. As capturas finais dessas suítes foram redirecionadas para `audit-results/sprint05/`.

### Pendências e riscos para homologação

Validar na prévia Shopify as imagens do catálogo real e da Hero no Theme Editor (inclusive uploads, fotos de fallback, viewport e GSAP), verificar CDN e formato negociado com cache frio e rede móvel e confirmar metatags, canonical, dados estruturados, blog e indexação com dados reais. Exercitar variantes disponíveis e sem estoque, limites, remoção, totais, nota, rastreamento e checkout Yampi em ambiente controlado. Preservar as configurações administrativas na comparação com o rascunho e tratar as dependências comerciais e editoriais já registradas. O tema no disco e a prévia estática foram verificados. A loja pública e o rascunho Shopify ficaram fora da execução desta sprint.

## Sprint 06 — Candidato e homologação Shopify

**12/12/2026 · READY FOR STAGING**. O responsável confirmou que o tema conectado **Manz Skin Shopify Preview** usa a branch `shopify-preview` e pode ser pré-visualizado. O escopo é fazer push para essa branch e iniciar homologação técnica no tema não publicado existente. Nenhuma nova publicação nem mudança no tema ativo está autorizada. O conteúdo comercial e as políticas seguem sob responsabilidade da cliente e não bloqueiam staging. MS-01 e MS-18 continuam como riscos técnicos de integração para homologação e produção. A sincronização da prévia ainda precisa ser confirmada após o push.

### Auditoria reconciliada

O estado indica o que ainda falta para fechar o apontamento original. As Sprints 01–05 acima contêm a evidência detalhada. Apenas MS-13 e MS-14 se encerram inteiramente na prévia estática.

| ID | Antes → evidência atual e condição para encerrar | Estado |
|---|---|---|
| MS-01 P0 | URL antiga, falhas silenciosas e limpeza → fila, nota, releitura, recuperação e retenção no código. Falta confirmar o contrato e o pedido no destino controlado. | Bloqueador técnico pendente |
| MS-02 P0 | Alecrim no título e tangerina nos ingredientes → cadastro continua sem comprovação de fórmula e rótulo. | Dependente da cliente |
| MS-03 P0 | HEAD incompleto → RC fechado e verificado. Faltam comparação administrativa e prova do mesmo candidato no rascunho. | Resolvido localmente, aguardando homologação |
| MS-04 P1 | Sugestão travava → formulário, spinner, erro e recarga simulados. Repetir com estoque e remoção via AJAX. | Resolvido localmente, aguardando homologação |
| MS-05 P1 | Fotos bloqueadas ou idênticas → prioridade e fallback corrigidos. Identificar calêndula e germe de trigo. | Dependente da cliente |
| MS-06 P1 | Seis fichas incompletas e dez painéis vazios → vazios ocultos. Faltam textos e campos aplicáveis. | Dependente da cliente |
| MS-07 P1 | Políticas incompletas, canais e frete divergentes → destinos configuráveis. Aprovar textos, contatos e regra efetiva. | Dependente da cliente |
| MS-08 P1 | Contraste e sobreposição → fundos, foco e espaço do cabeçalho conferidos localmente. Validar com menus reais. | Resolvido localmente, aguardando homologação |
| MS-09 P1 | Âncora ausente e Quick Add indevido → grade e “Ver produto” nos dois templates. Confirmar coleção atribuída. | Resolvido localmente, aguardando homologação |
| MS-10 P1 | Produto e busca divergentes → composição Dawn e busca nativa preparadas. Conferir mídia, preços e resultados Shopify. | Resolvido localmente, aguardando homologação |
| MS-11 P1 | Páginas genéricas e políticas sem cobertura → CSS nativo e templates disponíveis. Vínculos reais e rotas normais permanecem sem prova. | Resolvido localmente, aguardando homologação |
| MS-12 P1 | Seção desativada → 404 reativado. Validar resposta HTTP e recuperação na loja. | Resolvido localmente, aguardando homologação |
| MS-13 P2 | Script 404 e colisão em Quem somos → URL versionada e navegação local verificadas. | Resolvido |
| MS-14 P2 | Dados repetidos e checkout inerte → prévia identificada, mídias, variante e nota corrigidas, compra desativada. | Resolvido |
| MS-15 P2 | Menu, marca, sugestões e imagem fixos → controles adicionados. Conferir editor, menus, conta e acesso às políticas em Sabonetes. | Resolvido localmente, aguardando homologação |
| MS-16 P2 | Imagens ocultas baixadas → redução medida na Sprint 05. Medir CDN e aparelhos reais. | Resolvido localmente, aguardando homologação |
| MS-17 P2 | Testes obsoletos → 84 locais verdes e seletores de produto revistos nesta sprint. Seis casos remotos pendentes. | Resolvido localmente, aguardando homologação |
| MS-18 P2 | Mercado Pago e WhatsApp → quatro erros herdados. Fornecedores devem confirmar compatibilidade ou permitir exceção testada e aceita. | Bloqueador técnico pendente |
| MS-19 P3 | Rótulos em inglês e H1 duplicado → localização e hierarquia corrigidas. Resta decidir título/destino do blog vazio. | Melhoria opcional |

### Integridade e escopo do RC

Branch `shopify-preview`, base `4c503e5`, upstream `origin/shopify-preview`. `git fetch origin` concluiu sem erro e encontrou 0/0 commits divergentes. O remote não apresentou commits novos desde a base. `config/settings_data.json`, `sections/header-group.json` e `sections/footer-group.json` não têm alterações locais. As alterações de templates serão sincronizadas junto com o código após revisar o stage. Antes do push, repetir fetch, comparação e revisão por possível commit da integração Shopify.

- [Inventário por caminho, estado Git e inclusão](audit-results/sprint06/inventory.csv) · [Manifesto com tamanho e SHA-256 de cada arquivo](audit-results/sprint06/manifest.csv) · [ZIP local de comparação](audit-results/sprint06/Manz-Skin-RC06-local.zip). Os artefatos estão em diretório ignorado pelo Git. Preservar junto ao plano. O ZIP contém o estado administrativo **local** e ainda precisa de reconciliação.
- **429 arquivos**, 64.182.825 bytes descompactados, 59.391.019 no ZIP. São 194 assets, 85 snippets, 67 sections, 52 locales, 27 templates (25 JSON e 2 Liquid), 2 layouts e 2 arquivos de config. `shopify theme package --path <cópia-isolada> --no-input` seguido de leitura do ZIP e comparação com disco e manifesto, 429/429 hashes iguais. SHA-256 do ZIP `b893a5578a0e5c6cbc6524fcff250a79bd9060e141e5611bf35868f15fe7a594`.
- Incluídos 15 não rastreados referenciados. Snippets `manz-global-header`, `manz-cart-recommendations`, `manz-order-tracking-notes`, CSS `manz-product.css`, PNGs `manz-cart-trio-background` e `manz-tracking-mobile-portrait`, quatro JPGs `manz-soap-photo-*` e os cinco WebP relacionados na Sprint 05. Os dois snippets já excluídos `manz-catalog-header` e `manz-catalog-navigation` não têm chamadas locais remanescentes. Não propagar exclusões ao Dev.
- Mantidos no disco e fora do ZIP os outros 45 assets não rastreados (36.552.303 bytes sem referência identificada em Liquid, JSON, CSS, JS ou SVG). Reavaliar nomes e usos dinâmicos no remoto antes de fechar a mescla. Fora também `templates/policy.json` conforme `.shopifyignore`, Git, documentação, scripts, testes, npm, prévias, logs, capturas, relatórios e exportações. Não usar a raiz como origem de envio.
- Verificação local por caminho exato de chamadas Liquid, grupos, seções AJAX, templates e sufixos, URLs CSS, arquivos editoriais e derivados móveis da Hero. 81 JSON/JSONC e 56 schemas de seção lidos, ordens, IDs, tipos e settings de blocos conferidos. 123/123 imagens da árvore de origem decodificadas no Chrome. Nenhuma dependência local faltante identificada. Apps, uploads, menus, dados dinâmicos e aceitação da Shopify permanecem fora dessa prova.

**Revisão do diff**. `git diff --check` e `git diff --cached --check` passaram, com alertas de normalização LF/CRLF no trabalho local. Não houve remoção de IDs de settings nos schemas comparados. `settings_data.json`, `header-group.json` e `footer-group.json` coincidem com HEAD. `settings_schema.json` acrescenta os três campos de contato. Revisados fila e chave de linha, nota, botões, sugestões, respostas de variante/retirada, limites, galeria, cards, busca, navegação e inclusão Yampi. Nenhuma outra alteração acidental confirmada. Não presumir aprovação para os seguintes deltas administrativos.

| Arquivos | Comparar antes de mesclar |
|---|---|
| `templates/collection.json`, `collection.catalogo.json`, `collection.sabonetes.json` | Flags de foto e grade, inclusive ausência de `soap_photo_1…8` na grade de Sabonetes do padrão e de `7…8` no alternativo em relação ao HEAD. Preservar seleções, IDs, ordem e imagens remotas. Verificar uma única grade visível em cada rota. |
| `templates/product.json` | Quatro novos acordeões, ordem, fontes, rótulo, recorte, miniaturas, espaçamento e modo editorial. Preservar blocos de apps, ingredientes e configuração comercial. |
| `templates/404.json`, `list-collections.json`, `page.rastreamento.json` | Reativação do 404, título localizado e introdução alterada de rastreio. Conferir texto e destinos da cliente. |

### Validação final local

Mesmas suítes ativas da Sprint 05, em cópia isolada com Node 24.16.0 e Chrome. A porta 8001 já estava em uso pela prévia. Os 142 arquivos servidos foram comparados byte a byte com o build. [Saídas da Sprint 06](audit-results/sprint06/).

| Comando | Resultado |
|---|---|
| `npm run preview:build` | 142 arquivos, 120 assets de origem, 61,23 MiB, zero faltantes |
| `npm run test:unit` | 16/16 |
| `node --test tests/product-integration.test.cjs tests/cart-checkout.test.cjs tests/sprint03-interface.test.cjs` | 24/24 simulados, sendo 8 + 12 + 4 |
| `npm run test:e2e`, `npm run test:catalog-refinement`, `npm run test:home2`, `npx playwright test -c tests/cart-playwright.config.cjs` | 8/8, 16/16, 8/8 e 12/12 |
| `npm run test:theme` e `shopify theme check --path <tema> --output json` | Saída 1, 4 erros e 33 avisos. Mesmos arquivos, regras, linhas e mensagens da Sprint 05 na raiz, cópia limpa e [RC](audit-results/sprint06/rc-check.json). |
| `npm run test:shopify -- --output=test-results-final` | 6 ignorados, 0 executados, sem `SHOPIFY_DRAFT_URL` |

**84/84 locais**, sem regressão frente à Sprint 05. A auditoria apontava 16 unitários verdes e 17/40 E2E verdes em configurações anteriores. A cobertura vigente mudou. Theme Check manteve os 3 erros de scripts Yampi/Mercado Pago e 1 de WhatsApp, com 7 avisos a menos que na auditoria. Desconsideradas execuções intermediárias que leram cópias aninhadas ou relatório UTF-16. Validado novamente com artefatos isolados e JSON UTF-8. Mantidas as medições anteriores de transferência da Home, −63,7% mobile e −45,1% desktop em localhost, sem nova medição de campo.

Dois riscos novos motivaram testes dirigidos fora da contagem. Em `tests/shopify/draft.spec.cjs`, o primeiro título do cartão ficava oculto e o seletor de produto encontrava dois elementos. O caso agora usa “Ver produto” visível e delimita a seção principal. Percurso aprovado com LiquidJS e Chrome interceptado. Em `snippets/manz-order-tracking-notes.liquid`, configurar só o número mantinha o WhatsApp antigo. Corrigido o link direto nesse caso, preservando o padrão sem configuração. LiquidJS passou nos seis casos de desktop e mobile com campos vazios, número isolado e número com mensagem. São as únicas edições funcionais desta sprint. Nenhuma configuração administrativa alterada.

### Homologação Shopify pelo GitHub conectado

O responsável confirmou que o tema não publicado **Manz Skin Shopify Preview** já está conectado à integração Shopify/GitHub e pode ser aberto por **Pré-visualizar**. O destino é a branch conectada existente. Não criar tema nem executar Shopify CLI ou ZIP. A integração acompanha commits e alterações administrativas nessa branch. A Shopify documenta sincronização bidirecional, suporte à estrutura padrão do tema e ignora diretórios fora dela. [Documentação da integração](https://shopify.dev/docs/storefronts/themes/tools/github).

- Pré-condições verificadas antes dos commits: branch `shopify-preview`, remote `origin`, upstream `origin/shopify-preview`, `git fetch origin` sem erro e divergência 0/0. `settings_data.json`, `header-group.json` e `footer-group.json` não têm alterações locais.
- Push apenas com branch/upstream corretos, sem commits novos no remoto e sem alterações administrativas remotas pendentes. Se o Theme Editor gerar commit, fazer fetch, integrar preservando dados da cliente, comparar novamente config, grupos e templates. Fast-forward apenas, sem force push.
- Após push, conferir cartão do tema, branch, commit sincronizado e logs da integração. Abrir **Pré-visualizar** e confirmar a barra de tema não publicado. Não publicar.
- A integração GitHub ignora `.shopifyignore`. `templates/policy.json` é um arquivo legado já rastreado na branch. Este release não o altera nem remove. `.gitignore` exclui logs, ZIPs e capturas. Não incluir dependências locais, credenciais, relatórios nem builds.
- Manter `local-preview/`, `scripts/` e `tests/` no repositório para preservar os recursos das sprints. Essas pastas ficam fora da estrutura de tema e não são sincronizadas como código Shopify.
- Se houver divergência em configurações administrativas, templates, seleções, menus, conteúdo salvo ou identidade de destino, parar antes do push até conciliar. O conteúdo sob responsabilidade da cliente não bloqueia deploy em staging nem homologação técnica. Registrar as inconsistências para revisão antes de produção.

**Checklist do push**

- [ ] Imediatamente antes do push, conferir `git status --short --branch`, executar `git fetch origin` e `git rev-list --left-right --count HEAD...origin/shopify-preview`. Exigir branch correta e 0/0.
- [ ] `git diff --check`, conferir stage, ausência de credenciais e artefatos, capturas e mudanças não intencionais em `templates/policy.json`.
- [ ] Executar `git push origin shopify-preview`, sem força. Registrar hashes e confirmação remota.
- [ ] No cartão de **Manz Skin Shopify Preview**, conferir branch, commit, estado e logs. Abrir **Pré-visualizar** e confirmar a barra do tema não publicado.
- [ ] Configurar a URL com o `preview_theme_id` confirmado. Executar os seis testes Shopify. Inicialmente, pular o teste mutável do carrinho.
- [ ] Percorrer checklist técnico e visual abaixo em desktop e celular, registrar resultados e retestar falhas. Isolar Yampi antes de interagir com carrinho preenchido. Não concluir pedido nem efetuar pagamento.

O fluxo confirmado não exige criação de tema, CLI ou upload manual. Alterações no Theme Editor são administrativas e podem criar commits no mesmo branch.

### Checklist comercial e visual — todos os itens pendentes

Em cada caso registrar ID do tema, hash da versão, data, dispositivo, dados de teste, esperado, observado e captura sanitizada. Conferir a barra e o ID nas rotas Shopify. Executar com dados sintéticos e ambiente Yampi controlado. **Abrir um carrinho preenchido já pode enviar dados e redirecionar**. Isolar a integração antes dessa etapa. Parar antes de concluir pedido, emitir vale, pagar ou enviar mensagens.

- [ ] **Editor e páginas** — Pré-visualizar Home, logo, menu principal e submenus, rodapé, notas, recomendações, contatos, Hero, metafields e imagem mobile. Alternar configurações na cópia autorizada, verificar recarga de seção e fallbacks. Conferir conta, links de atendimento e políticas inclusive em Sabonetes, onde o rodapé pode estar oculto. Comparar rótulos de e-mail/número com os destinos clicáveis, inclusive texto livre do rodapé.
- [ ] **Vínculos** — Verificar `/pages/quem-somos-nos` → `page.quem-somos`, `/pages/rastreamento-de-pedidos` → `page.rastreamento` e coleção `body`. Conferir as rotas normais sem forçar `?view=`, CTA externo e ausência de texto sobreposto. A [Shopify limita a atribuição aos templates do tema ativo](https://help.shopify.com/en/manual/online-store/themes/theme-structure/templates). Se faltar um sufixo, ensaiar no editor e planejar disponibilização compatível com autorização própria. Manter o vínculo pendente até comprovar a rota real. Atribuições administrativas podem afetar a loja pública.
- [ ] **Conteúdo e políticas** — Validar com Carol os cinco grupos de pendências da Sprint 04, incluindo fórmula, duas fotos, seis fichas e ingredientes aplicáveis. Abrir privacidade, frete, devoluções e termos em `/policies/*`. Exigir conteúdo aprovado, sem placeholders, contatos divergentes, segundo main ou rolagem horizontal. Conferir HTTP 404 e retorno ao catálogo, H1, canonical, Open Graph, JSON-LD, indexação esperada e blog.
- [ ] **Navegação** — Home → Sabonetes → grade → seis CTAs e catálogo → produto. Validar `?view=catalogo`, filtros e limpeza, preço e título nas duas direções, paginação se houver volume, histórico e recarga. Buscar “sabonete”, termo com acento e termo sem resultados por sugestão e Enter. Exigir resultados correspondentes, links corretos, foco recuperado e nenhum erro de seção AJAX.
- [ ] **Produtos e estoque** — Reconciliar catálogo atual com referência de 14 produtos e 22 variantes, quatro cores da faixa e seis valores do vale. Validar URL de variante, troca rápida, preço, comparativo, disponibilidade, imagem ativa, miniaturas, swipe e produtos com uma ou várias mídias. Testar disponível, esgotado, mínimo, incremento, limite e excesso. Exigir variante correta e erro recuperável sem adição indevida.
- [ ] **Carrinho** — Começar vazio, adicionar sugestão, conferir opção única, “Escolher opções”, indisponibilidade e falha de estoque. Testar acima e abaixo de 990 px conforme configuração. Esvaziar por AJAX e repetir. Adicionar duas linhas, alterar quantidade por botões e digitação, remover a primeira durante outra edição, recarregar e comparar chaves, itens, descontos, contador e totais em centavos com a API.
- [ ] **Instruções e checkout** — Editar e apagar nota com acentos e quebra de linha, clicar imediatamente após mudar quantidade e remover item. Comparar tela, última resposta Shopify, payload e resumo Yampi em produto, IDs, propriedades, variante, quantidade, nota e moeda. Exigir uma navegação por ação e ausência de itens removidos. Testar duplo clique, segunda aba, falha de gravação, timeout, 503, resposta inativa e destino inválido em ambiente controlado. Sem redirecionamento incorreto, perda, duplicidade ou carregamento preso. Repetir após recuperação.
- [ ] **Yampi e Mercado Pago** — Obter confirmação do fornecedor para domínio da prévia, contrato de `cart_payload`, tipos de `active` e `skip_cart`, validade de `checkout_direct_url`, notas, descontos, vale e política de limpeza. Verificar se as duas leituras de `cart.json` permanecem equivalentes, pois o código compara a serialização inteira. Testar `skip_cart=false` com edição e clique, e `true` com salto automático. Voltar, cancelar e recarregar nos dois modos, inclusive cache de navegação e fallback Android/Facebook se aplicável. Exigir retenção antes da compra, sem loop de retorno. Não inferir limpeza pós-compra.
- [ ] **Botões e apps** — No disco, carrinho em página, nota e busca preditiva ativas, checkout dinâmico de produto desligado e acelerados retirados do rodapé de carrinho. Conferir configurações reais, clique, teclado, Home, produto, sugestões, links legados e jQuery. Se disponíveis, testar drawer, notificação (submit nativo `name="checkout"`), botões acelerados e apps. Bloquear qualquer caminho que contorne a integração aprovada. Validar os três ramos de Mercado Pago e, com o fornecedor, necessidade e campos públicos do WhatsApp alternativo.
- [ ] **Valores** — Comparar preços por linha, descontos automáticos, cupom válido e inválido, subtotal, frete e total final. Usar CEPs controlados dentro e fora das regiões e valores abaixo, iguais e acima de R$ 200, conforme regra confirmada, inclusive após desconto. Testar venda do vale sozinho e com item físico, valor selecionado, destinatário quando aplicável e resgate apenas com instrumento de teste autorizado. Documentar suporte e restrições antes de oferecer o fluxo.
- [ ] **Dispositivos e desempenho** — Desktop, iPhone/Safari e Android/Chrome, 320–1440 px incluindo 989/990 e 1023/1024. Conferir teclado, toque, contraste, rolagem, menus, carrossel e ausência de cortes. Em cinco cargas frias equivalentes por viewport e versão, medir bytes, requisições, LCP e CLS, registrar rede, DPR, CDN, formatos, scripts e apps. Comparar medianas, evitar download da arte oculta e investigar pioras antes do aceite.

### Decisão, publicação e rollback

**Leandro** confirmou o tema existente conectado à branch e autorizou commits e push para staging. Qualquer publicação em produção continua fora desta autorização. **Carol** decide fórmula e rótulo, fotos, textos, canais, políticas, frete e aprovação comercial/visual antes da publicação. Curadoria, visibilidade mobile das sugestões e destino do blog são opcionais. **Fornecedores** confirmam o contrato técnico-comercial da Yampi e as exceções MS-18.

**Aprovação de produção** exige versão identificada e conferida por pull, zero diferenças administrativas sem aprovação, 84 locais verdes, seis casos Shopify aprovados, checklist aplicável com evidência real e aceite de Carol, nenhum P0/P1 aberto, zero divergências de pedido, novas falhas ou desvios de checkout. Exigir correção ou exceção explícita testada para os quatro erros e decisão sobre os avisos. Registrar motivo e responsável de qualquer caso inaplicável. Ausência de acesso ou de teste mantém o bloqueio.

**Publicação futura**. Com autorização própria, congelar a versão, repetir comparação com o ativo, guardar cópia recuperável e ID anterior, registrar vínculos e configurações externas, publicar pelo Admin exatamente o ID homologado e verificar imediatamente Home, páginas, busca, produto, carrinho e encaminhamento autorizado. Interromper se houver mudança após o aceite.

**Rollback**. Em perda de itens, divergência de variante/valor, desvio ou indisponibilidade de checkout, falha crítica de conteúdo ou de renderização, suspender a liberação. Com autorização de reversão, republicar o ID anterior preservado, conferir as rotas e o fluxo, guardar evidências e manter o RC para diagnóstico. Dados de produto, políticas, menus, atribuições e configurações de apps/Yampi são compartilhados e precisam de reversão separada e autorizada se tiverem mudado.

### Resultado do deploy para staging

- Commit de implementação e candidato RC: `5ca84aed54b9e561c2752c5fdef8ad287ba270f6`, mensagem `feat: complete Manz Skin sprints 00-06`.
- `git fetch origin` imediatamente antes do envio confirmou 1 commit à frente, zero atrás e nenhuma diferença em `config/settings_data.json`, `sections/header-group.json` ou `sections/footer-group.json`. Stage conferido em 150 arquivos; `git diff --cached --check` aprovado.
- `git push origin shopify-preview` concluiu com sucesso, sem force, de `4c503e5` a `5ca84ae`. `git fetch origin` e `git ls-remote` confirmaram HEAD local e remoto no SHA completo acima, divergência 0/0.
- O commit leva 150 arquivos versionados. Inclui código e ferramentas das Sprints 00–06, 15 novos assets/snippets referenciados, documentação e testes. Não leva capturas, ZIPs, logs, relatórios, dependências locais ou credenciais. Os 45 assets não referenciados e o template legado de política foram preservados sem alterações locais; os assets continuam fora deste candidato.
- Nenhuma configuração administrativa ou conteúdo de produto/política foi alterado. As mudanças de templates e de código aguardam validação visual no tema conectado. O push para o GitHub foi confirmado. O resultado da sincronização Shopify e a prévia ainda precisam de conferência no cartão do tema **Manz Skin Shopify Preview**.
- **READY FOR STAGING**. Pendente: confirmar sincronização e barra de prévia, rodar seis testes Shopify e percorrer os casos técnicos. A fórmula do sabonete preto, fotos, descrições, ingredientes, políticas, frete e contatos seguem registrados para a cliente antes da publicação, sem bloquear staging. MS-01 e MS-18 são os riscos técnicos remanescentes para integração e produção. A publicação continua proibida neste escopo.
