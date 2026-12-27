import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  extractLatestChangelogVersion,
  formatAppVersion,
  getAppVersion
} from '../src/logic/app-version.js';
import {
  AUDIO_VOLUME_PRESETS,
  closePauseSubmenu,
  createPauseMenuState,
  getMainMenuItems,
  getMatchMenuItems,
  getSettingsMenuItems,
  MUSIC_VOLUME_PRESETS,
  openPauseSubmenu,
  PAUSE_VIEWS,
  resolveAudioPresetId,
  SFX_VOLUME_PRESETS
} from '../src/logic/pause-menu.js';

describe('pause-menu', () => {
  it('mantém o menu principal enxuto com Retomar, Voltar ao mapa e submenus (sem rolagem)', () => {
    const fullStage = getMainMenuItems({
      canRestart: true,
      canOpenMap: true,
      canResetStage: true,
      canResetAll: true,
      canOpenCredits: true
    });
    expect(fullStage.map((i) => i.id)).toEqual(['map', 'match', 'settings', 'resume']);
    expect(fullStage[fullStage.length - 1]).toEqual({
      id: 'resume',
      label: 'Retomar',
      kind: 'primary'
    });

    const minimal = getMainMenuItems({
      canRestart: false,
      canOpenMap: false,
      canResetStage: false,
      canResetAll: false
    });
    expect(minimal.map((i) => i.id)).toEqual(['settings', 'resume']);
    expect(minimal[minimal.length - 1].kind).toBe('primary');

    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const pauseOverlayCode = fs.readFileSync(
      path.join(appRoot, 'src/ui/pause-overlay.js'),
      'utf8'
    );
    expect(pauseOverlayCode).toContain('this.resumeBtn.focus()');
  });

  it('agrupa ações da partida e progresso no submenu Partida conforme capacidades da cena', () => {
    expect(
      getMatchMenuItems({
        canRestart: true,
        canOpenMap: true,
        canResetStage: true,
        canResetAll: true
      }).map((i) => i.id)
    ).toEqual(['restart', 'reset-stage', 'reset-all']);

    expect(
      getMatchMenuItems({
        canRestart: false,
        canOpenMap: true,
        canResetStage: false,
        canResetAll: true
      }).map((i) => i.id)
    ).toEqual(['reset-all']);
  });

  it('organiza Configurações em subtelas temáticas curtas', () => {
    expect(getSettingsMenuItems({ canOpenCredits: true }).map((i) => i.id)).toEqual([
      'audio-visual',
      'controls',
      'loading',
      'help',
      'credits'
    ]);
    expect(getSettingsMenuItems({ canOpenCredits: false }).map((i) => i.id)).toEqual([
      'audio-visual',
      'controls',
      'loading',
      'help'
    ]);
  });

  it('mapeia presets de áudio (mudo/baixo/médio/alto) corretamente para o menu principal', () => {
    expect(AUDIO_VOLUME_PRESETS.map((p) => p.label)).toEqual([
      'Mudo',
      'Baixo',
      'Médio',
      'Alto'
    ]);
    expect(MUSIC_VOLUME_PRESETS.find((p) => p.id === 'medium')?.value).toBe(0.35);
    expect(SFX_VOLUME_PRESETS.find((p) => p.id === 'high')?.value).toBe(1);
    expect(resolveAudioPresetId(0, 'music')).toBe('mute');
    expect(resolveAudioPresetId(0.15, 'music')).toBe('low');
    expect(resolveAudioPresetId(0.35, 'music')).toBe('medium');
    expect(resolveAudioPresetId(1, 'music')).toBe('high');
    expect(resolveAudioPresetId(0, 'sfx')).toBe('mute');
    expect(resolveAudioPresetId(0.3, 'sfx')).toBe('low');
    expect(resolveAudioPresetId(0.65, 'sfx')).toBe('medium');
    expect(resolveAudioPresetId(1, 'sfx')).toBe('high');
  });

  it('navega em dois níveis de submenus e volta exatamente para o menu anterior até retomar', () => {
    let state = createPauseMenuState();
    expect(state.view).toBe(PAUSE_VIEWS.main);

    state = openPauseSubmenu(state, PAUSE_VIEWS.settings, 'settings');
    expect(state.view).toBe('settings');

    state = openPauseSubmenu(state, PAUSE_VIEWS.audioVisual, 'audio-visual');
    expect(state.view).toBe('audio-visual');

    const backToSettings = closePauseSubmenu(state);
    expect(backToSettings.shouldResume).toBe(false);
    expect(backToSettings.state.view).toBe('settings');
    expect(backToSettings.focusTarget).toBe('audio-visual');

    const backToMain = closePauseSubmenu(backToSettings.state);
    expect(backToMain.shouldResume).toBe(false);
    expect(backToMain.state.view).toBe('main');
    expect(backToMain.focusTarget).toBe('settings');

    const resume = closePauseSubmenu(backToMain.state);
    expect(resume.shouldResume).toBe(true);
    expect(resume.state.view).toBe('main');
  });

  it('exibe linha discreta da versão atual no rodapé da página principal do menu de pausa', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const pauseOverlayCode = fs.readFileSync(
      path.join(appRoot, 'src/ui/pause-overlay.js'),
      'utf8'
    );
    const tokensCss = fs.readFileSync(path.join(appRoot, 'src/ui/tokens.css'), 'utf8');

    expect(formatAppVersion('1.8.0')).toBe('Versão v1.8.0');
    expect(formatAppVersion('v1.9.1')).toBe('Versão v1.9.1');
    expect(formatAppVersion('')).toMatch(/^Versão v\d+\.\d+\.\d+$/);
    expect(getAppVersion()).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pauseOverlayCode).toContain("versionEl.className = 'pause-menu__version'");
    expect(pauseOverlayCode).toContain('formatAppVersion(getAppVersion())');
    expect(tokensCss).toContain('.pause-menu__version');
  });

  it('mantém a linha de versão restrita à página principal sem afetar submenus nem navegação', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const pauseOverlayCode = fs.readFileSync(
      path.join(appRoot, 'src/ui/pause-overlay.js'),
      'utf8'
    );

    const buildMainBlock = pauseOverlayCode.match(
      /buildMainView\(\)\s*\{[\s\S]*?return list;\s*\}/
    );
    expect(buildMainBlock).not.toBeNull();
    expect(buildMainBlock[0]).toContain("document.createElement('p')");
    expect(buildMainBlock[0]).toContain('pause-menu__version');
    // Só existe uma ocorrência da classe no pause-overlay (não entra nos submenus)
    expect(pauseOverlayCode.match(/pause-menu__version/g)).toHaveLength(1);
  });

  it('resolve automaticamente a versão atual a partir do CHANGELOG.md no build', () => {
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const changelog = fs.readFileSync(path.join(appRoot, 'CHANGELOG.md'), 'utf8');
    const viteConfig = fs.readFileSync(path.join(appRoot, 'vite.config.js'), 'utf8');

    const latest = extractLatestChangelogVersion(changelog);
    expect(latest).toMatch(/^\d+\.\d+\.\d+$/);
    expect(
      extractLatestChangelogVersion(
        '# Changelog\n\n## [Não lançado]\n\n## [2.3.4] - 2026-12-30\n\n## [1.8.0] - 2026-12-27\n'
      )
    ).toBe('2.3.4');
    expect(viteConfig).toContain('__APP_VERSION__');
    expect(viteConfig).toContain('extractLatestChangelogVersion');
  });
});
