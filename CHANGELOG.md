# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

## [Não lançado]

## [1.12.2] - 2026-12-28

### Alterado

- **Início da fase 1-1 na primeira entrada:** a fase agora começa em silêncio durante a entrada do professor e todo o diálogo inicial; a música de fundo da fase inicia automaticamente 500 ms após a queda da framboesa surpresa, entrando direto sem fade-in. Nas entradas seguintes, a trilha continua começando normalmente.

## [1.12.1] - 2026-12-28

### Corrigido

- **Joystick no Mapa dos mundos e ponta a ponta:** corrigida a leitura do controle no Mapa dos mundos (passando a usar a Web Gamepad API diretamente como nas fases) e adicionada compatibilidade completa com joystick desde a primeira pré-tela (**▶ JOGAR**), na Tela de Start (evitando pular a abertura ao manter o botão pressionado) e na janela de **Créditos e Licenças** (rolagem pelo D-pad/analógico e fechamento por `A`/`B`/`Start`).
- **Botão Start na pausa:** corrigido o abre-e-fecha duplo ao pressionar **Start** no controle para abrir o menu de pausa, preservando o estado físico dos botões pressionados ao limpar a fila de entrada.

## [1.12.0] - 2026-12-28

### Adicionado

- **Tela inicial com logo animada do Urdume:** a tela de carregamento agora exibe a logo 3D do Urdume girando suavemente (24 fps) com a assinatura centralizada **FEITO COM / URDUME**, mantendo a barra de progresso na parte inferior e substituindo-a pelo botão **▶ JOGAR** ao concluir.
- **Novos efeitos sonoros de checkpoint e itens especiais:** adicionados `item-bandeira-fase.mp3` (ativação da bandeira de meio de fase) e `item-pendrive.mp3` (coleta dos pendrives em todas as fases e da framboesa surpresa na `1-1`), nivelados automaticamente e incluídos no cache offline.
- **Enquadramento da estrela final em fases sem chefão:** ao se aproximar do fim de uma fase sem chefão, o movimento horizontal do professor pausa (deixando-o pousar verticalmente caso esteja saltando), a câmera centraliza enquadrando o professor e a estrela enquanto ela surge e, em seguida, devolve o controle para coletá-la.
- **Diálogo inicial no Mapa dos mundos:** adicionada fala única ao sair da Casa do Professor pela primeira vez no mapa.
- **Padrão global dos balões de diálogo:** todo balão de fala agora cresce dinamicamente em largura e altura conforme as letras surgem com o som 8-bits, mantém a pontinha apontando para a cabeça do personagem falante em cenas em 3ª pessoa, aparece sem pontinha no quarto inferior da tela do jogo em cenas em 1ª pessoa (como o zoom do computador na Fase 0) e avança com qualquer tecla ou botão do jogo — incluindo direcionais, botão de ação, botão secundário, clique ou toque (exceto pausa).
- **Acúmulo de até 30 teclas de teclado:** cada teclado capturado agora soma `+10` teclas à munição atual (acumulando até o máximo de `30` teclas entre fases, continuando a ser zerado ao perder vida).

### Alterado

- **Cache offline `1.12.0`:** atualizada a versão do cache PWA (`1.12.0`) para incluir a logo animada e os novos efeitos sonoros no modo offline.

### Corrigido

- **Fase 0 — sofá e zoom-out do computador:** ao levantar do sofá, o professor agora emite o som de pulo padrão e já aparece em pé no chão sem animação de pulo extra; ao encerrar o diálogo no computador ou logo após o zoom-out com o botão de ação, a entrada é limpa com guarda de interação para impedir reentrada automática na cena do computador.

## [1.11.0] - 2026-12-28

### Adicionado

- **Novos efeitos sonoros de reação, itens, blocos e inimigos:** adicionados `guanabara-surpresa.mp3` (exclamação `!` de susto do professor na queda da framboesa e na ponte quebrando), `item-codigo.mp3` (coleta de trechos `</>`), `item-cafe.mp3`, `item-cracha.mp3`, `item-teclado.mp3`, `item-impacto-bloco1.mp3` (blocos de itens/fixos), `item-impacto-bloco2.mp3` (blocos quebráveis) e `inimigo-morte.mp3` (acertos em inimigos e chefes por pulo, tiro ou bloco).
- **Áudio completo de fim de fase:** adicionado `item-estrela-surge.mp3` sincronizado (`180 ms` antes da animação visual) com fade-out suave da música da fase ao surgir a estrela, e a música de vitória `chorus-fim-fase.mp3` tocando imediatamente ao coletar a estrela em todas as fases.
- **Nivelamento automático de volume dos efeitos sonoros:** implementada normalização automática por RMS ativo com proteção anti-clipping (`SoundEngine`) aplicada a todos os efeitos atuais e futuros, com pré-decodificação global ao entrar no jogo.

