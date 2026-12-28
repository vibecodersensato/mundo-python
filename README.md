<p align="center">
  <img src="public/assets/logo.png" alt="Logo do Mundo Python" width="160">
</p>

# Mundo Python, o jogo do professor Guanabara

Um jogo gratuito de plataforma 2D em estilo 8 bits no navegador, estrelado pelo professor Guanabara, criado para oferecer uma pausa divertida ligada ao universo do Curso em Vídeo e aproximar alunos e curiosos da programação.

<p align="center">
  <img src="screenshots/tela-inicial.png" alt="Tela inicial do Mundo Python, o jogo do professor Guanabara" width="760">
</p>

<p align="center">
  🎮 <strong>Jogue agora no navegador:</strong> <a href="https://vibecodersensato.github.io/mundo-python/">Mundo Python — O Jogo do Professor Guanabara</a>
</p>

## Para quem é

- **Aluno do Curso em Vídeo:** descansar em pausas curtas entre uma aula e outra sem se afastar do universo e do humor do curso.
- **Fã de jogos antigos e curiosos em programação:** divertir-se num jogo de plataforma retrô acessível, sem cadastro nem propagandas, explorando os mundos e coletando todos os pendrives escondidos.
- **Autor de fases novas:** criar e ajustar fases fora do jogo com conferência automática de começo, ponto de retorno, fim e saltos possíveis.

## Versão atual

**v1.12.0** (2026-12-28) — Tela de entrada com logo animada do Urdume (**FEITO COM / URDUME**) integrada à barra de carregamento e ao botão **▶ JOGAR**, novos efeitos sonoros nivelados de bandeira de checkpoint (`item-bandeira-fase`) e pendrive/framboesa (`item-pendrive`), enquadramento cinematográfico da estrela final em fases sem chefão, padrão global de balões de diálogo dinâmicos, acúmulo de até 30 teclas de teclado, correções no sofá e zoom-out do computador da Fase 0 e cache offline atualizado para `1.12.0`.

## O que já funciona

