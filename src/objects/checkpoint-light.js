/**
 * Efeito global de luz ao capturar uma bandeira de ponto de retorno:
 * surge por trás da bandeira saindo de trás da camada do chão (depth 5.4 < terreno 6)
 * e desaparece logo depois.
 */
export function playCheckpointLightBurst(
  scene,
  x,
  groundY,
  { comfortMode = false, depth = 5.4 } = {}
) {
  if (!scene?.add || !scene?.tweens) {
    return;
  }

  const baseY = groundY + 4;
  const glow = scene.add
    .ellipse(x, baseY, 34, 8, 0xf6d06b, 1)
    .setAlpha(0)
    .setScale(0.25, 1)
    .setDepth(depth);

  scene.tweens.add({
    targets: glow,
    alpha: comfortMode ? 0.34 : 0.56,
    scaleX: 1.15,
    duration: comfortMode ? 240 : 340,
    ease: 'Cubic.easeOut',
    onComplete: () => {
      if (!glow.active) {
        return;
      }
      scene.tweens.add({
        targets: glow,
        alpha: 0,
        scaleX: 0.4,
        delay: comfortMode ? 220 : 420,
        duration: comfortMode ? 280 : 480,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (glow.active) {
            glow.destroy();
          }
        }
      });
    }
  });

  const rayConfigs = [
    { dx: -9, w: 5, h: 68, angle: -0.24, color: 0xfff4c2, baseAlpha: 0.34, delay: 70 },
    { dx: -4, w: 7, h: 82, angle: -0.12, color: 0xf6d06b, baseAlpha: 0.42, delay: 35 },
    { dx: 0, w: 10, h: 96, angle: 0, color: 0xfff8dc, baseAlpha: 0.52, delay: 0 },
    { dx: 4, w: 7, h: 82, angle: 0.12, color: 0xf6d06b, baseAlpha: 0.42, delay: 35 },
    { dx: 9, w: 5, h: 68, angle: 0.24, color: 0xfff4c2, baseAlpha: 0.34, delay: 70 }
  ];

  for (const cfg of rayConfigs) {
    const ray = scene.add
      .rectangle(x + cfg.dx, baseY, cfg.w, cfg.h, cfg.color, 1)
      .setOrigin(0.5, 1)
      .setRotation(cfg.angle)
      .setAlpha(0)
      .setScale(1, 0.05)
      .setDepth(depth);

    scene.tweens.add({
      targets: ray,
      alpha: comfortMode ? cfg.baseAlpha * 0.65 : cfg.baseAlpha,
      scaleY: 1,
      delay: comfortMode ? 0 : cfg.delay,
      duration: comfortMode ? 240 : 360,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (!ray.active) {
          return;
        }
        scene.tweens.add({
          targets: ray,
          alpha: 0,
          scaleY: 0.12,
          delay: comfortMode ? 200 : 420,
          duration: comfortMode ? 280 : 500,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            if (ray.active) {
              ray.destroy();
            }
          }
        });
      }
    });
  }
}