### Alterado

- **Controles de teclado sem `Shift`:** `Z` e `X` passam a controlar corrida e disparo de tecla `;` (com `Shift` removido), evitando a ativação acidental das "Teclas de aderência" no Windows, com ajuda de controles atualizada na pausa e na HUD.
- **Otimização e cache offline `1.11.0`:** removidos metadados ID3 de todos os efeitos sonoros e atualizada a versão do cache offline (`1.11.0`) para baixar automaticamente os novos áudios.

## [1.10.0] - 2026-12-27

### Adicionado

- **Trilha sonora 8-bits na Tela de Start e som de queda de abertura:** adicionada pré-tela rápida de entrada (`▶ JOGAR`) que libera o áudio automaticamente, trilha `abertura.mp3` otimizada em loop na Tela de Start (pausando ao trocar de aba e cortando imediatamente ao iniciar) e efeito sonoro `guanabara-queda.mp3` sincronizado com a queda do professor, com crédito registrado na tela de Créditos.
- **Engine sonora unificada híbrida:** centralizado todo o áudio do jogo numa única engine (`SoundEngine`), combinando músicas em streaming leve (com continuidade entre cenas, fade, corte seco e pausa automática por foco) e efeitos sonoros em Web Audio API (`AudioBuffer` pré-decodificado com baixa latência, polifonia real, cooldown anti-estouro e fallback 8-bits), compartilhando um único `AudioContext` e o desbloqueio no modo silencioso em todo o jogo.
- **Trilha sonora temática da Fase 0 (Casa do Professor):** adicionada a trilha `fase0-casa.mp3` otimizada em loop na Casa do Professor com entrada e saída suaves (`fade-in`/`fade-out`), controle de volume ao vivo no menu de pausa e suporte offline.
- **Trilhas sonoras do Mapa dos mundos e do Mundo 1 (`1-1` e `1-2`):** adicionadas as trilhas `mapa.mp3`, `fase1-1.mp3` e `fase1-2.mp3` otimizadas em loop via `SoundEngine`, com entrada/saída suaves, ajuste de volume ao vivo no menu de pausa e suporte offline.
- **Atalhos rápidos de áudio no menu principal de pausa:** adicionados botões de presets em linha única (**Mudo**, **Baixo**, **Médio** e **Alto**) com ícones 8 bits para trilha sonora e efeitos sonoros diretamente na página principal da pausa, sincronizados com o ajuste fino em **Configurações → Áudio e Visual** (padrões calibrados em **Médio** 60% para música e **Alto** 100% para efeitos).
- **Som 8 bits nos diálogos:** adicionado efeito sonoro retrô em onda quadrada acompanhando o surgimento das letras nos balões de diálogo, respeitando o volume de efeitos sonoros.
- **Efeitos sonoros globais do Professor Guanabara:** integrados os 7 efeitos sonoros oficiais do personagem — queda na abertura, tropeço no chão durante as fases, dano por inimigo ou projétil, vida cheia ao descansar no sofá (junto com a animação dos corações), morte, pulo e disparo da tecla de teclado.

### Corrigido

- Garantido o aquecimento automático no carregamento offline em segundo plano dos novos efeitos sonoros globais do personagem e da trilha do mapa, com atualização da versão do cache offline (`1.10.0`) para renovação automática em dispositivos que já possuíam versões anteriores em cache.

## [1.9.0] - 2026-12-27

### Adicionado

- **Áudio em modo silencioso em dispositivos móveis:** músicas e efeitos sonoros agora tocam normalmente em celulares e tablets (incluindo Safari e PWA no iPhone/iPad) mesmo com a chave física lateral no modo silencioso, respeitando os volumes configurados no menu do jogo e pausando automaticamente ao trocar de aba ou bloquear a tela.
- **Versão atual no menu de pausa:** adicionada uma linha discreta no rodapé da página principal do menu de pausa exibindo a versão atual do jogo (`Versão vX.Y.Z`), atualizada automaticamente a cada nova versão publicada.