- **Movimentação e câmera em paralaxe:** agora é possível andar, correr e correr com efeito de café com o professor Guanabara por uma fase de teste em grade 16×16, com câmera suave e fundo em 5 camadas de paralaxe.
- **Pulo variável e perdão de atraso:** toque rápido para pulo baixo (~2 casas), segurar o botão para pulo alto (~4 casas), perdão de 0,1 s na beirada e logo antes de pousar, sem pulo duplo no ar.
- **Blocos interativos por cabeçada:** blocos comuns de pedra com musgo se quebram somando 10 pontos; blocos de entrada com monitor aceso liberam seu conteúdo (linha de código, café, crachá ou teclado) e viram blocos fixos com monitor apagado; ao acertar a junção entre dois blocos, apenas o mais próximo do centro da cabeça é ativado ou quebrado.
- **Combate por cima, combo e dano justo:** agora é possível derrotar inimigos pulando por cima com pequeno quique e encadear combos crescentes (100, 200, 400 e 800 pontos a partir do 4º seguido sem tocar o chão). Contato lateral ou inferior consome o crachá (se ativo) ou tira 1 vida, com piscada suave e 2 segundos de invencibilidade; cair em buracos tira 1 vida imediatamente e retorna ao início da fase.
- **Itens especiais giratórios e resistências:** caneca de café (corrida acelerada por 10 segundos), crachá (absorve 1 golpe; repetir soma 100 pontos de bônus) e teclado (lança até 10 teclas `;` girando em voo, uma por vez, respeitando resistências de cada inimigo e ricocheteando sem ferir chefes; o teclado é perdido ao morrer).
- **Partículas de ação e conforto visual:** partículas reaproveitadas ao correr, pousar, quebrar blocos, derrotar inimigos e coletar itens, com botão acessível e atalho `V` para reduzir tremores, clarões e partículas — preferência salva localmente no aparelho.
- **Ações expressivas do professor e prévia do chefe Erro de Sintaxe:** agora o professor desequilibra e para uma vez na ponta de bordas, tropeça de cara no chão ao passar por um inimigo, é jogado para trás ao levar golpe de frente e comemora fazendo o cumprimento vulcano ao derrotar o chefe Erro de Sintaxe (3 pulos certos quando aberto) e coletar a estrela girando no final da fase.
- **Controles equivalentes, pausa e suporte livre a retrato/paisagem:** suporte unificado a teclado, toque (padrão **Grande** / altura **Média**, opções até **Gigante**, aplicadas globalmente e salvas no aparelho) e joystick padrão com troca automática durante a partida, aviso para joystick fora do padrão, pausa manual (`Esc`, `Start` ou botão único 8-bits integrado à HUD) e automática (perda de foco ou desconexão do joystick), além de funcionamento completo tanto em pé (layout portátil com HUD e controles fora da tela do jogo) quanto deitado.
- **Ciclo completo de fase, vidas, linhas de código e placar detalhado:** cronômetro regressivo de 300 segundos (congelado na pausa), pendrive giratório no meio do percurso como ponto de retorno (sem repetir pontos de inimigos já derrotados), linhas de código colecionáveis (+10 pontos; 100 viram 1 vida extra até o limite de 9), estrela giratória de fim de fase (que aparece após derrotar o chefe) com comemoração no cumprimento vulcano e tela de placar detalhado com bônus de tempo e botão **Jogar novamente**.
- **Coleção de pendrives e progresso salvo localmente:** 3 pendrives dourados escondidos por fase (+500 pontos cada; salvos definitivamente apenas ao concluir a fase; 48 no total desbloqueiam a roupa dourada), salvamento local de fases vencidas, vidas, linhas de código e melhor pontuação no navegador, com aviso claro caso o armazenamento esteja bloqueado.
- **Conferência automática de mapas:** script `npm run validate:maps` (e execução automática em `npx vitest run`) verifica começo, ponto de retorno, fim, exatamente 3 pendrives e limites de buracos e degraus em todos os arquivos JSON de `public/assets/maps/` antes da publicação.
- **Mapa dos mundos e dica curta de Python:** botão **Mapa** no topo e no resumo final exibindo os 4 mundos, total de pendrives (`0–48`), status da roupa dourada, melhor pontuação e pendrives de cada fase, além de 1 dica curta de Python pulável ao concluir cada fase.
- **Áudio 8 bits, trilhas sonoras e créditos:** engine sonora híbrida com trilhas temáticas (abertura, Fase 0, Mapa e Mundo 1), 7 efeitos sonoros oficiais do Professor Guanabara, som 8 bits nos diálogos, fallback sintetizado em Web Audio, atalhos rápidos de volume por presets no menu principal de pausa (além de ajuste fino salvo no aparelho) e tela de **Créditos** com autores, licenças e aviso de não afiliação à Python Software Foundation.
- **Mundo 1 — Fundamentos:** história inicial do estúdio, 4 fases sequenciais validadas automaticamente (`1-1` a `1-4`), suporte ao movimento em onda da Janela Pop-up e confronto final contra o chefe Erro de Sintaxe na `1-4`.
- **Fase 0 — Casa do Professor:** cômodo inicial fechado sem rolagem de tela com introdução narrativa na primeira partida (professor dormindo no sofá e diálogos em estilo 16 bits), interação pelo botão de pulo (sofá que recarrega a vida e solta corações em 100%, abajour que alterna iluminação, porta com transição de íris para o mapa e computador interativo com zoom na tela de aula de Python no YouTube travado).
- **Tela inicial de abertura e Game Over:** tela de abertura com animação de perseguição do professor, texto adaptado ao controle ativo e entrada direta no mapa na última fase liberada para jogos já iniciados; tela de **Game Over** com opções de **Continuar** e **Reiniciar**, além de retorno à abertura ao acionar **"Zerar Tudo"**.
- **Estado global unificado:** vidas (4 iniciais), barra vermelha (HP com fundo preto, sem recarga automática entre fases), barra azul (100 linhas = +1 vida), pontuação global acumulada, tiros de teclado, crachá (+15% HP e proteção de 1 golpe), pendrives por fase e itens especiais únicos; apenas o cronômetro (300 s) é local por fase.
- **Mapa dos mundos e trilha animada:** mapa em alta resolução nativa (`WebP` 1600×900) com 9 nós (`0` Casa e `1-1` a `4-2`, 24 pendrives no total), sprite animado andando/nadando, ícones de estado, menu de pausa, barra global de vida e trilha amarela 8-bits revelada com animação na primeira liberação de cada trecho.
- **Fase 2-1 (Mundo 2 — Cachoeiras e Pontes):** fase aquática sobre cachoeiras emolduradas dinâmicas em parallax, com pontes quebradas reais pisáveis, ilhotas dentro das quedas d'água, montanhas de segundo plano e chão de pedra com musgo compartilhado com o fundo do mar.
- **Fase 2-2 (Mundo 2 — Subaquática e Chefão Laço Infinito):** começa em um abismo com cachoeira e pontes que quebram ao pisar, levando o professor a mergulhar na fase subaquática com física própria (movimento cadenciado, queda lenta e nado subindo a cada aperto no pulo), animação do professor nadando, ondas e raios de luz animados no fundo, 4 tipos de plataformas de coral, blocos quebráveis e com itens (incluindo teclado escondido, disparos de teclas e crachá), 4 inimigos aquáticos (Caranguejo Rust, Golfinho MySQL, Gato GitHub e Baleia Docker), abismos escuros com correnteza descendente, checkpoint, 3 pendrives e batalha final contra o chefão **Laço Infinito** com alavanca `break;` aleatória sobre as plataformas.
- **Modo desenvolvedor:** botão de cadeado no canto inferior direito da janela de **Créditos** (disponível também na Fase 0) que alterna a liberação de todas as fases do mapa e permanece ativo mesmo após **"Zerar Tudo"**.
- **Modo offline instalável (PWA) e carregamento progressivo:** abertura inicial rápida com o mapa já pronto, pré-carregamento em segundo plano das fases durante a tela inicial, a Fase 0 e o mapa (com barra discreta na borda inferior, subtela **Carregamento** com **Apagar e Recarregar** nas configurações e priorização sob demanda ao escolher uma fase), funcionando 100% offline após a primeira carga e instalável na tela inicial do celular.
- **Menu vertical de pausa compacto e polimento visual:** pausa unificada em todas as telas organizada em lista vertical sem rolagem alinhada à esquerda (com submenus temáticos, pausa de diálogos/timers e opção **Voltar ao Mapa** desabilitada enquanto já está no mapa), setas triangulares direcionais e inversão imediata de sentido no mapa, fundo preto puro padronizado e balões de diálogo 16 bits com distância fixa acima do professor.
- **Fase em Construção e minigame Tamagotchi:** no modo desenvolvedor, fases futuras (`3-1` a `4-2`) exibem um canteiro de obras iluminado com falas temáticas por mundo, convite open source para o repositório no GitHub e bloco `>>>` central que abre um Tamagotchi retrô em tela LCD de pixels quadrados pretos com minigame de corrida infinita (1 botão e recorde local independente da campanha).

