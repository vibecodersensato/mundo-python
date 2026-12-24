# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

## [Não lançado]

### Corrigido

- Adicionado cooldown de 2 segundos após desequilibrar na borda: soltar o botão e tentar avançar de novo dentro desse tempo faz o professor cair direto sem repetir a animação.
- Ampliada a checagem vertical de piso seguro abaixo de plataformas e blocos (até `56 px`, cobrindo quedas de até ~3,5 casas sobre o chão), evitando desequilíbrios em saltos baixos.
- Ajustada a caixa de colisão do professor de `12×16` para `12×26` pontos (mantendo os pés alinhados em todas as animações), impedindo que a cabeça atravesse blocos baixos ao caminhar.
- Afundados árvores, arbustos, pedras e demais enfeites de chão (`9–12 px`) atrás da camada de terreno (`depth: 2` vs `depth: 6`) para esconder imperfeições na base.

### Adicionado

- Nova barra de vida (`HealthHud`) no canto superior esquerdo com retrato 8 bits do professor em moldura dourada, barra vermelha de vida (`100 HP`, `25` de dano por golpe sem crachá), barra azul de progresso de linhas de código (`0–100`) e indicador de vidas iniciando em **4 vidas**.
- Bandeira de checkpoint animada (`item-bandeira-checkpoint.png`) substituindo o pendrive de meio de fase: começa abaixada no primeiro quadro, sobe ao encostar e fica balançando discretamente em loop.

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