### Corrigido

- Corrigido o deslocamento vertical da área sensível dos botões de toque após girar o celular de retrato para paisagem e voltar para retrato, alinhando o painel de controles ao fluxo do layout em `100dvh` e zerando o deslocamento da viewport a cada rotação.
- Bloqueado o zoom acidental da tela ao jogar com dois dedos simultâneos em dispositivos móveis (incluindo gestos de pinça no Safari do iOS), preservando a rolagem com um dedo na tela de Créditos.
- Pré-carregadas e decodificadas na abertura do jogo as imagens da interação com o computador na Fase 0 (monitor, estúdio e spritesheet da aula), eliminando atrasos na primeira abertura do PC.
- Reposicionado o botão **Retomar** para o final da pilha de botões na página principal do menu de pausa, mantendo-o destacado e selecionado por padrão ao abrir.

## [1.8.0] - 2026-12-27

### Adicionado

- **Controles de toque ergonômicos:** agora é possível arrastar o polegar entre `◀` e `▶` sem levantar o dedo (sem zona morta no vão entre as setas), deslizar de **Correr (`⚡`)** para **Pular (`▲`)** mantendo a corrida ativa durante o salto e aproveitar áreas de toque invisíveis ampliadas (`+10 px`) ao redor de cada botão virtual.

### Alterado

- **Tela de Start com logo em segundo plano:** a logo do título agora fica atrás da camada de animação do professor e dos inimigos em todo tipo de tela, e a chamada de abertura em telas de toque foi ajustada para **"Toque na tela para continuar"**.

### Corrigido

- Corrigida a distorção dos personagens na Tela de Start em celulares deitados (paisagem), mantendo a proporção `320×180` pura.
- Corrigido o comportamento dos controles de toque no Safari do iPhone (iOS) após girar a tela de retrato para paisagem e voltar para retrato, com re-sincronização após o reflow do navegador, limpeza de ponteiros ativos e camada GPU dedicada.

## [1.7.0] - 2026-12-26

### Adicionado

- **Suporte livre a retrato (em pé) e paisagem (deitado) no celular:** todas as telas, fases, Mapa dos mundos, Fase 0 (incluindo o zoom no computador e os diálogos), Tela de Start e Canteiro de Obras agora funcionam nos dois modos sem bloqueio nem pausa por orientação; no modo em pé, o palco 16:9 fica na parte superior e os controles de toque na área escura inferior (estilo portátil), adaptando-se automaticamente ao girar o aparelho.
- **Nova opção Gigante para os botões de toque:** o menu **Controle** agora oferece quatro tamanhos (**Pequeno**, **Médio**, **Grande** e **Gigante**).
- **HUD unificada em 8 bits com botão de pausa integrado:** retrato, barras de vida e linhas de código, vidas, munição/café/combo, cronômetro, pontuação, pendrives e o botão de pausa único agora formam uma única barra padronizada em todo o jogo; no modo retrato, a HUD sai de cima da fase e se acomoda abaixo da tela do jogo (ou logo abaixo dos controles quando a altura estiver em **Alta**), deixando 100% da área de jogo livre.

### Alterado

- **Padrões mais confortáveis nos botões de toque:** o tamanho padrão dos botões virtuais passa a ser **Grande** (com altura padrão **Média**), com aplicação global e imediata em todas as cenas (incluindo o Mapa dos mundos).
- **Botão de pausa único e padronizado:** desenhado um único botão de pausa retrô em 8 bits (borda dourada e ícone `II` em SVG) integrado ao extremo direito da HUD (e no canto superior direito no Canteiro de Obras), eliminando botões duplicados no celular e diferenças visuais entre cenas.
- **Menus e diálogos refinados para telas pequenas:** menus de pausa sempre empilhados em coluna única mesmo em telas deitadas de baixa altura, tela de **Créditos e Licenças** com cabeçalho e rodapé fixos (Fechar + cadeado) e lista rolável compacta, janela do repositório no Canteiro de Obras posicionada na área inferior livre em retrato, remoção do rótulo duplicado no topo do Mapa dos mundos e setas direcionais do mapa ancoradas proporcionalmente ao personagem.
- **Tela de Start aprimorada em retrato e paisagem:** animação de corrida sempre posicionada abaixo da logo do título, com personagens ampliados no modo retrato e palco estendido de ponta a ponta sem barras laterais no modo paisagem.
- **Manifesto PWA com orientação livre:** alterado para `"orientation": "any"`, permitindo girar o aplicativo instalado livremente.