## Tecnologias

- Phaser 4.3
- JavaScript (ES Modules)
- Vite 8.4
- Vitest 5.1
- Node.js 26 LTS
- Tiled (mapas em JSON)
- GitHub Pages, GitHub Actions e PWA (Service Worker)

## Como rodar

### Pré-requisitos

- Node.js 26 LTS (apenas para desenvolvimento; para jogar basta um navegador moderno)

### Comandos

| Ação | Comando |
|---|---|
| Instalar dependências | `npm install` |
| Rodar em desenvolvimento | `npm run dev` |
| Gerar build de produção | `npm run build` |
| Rodar os testes | `npx vitest run` |
| Verificar estilo (lint) | `npx eslint .` |

## Este projeto foi criado com Urdume

<a href="https://github.com/gustavoguanabara/urdume"><picture><source media="(prefers-color-scheme: dark)" srcset="urdume/imgs/urdume-flat-light.png"><img src="urdume/imgs/urdume-flat-dark.png" width="80" align="left" alt="Símbolo do Urdume"></picture></a>

Este projeto foi especificado e construído com o **Urdume**, uma estrutura para criar software conversando com agentes de IA, com a especificação antes do código. O Urdume foi criado pelo professor Gustavo Guanabara, do Curso em Vídeo. [Conheça o Urdume](https://github.com/gustavoguanabara/urdume).

<br clear="left">
