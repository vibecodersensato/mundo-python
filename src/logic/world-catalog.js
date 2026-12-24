export const DEFAULT_PYTHON_TIP = Object.freeze({
  title: 'Primeiro comando',
  snippet: 'print("Olá, Mundo!")',
  explanation: 'A função print() mostra textos e resultados na tela.'
});

export const WORLDS = Object.freeze([
  {
    id: 1,
    name: 'Mundo 1 — Fundamentos',
    badgeVar: '--color-mundo-1',
    available: true,
    stages: [
      {
        id: '1-1',
        mapKey: 'mundo-1-fase-1',
        label: '1-1 · Primeiros passos',
        available: true,
        requires: null,
        tip: {
          title: 'Mostrando mensagens',
          snippet: 'print("Olá, Mundo Python!")',
          explanation: 'Use print() com aspas para exibir qualquer mensagem na tela.'
        }
      },
      {
        id: '1-2',
        mapKey: 'mundo-1-fase-2',
        label: '1-2 · Variáveis e tipos',
        available: true,
        requires: '1-1',
        tip: {
          title: 'Guardando valores',
          snippet: 'vidas = 5',
          explanation: 'Em Python, variáveis nascem quando você atribui um valor com =.'
        }
      },
      {
        id: '1-3',
        mapKey: 'mundo-1-fase-3',
        label: '1-3 · Operadores',
        available: true,
        requires: '1-2',
        tip: {
          title: 'Potência rápida',
          snippet: 'resultado = 2 ** 3  # 8',
          explanation: 'Dois asteriscos calculam potência sem precisar importar biblioteca.'
        }
      },
      {
        id: '1-4',
        mapKey: 'mundo-1-fase-4',
        label: '1-4 · Chefe Erro de Sintaxe',
        available: true,
        requires: '1-3',
        tip: {
          title: 'Feche os parênteses',
          snippet: 'print("Sem erro!")',
          explanation: 'Um parêntese aberto sem fechar é o SyntaxError mais clássico!'
        }
      }
    ]
  },
  {
    id: 2,
    name: 'Mundo 2 — Estruturas de controle',
    badgeVar: '--color-mundo-2',
    available: false,
    stages: []
  },
  {
    id: 3,
    name: 'Mundo 3 — Funções e módulos',
    badgeVar: '--color-mundo-3',
    available: false,
    stages: []
  },
  {
    id: 4,
    name: 'Mundo 4 — Orientação a objetos',
    badgeVar: '--color-mundo-4',
    available: false,
    stages: []
  }
]);

export function getStageById(stageId) {
  for (const world of WORLDS) {
    const found = world.stages.find((stage) => stage.id === stageId);
    if (found) {
      return { ...found, worldId: world.id, worldName: world.name };
    }
  }
  return null;
}

export function getPythonTipForStage(stageId) {
  const stage = getStageById(stageId);
  return stage?.tip || DEFAULT_PYTHON_TIP;
}

export function isStageUnlocked(save, stageId) {
  const stage = getStageById(stageId);
  if (!stage || !stage.available) {
    return false;
  }
  if (!stage.requires) {
    return true;
  }
  return Boolean(save?.completedStages?.[stage.requires]);
}