### Corrigido

- Corrigida a exibição e a gravação global das preferências de tamanho e altura dos botões de toque no menu **Controle** em dispositivos móveis, telas pequenas e emulação mobile do navegador em todas as cenas.
- Mantidos os controles de toque sempre visíveis e funcionais durante a interação com o computador (Fase 0), tanto em retrato quanto em paisagem.

## [1.6.0] - 2026-12-26

### Adicionado

- **Tela de Fase em Construção (Canteiro de Obras):** no modo desenvolvedor, as fases ainda sem mapa (`3-1`, `3-2`, `4-1` e `4-2`) abrem um cenário de canteiro de obras em fundo preto sob foco de luz, com o professor caminhando na área iluminada, falas temáticas por mundo, convite open source com link para o repositório no GitHub e bloco `>>>` central com brilho pulsante.
- **Minigame "Tamagotchi" (Corrida Infinita em LCD):** ao bater no bloco `>>>` do Canteiro de Obras, um Tamagotchi do Mundo Python sobe da parte inferior até o centro da tela (responsivo em qualquer resolução) com matriz LCD de pixels quadrados pretos (`36×20`), sprites próprios em baixa resolução (professor correndo/pulando, bugs, obstáculos baixos, altos e aéreos, linhas de código e placar numérico), controle de 1 botão (teclado, botão amarelo/toque e joystick) e recorde local salvo de forma independente sem alterar vidas, barra de vida ou pontuação da campanha.
- **Inversão imediata de direção no Mapa dos mundos:** ao pressionar a direção oposta enquanto o professor caminha ou nada entre dois pontos da trilha, ele inverte o sentido imediatamente a partir da posição atual.

### Alterado

- **Menu de pausa no Mapa dos mundos:** renomeada a opção para **Voltar ao Mapa** (com `M` maiúsculo) e mantida desabilitada enquanto o jogador já está no mapa.

### Corrigido

- Garantida a exibição correta do menu de pausa (`ESC`, `Start` ou botão `⏸`) tanto no Canteiro de Obras quanto durante o minigame Tamagotchi, sem travar a cena.

## [1.5.0] - 2026-12-26

### Adicionado

- **Modo offline instalável (PWA):** o jogo agora funciona 100% sem internet após o primeiro carregamento completo (com Service Worker versionado e atualização automática sem apagar o progresso salvo) e pode ser instalado na tela inicial do celular em modo paisagem.
- **Carregamento inicial enxuto e pré-carregamento em segundo plano:** a abertura inicial carrega apenas o essencial da Tela de Start e a imagem do Mapa dos mundos, enquanto as fases (Fase 0, Mundo 1 e Mundo 2) são baixadas em segundo plano durante a abertura, os diálogos, a cena do computador e a navegação no mapa, com priorização imediata caso o jogador entre direto em uma fase ainda não baixada.
- **Barra discreta de progresso e subtela Carregamento:** barra fina na borda inferior (`Preparando modo offline… XX%` → `Pronto para jogar offline ✓`) que some sozinha ao concluir, somada à nova subtela **Carregamento** dentro de **Configurações** na pausa, permitindo acompanhar o cache offline e usar **Apagar e Recarregar** com animação de esvaziamento e progresso real arquivo a arquivo.
- **Setas triangulares direcionais no Mapa dos mundos:** indicadores triangulares posicionados ao lado do personagem no mapa mostrando as direções disponíveis para avançar ou voltar.

### Alterado

- **Menu vertical de pausa compacto e sem rolagem:** tela de pausa reorganizada em lista vertical alinhada à esquerda (com símbolo `+` nos submenus), exibindo apenas opções aplicáveis à cena atual (**Retomar**, **Voltar ao mapa** no menu principal e submenus temáticos de **Configurações**, **Controles e Ajuda**, **Progresso** com confirmação e **Créditos**), com retorno por nível via `Esc`, `Backspace`, botão `B` do controle ou **← Voltar**.
- **Padronização visual em fundo preto puro:** fundo preto uniforme na Fase 0 (sem bordas), no Mapa dos mundos e na transição circular de íris, cronômetro unificado na janela da fase e melhor espaçamento entre a chamada de início e o rodapé na Tela de Start.

