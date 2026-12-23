export function ensureAuxTextures(scene) {
  if (!scene.textures.exists('particle-pixel')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 3, 3);
    g.generateTexture('particle-pixel', 3, 3);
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
