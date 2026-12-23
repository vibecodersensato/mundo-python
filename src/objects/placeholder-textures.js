export function ensureAuxTextures(scene) {
  if (!scene.textures.exists('particle-pixel')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 3, 3);
    g.generateTexture('particle-pixel', 3, 3);
    g.destroy();
  }

  // Pequeno coração pixel art 9x8 indicando proteção de 1 golpe (crachá ativo)
  if (!scene.textures.exists('shield-heart')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const rows = [
      '.OO.OO...',
      'ORROORRO.',
      'ORWRRRRO.',
      'ORRRRRRO.',
      '.ORRRRO..',
      '..ORRO...',
      '...OO....'
    ];
    for (let y = 0; y < rows.length; y += 1) {
      for (let x = 0; x < rows[y].length; x += 1) {
        const ch = rows[y][x];
        if (ch === 'O') {
          g.fillStyle(0x410002, 1);
          g.fillRect(x, y, 1, 1);
        } else if (ch === 'R') {
          g.fillStyle(0xff5449, 1);
          g.fillRect(x, y, 1, 1);
        } else if (ch === 'W') {
          g.fillStyle(0xffdad6, 1);
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    g.generateTexture('shield-heart', 9, 8);
    g.destroy();
  }

  // Alvo-chefe temporário (parêntese gigante 8 bits) até chegarem os sprites dos chefes
  if (!scene.textures.exists('enemy-chefe-teste')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0x2d303d, 1);
    g.fillRect(2, 2, 24, 24);
    g.lineStyle(2, 0xff5449, 1);
    g.strokeRect(2, 2, 24, 24);
    // Desenho simples de parênteses "( )" em destaque
    g.fillStyle(0xf6b94e, 1);
    g.fillRect(7, 6, 3, 16);
    g.fillRect(10, 5, 2, 2);
    g.fillRect(10, 21, 2, 2);
    g.fillRect(18, 6, 3, 16);
    g.fillRect(16, 5, 2, 2);
    g.fillRect(16, 21, 2, 2);
    g.generateTexture('enemy-chefe-teste', 28, 28);
    g.destroy();
  }
}