### Corrigido

- Pausados e ocultados corretamente balões de diálogo, animações e temporizadores sempre que o jogo entra em pausa.
- Desabilitada a opção **Voltar ao mapa** no menu de pausa enquanto a porta da Fase 0 ainda estiver bloqueada antes de usar o computador.
- Aprimorados os balões de diálogo 16 bits para manter distância fixa acima da cabeça do professor em qualquer resolução, com cauda apontando para a cabeça sem cobri-lo e sem traço contínuo na borda inferior.
- Corrigida a visibilidade de submenus ocultos (`[hidden]` com `display: flex`) no menu de pausa e a reinicialização da fila ao acionar **Apagar e Recarregar** o cache offline.

## [1.4.0] - 2026-12-26

### Adicionado

- **Tela inicial de abertura (Start):** nova tela de abertura com animação de perseguição dos inimigos atrás do professor Guanabara, texto de comando adaptado ao controle ativo (teclado, toque ou joystick), animação de queda de cara no chão com deslizamento e pulinho do inimigo nas costas antes da transição de íris suave. Em jogos já iniciados, a tela de abertura leva direto ao mapa posicionado na última fase liberada; em um jogo novo, inicia a introdução na Fase 0.
- **Introdução narrativa na Fase 0 (Casa do Professor):** ao começar um novo jogo, o professor aparece dormindo no sofá com entrada em fade-in, acorda com balão de diálogo 16 bits em tema escuro (avançável também pelas setas) e exibe falas em ciclo caso tente sair pela porta antes de usar o computador. A introdução completa ocorre uma única vez por jogo e é reiniciada ao escolher **"Zerar Tudo"** (que também retorna à tela de abertura).
- **Cena interativa do computador (YouTube travado):** ao interagir com o computador na Fase 0, uma animação suave de zoom entra na tela exibindo uma aula de Python no YouTube com o professor animado, seguida de cena de travamento com diálogos, fala de saída após o zoom out e falas em ciclo nas visitas seguintes ao computador.
- **Diálogo de primeira entrada na Fase 1-1:** fala introdutória exibida na primeira vez em que o jogador entra na fase `1-1`.
- **Tela de Game Over:** nova tela ao perder todas as vidas com opções para **Continuar** ou **Reiniciar**.
- **Efeito luminoso no checkpoint:** brilho temporário global atrás da bandeira de checkpoint ao ativar o ponto de retorno.

### Corrigido

- Alinhada a estrela final e seus raios luminosos à superfície real do chão atrás da camada de terreno, com altura ajustada também na fase `2-1`.
- Ajustada a ordem das camadas na tela de abertura (inimigos acima do professor) e no efeito de brilho do checkpoint (atrás da bandeira).
- Corrigida a exibição da dica de interação logo no início da Fase 0, a altura do balão de diálogo na tela do computador e a posição do professor diante da porta ao retornar do mapa para a Fase 0.
- Ajustado o tempo de fechamento da tela de abertura logo após a queda e removido o cumprimento vulcano na primeira entrada da fase `1-1`.

## [1.3.0] - 2026-12-26

### Adicionado

- **Fase 2-2 (Mundo 2 — Subaquática):** entrada jogável sobre abismo com grande cachoeira e pontes de madeira que rangem e quebram ao pisar, levando o professor a mergulhar na água sem morrer e iniciar o trecho subaquático caindo do topo da tela.
- **Física e visual subaquáticos:** movimento horizontal mais cadenciado com arrasto da água, queda mais lenta, nado subindo a cada aperto no botão de pulo, sprite animado do professor nadando em ciclo, camadas de fundo sem emenda (oceano, ruínas e corais) com animação suave de ondas e raios de luz, 4 tipos de plataformas de coral, blocos quebráveis/itens (com teclado escondido no primeiro bloco, disparos de teclas e crachá padrão), bandeira de checkpoint e 3 pendrives escondidos.
- **4 inimigos aquáticos e abismos com correnteza:** Caranguejo Rust no fundo (alternando patrulha e guarda de garras levantadas), Golfinho MySQL e Baleia Docker nadando e disparando bolhas translúcidas animadas, Gato GitHub com investida de tentáculos, e abismos escuros com fluxo descendente de água que puxa o jogador.
- **Chefão Laço Infinito (arena final da 2-2):** chegada cinematográfica com placas de bloqueio subindo do chão nas duas laterais, 4 plataformas na arena, alavanca submarina `break;` surgindo aleatoriamente em uma plataforma por vez (acionada pelo botão de ação) para pausar o giro em `∞` do Kraken e deixá-lo vulnerável a 3 pulos certos (+2.000 pontos), encerrando com a estrela subindo do chão com raios dourados e comemoração no cumprimento vulcano.

