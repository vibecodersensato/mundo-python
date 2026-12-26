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
        label: '1-2 · Chefe Erro de Sintaxe',
        available: true,
        requires: '1-1',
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
    available: true,
    stages: [
      {
        id: '2-1',
        mapKey: 'mundo-2-fase-1',
        label: '2-1 · Condições',
        available: true,
        requires: '1-2',
        tip: {
          title: 'Tomando decisões com if',
          snippet: 'if vida > 0:\n    print("Continue!")',
          explanation: 'Use if para executar um bloco de código apenas quando a condição for verdadeira.'
        }
      },
      {
        id: '2-2',
        mapKey: 'mundo-2-fase-2',
        label: '2-2 · Chefe Laço Infinito',
        available: true,
        requires: '2-1',
        tip: {
          title: 'Evite laços infinitos',
          snippet: 'while ativo:\n    ativo = verificar()',
          explanation: 'Garanta sempre uma condição de parada dentro do while.'
        }
      }
    ]
  },
  {
    id: 3,
    name: 'Mundo 3 — Funções e módulos',
    badgeVar: '--color-mundo-3',
    available: false,
    stages: [
      {
        id: '3-1',
        mapKey: 'mundo-3-fase-1',
        label: '3-1 · Funções',
        available: false,
        requires: '2-2',
        tip: DEFAULT_PYTHON_TIP
      },
      {
        id: '3-2',
        mapKey: 'mundo-3-fase-2',
        label: '3-2 · Chefe Recursão Sem Fim',
        available: false,
        requires: '3-1',
        tip: DEFAULT_PYTHON_TIP
      }
    ]
  },
  {
    id: 4,
    name: 'Mundo 4 — Orientação a objetos',
    badgeVar: '--color-mundo-4',
    available: false,
    stages: [
      {
        id: '4-1',
        mapKey: 'mundo-4-fase-1',
        label: '4-1 · Classes e objetos',
        available: false,
        requires: '3-2',
        tip: DEFAULT_PYTHON_TIP
      },
      {
        id: '4-2',
        mapKey: 'mundo-4-fase-2',
        label: '4-2 · Chefe Classe Faz-Tudo',
        available: false,
        requires: '4-1',
        tip: DEFAULT_PYTHON_TIP
      }
    ]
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

export function isStageUnlocked(save, stageId, options = {}) {
  const stage = getStageById(stageId);
  if (!stage || !stage.available) {
    return false;
  }
  if (options?.devMode) {
    return true;
  }
  if (!stage.requires) {
    return true;
  }
  return Boolean(save?.completedStages?.[stage.requires]);
}