### Alterado

- **Chão da Fase 2-1:** atualizado o tileset de terreno do Mundo 2 com o novo visual de pedra com musgo da fase 2-2, alternando as 4 variações horizontais de pedra.
- **Menu de pausa global:** padronizado o comportamento em todos os momentos do jogo para que `ESC`, o botão equivalente no joystick (`Start`) ou o botão na tela sempre abram o menu de pausa padrão.
- **Morte subaquática:** ao perder uma vida debaixo d'água, o corpo do professor afunda desaparecendo enquanto o fantasminha sobe normalmente até o topo da tela.

## [1.2.0] - 2026-12-26

### Adicionado

- **Fase 2-1 (Mundo 2 — Cachoeiras e Pontes):** nova fase aquática jogável com 5 cachoeiras emolduradas dinâmicas (rolagem vertical contínua *seamless* em múltiplas velocidades, espuma dupla em contramovimento e descida até o fim da tela), pontes quebradas reais pisáveis nas margens, ilhotas rochosas posicionadas dentro das cachoeiras, montanhas de segundo plano em parallax e novo tileset de ruína antiga com musgo e entalhes.
- **Modo desenvolvedor:** botão de cadeado no canto inferior direito da janela de **Créditos** que alterna o modo desenvolvedor global (salvo no navegador e mantido após **"Zerar Tudo"**), destravando todas as fases do mapa para navegação e teste.
- **Créditos na Fase 0:** o menu de pausa da Casa do Professor agora também abre a janela de **Créditos** com o botão de cadeado.
- **Fase 1-2 e regras globais de jogabilidade:** fase `1-2` com chefe Erro de Sintaxe e degraus altos vencíveis por plataformas/blocos, ajuste do elenco da `1-1` (bugs e patos até a estrela), dano a inimigos em cima de blocos ao bater por baixo e patrulha segura em beiras.
- **Otimização por trechos em cenários animados:** *culling* horizontal por proximidade da câmera nas cachoeiras emolduradas e colunas d'água, ocultando e pausando a atualização de textura fora da tela.

### Corrigido

- Corrigido o reinício de fase ao perder todas as vidas ou clicar em **Reiniciar fase**: o jogo agora reinicia a mesma fase restaurando vidas e vida sem recarregar a página inteira desde a Fase 0.
- Corrigida a referência de tempo (`delta`) na atualização da camada de cachoeiras da fase `2-1`, eliminando a tela preta ao entrar na fase.
- Substituído o sprite ausente de inimigo na `2-1` pelo pato de borracha.

## [1.1.0] - 2026-12-25

### Adicionado

- **Fase 0 — Casa do Professor:** cômodo inicial fechado em tela única (sem rolagem e sem pendrives), com barra de vida visível no canto superior esquerdo e interação pelo botão de pulo (dica *"Aperte X para interagir"* adaptada ao controle no rodapé, reaparecendo após 30 s sem interação). Inclui sofá (deita, recarrega a vida gradativamente e solta corações animados ao chegar em 100%), abajour (alterna cenário aceso/apagado), porta (transição de íris para o mapa com pré-carregamento em segundo plano) e computador (reservado).
- **Novo mapa ilustrado dos 4 mundos (2 fases por mundo, 8 fases e 24 pendrives no total):** renderizado em alta resolução nativa (`WebP` 1600×900 em cache decodificado), com sprite animado do professor (andando, nadando na travessia `4 ↔ 5` e respirando nos nós), ícones de estado das fases (check verde, `!` amarelo e cadeado vermelho), menu de pausa navegável por teclado e controle, barra global de vida no canto superior esquerdo e transição circular de íris dinâmica centrada no personagem.
- **Trilha animada 8-bits no mapa:** na primeira saída da casa e na primeira conclusão de cada fase, pontos amarelos espaçados em perspectiva isométrica (contorno amarelo mais escuro) surgem animados sobre a trilha original até a fase seguinte, revelando a exclamação amarela no lugar do cadeado vermelho uma única vez por jogo.
- **Estado global do jogador:** vidas (4 iniciais), barra vermelha de vida (fundo vazio preto, sem recarga automática entre fases), barra azul de código (10 linhas = +1 vida), pontuação global acumulada, tiros de teclado, crachá (+15% de vida e proteção de 1 golpe), pendrives coletados por fase e itens especiais únicos (framboesa surpresa da fase `1-1` coletável uma única vez por jogo). Apenas o cronômetro (`300 s`) permanece local por fase.
- **Partículas de destruição de bloco:** impacto de baixo para cima com 4 pedaços reais (2×2) da textura do bloco e 14 fragmentos girando em arco, respeitando o modo de conforto visual.
- **Melhorias de jogabilidade e desempenho:** barra de vida `HealthHud` no canto superior esquerdo, bandeira de checkpoint animada, carregamento horizontal por trechos (`chunks`), tela de carregamento 8-bits com barra de progresso, IA agressiva de perseguição com ícone `!` e arena de chefe travada com barricadas (`item-bloqueio`).

### Corrigido

- Cronômetro regressivo movido para camada HTML fixa (`tabular-nums`), eliminando o tremor durante a movimentação e o tremor de câmera.
- Corrigida a saída pela esquerda da fase `1-1`: agora congela a física imediatamente ao iniciar a íris de retorno ao mapa, impedindo queda falsa no abismo e perda indevida de vida.
- Corrigido o pouso ao coletar a estrela de fim de fase ainda no ar: o personagem cai até tocar chão sólido antes de comemorar e caminhar para fora.
- Corrigido o carregamento inicial da pontuação global no HUD da fase, o cálculo do bônus de tempo (`timeBonusPoints`) e a preservação dos pontos ao resetar uma única fase.
- Adicionado cooldown de 2 segundos após desequilibrar na borda, checagem ampliada de piso seguro e ajuste da hitbox do professor (`12×26`) e dos inimigos (`14 px` de altura) para alinhar com blocos baixos e terreno.
- Afundados enfeites de cenário atrás da camada de terreno e removida a caminhada automática ao sair da Fase 0 pela porta.

## [1.0.0] - 2026-12-24

### Adicionado

- Combate por cima com pequeno quique, combo de pontuação crescente (100, 200, 400 e 800+ pontos sem tocar o chão), dano com invencibilidade temporária de 2 segundos (piscada suave) e perda imediata de vida ao cair em buracos.
- Itens especiais giratórios em 8 quadros: café (velocidade aumentada por 10 segundos), crachá (absorve 1 golpe; bônus de 100 pontos se repetido) e teclado (até 10 teclas `;` lançáveis, uma por vez, respeitando resistências dos inimigos e ricocheteando sem ferir chefes).
- Spritesheets animados dos personagens do jogo e novos blocos de pedra e entrada da Fase 1 sem bordas transparentes.
- Partículas reaproveitadas nas ações principais (correr, pousar, quebrar blocos, derrotar inimigos e coletar itens) e modo de conforto visual alternável pelo botão no topo ou tecla `V`, salvo localmente no aparelho.
- Barra superior atualizada com vidas, pontos, combo, indicadores de café, crachá e teclas restantes, além do controle de conforto visual.
- Chefe Erro de Sintaxe animado no final da fase de teste (fechado, abrindo, aberto/vulnerável e atingido; 3 pulos certos liberam a estrela de óculos girando e somam 2.000 pontos).
- Ações expressivas do professor Guanabara: tropeço caindo de cara no chão ao passar por inimigos, dano frontal com knockback para trás, desequilíbrio na ponta de bordas (uma vez por borda) e comemoração fazendo o cumprimento vulcano ao coletar a estrela.
- Camada unificada de entrada para teclado, toque (controles virtuais HTML com múltiplos toques simultâneos e opções salvas de tamanho e altura) e joystick padrão, com troca automática durante a partida e aviso para controles fora do padrão.
- Pausa manual (`Esc` ou botão no topo) e automática (perda de foco com som silenciado, desconexão do joystick e orientação retrato em dispositivos de toque pedindo modo paisagem), congelando a ação e o contador de segundos até retomar ou reiniciar a fase.
- Ciclo completo de fase: cronômetro regressivo de 300 segundos, pendrive giratório como ponto de retorno no meio da fase (sem pontuar novamente inimigos já derrotados), linhas de código colecionáveis (+10 pontos; 100 viram 1 vida extra até o máximo de 9), estrela giratória liberada após derrotar o chefe com comemoração parada no cumprimento vulcano e tela de placar detalhado com bônus de tempo e reinício limpo por **Jogar novamente**.
- Novas animações do professor Guanabara: animação de derrota ao zerar as vidas e 3 ações aleatórias após 20 segundos sem comandos (sentar e abrir o notebook com movimento sutil, dancinha em loop e deitar para dormir com Zzz).
- Coleção de 3 pendrives dourados por fase (+500 pontos cada, gravados somente ao concluir a fase; 48 desbloqueiam a roupa dourada), contador `PENDRIVES X/3` no topo e no placar final e persistência local de vidas, linhas de código, fases concluídas e melhor pontuação com aviso quando o armazenamento está indisponível.
- Conferência automática de mapas (`npm run validate:maps` e suíte de testes) validando começo, ponto de retorno, fim, 3 pendrives com slots únicos e limites de buracos/degraus em todos os arquivos de `public/assets/maps/`.
- Mapa dos mundos acessível pela barra superior e pelo resumo final (exibindo pendrives `0–48`, roupa dourada e recordes por fase) e dica curta de Python pulável ao concluir cada fase.
- Efeitos sonoros 8 bits via Web Audio API com controles separados de volume (música e efeitos) salvos localmente na pausa e tela de créditos com autores, licenças e aviso de não afiliação à Python Software Foundation.
- Mundo 1 — Fundamentos completo: introdução narrativa, 4 fases sequenciais (`mundo-1-fase-1.json` a `mundo-1-fase-4.json`) validadas automaticamente, voo em onda da Janela Pop-up e chefe Erro de Sintaxe na fase `1-4`.

### Corrigido

- Prolongada a camada da montanha no fundo da Fase 1 até a borda inferior da imagem para evitar corte durante a movimentação.
- Posicionado o indicador do crachá no peito do professor com um pequeno coração acima da cabeça indicando proteção contra 1 golpe.
- Ajustada a altura dos elementos de cenário apoiados no chão (árvores, arbustos, pedras, cogumelos, samambaias e placa) para não flutuarem sobre o terreno.
- Otimizado o efeito paralaxe das 5 camadas de fundo com velocidades progressivas e deriva suave das nuvens.
- Removido artefato de arbusto cortado no canto inferior esquerdo da imagem `arvore-grande.png` da Fase 1.
- Ajustado o desequilíbrio na borda para ocorrer apenas diante de valas/buracos ou quedas altas (não mais em degraus baixos ou quando há outro bloco logo à frente).
- Reduzido o tamanho do item de código colecionável e aumentada a fluidez da rotação com todos os 8 quadros (`14 fps`).
- Ocultado corretamente o banner de aviso com botão "Entendi" quando não há controle fora do padrão conectado.

## [0.2.0] - 2026-12-23

### Adicionado

- Base do jogo de plataforma 2D em estilo 8 bits com Phaser 4, fontes locais e ativos visuais do professor Guanabara e da Fase 1.
- Movimentação lateral (andar, correr e correr com café), câmera com fundo em 5 camadas de paralaxe, pulo variável e perdão de atraso na beirada e antes de pousar.
- Interação com blocos comuns quebráveis (+10 pontos) e blocos de entrada que liberam itens e viram blocos fixos, com seleção do bloco mais próximo do centro da cabeça na junção.
- Fase de teste jogável no teclado com degraus, buracos, plataformas suspensas, café de teste e barra de pontuação no topo.
- Publicação automatizada no GitHub Pages via GitHub Actions com verificação de testes e lint antes do build.

## [0.1.0] - 2026-12-23

Início do projeto.
