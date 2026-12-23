import Phaser from 'phaser';
import { KeyboardInput } from '../input/keyboard-input.js';
import {
  BLOCK_TYPES,
  createBlockState,
  resolveBlockHit,
  selectHitBlock
} from '../logic/blocks.js';
import { parseTestMap } from '../logic/map-parser.js';
import { FIXED_STEP_S } from '../logic/physics.js';
import { Player } from '../objects/player.js';
import { showLoadError } from '../ui/error-overlay.js';
import { TestHud } from '../ui/test-hud.js';

const PARALLAX_LAYERS = [
  { key: 'bg-ceu', factor: 0.0, depth: -50 },
  { key: 'bg-nuvens', factor: 0.1, depth: -40 },
  { key: 'bg-montanha', factor: 0.25, depth: -30 },
  { key: 'bg-floresta', factor: 0.45, depth: -20 },
  { key: 'bg-arvores', factor: 0.65, depth: -10 }
];

export class TestStageScene extends Phaser.Scene {
  constructor() {
    super('TestStageScene');
    this.points = 0;
    this.pendingHeadHits = new Set();
    this.parallaxSprites = [];
  }

  create() {
    const rawMap = this.cache.json.get('fase-teste-raw');
    let parsed;
    try {
      parsed = parseTestMap(rawMap);
    } catch (error) {
      showLoadError(error?.message || 'Não foi possível validar o mapa da fase de teste.');
      return;
    }

    this.parsedMap = parsed;
    this.points = 0;
    this.pendingHeadHits = new Set();

    this.physics.world.setBounds(0, 0, parsed.widthPx, parsed.heightPx + 64);
    this.cameras.main.setBounds(0, 0, parsed.widthPx, parsed.heightPx);

    this.createParallax();
    const terrainLayer = this.createTerrain();
    this.createScenery(parsed.scenery);
    this.platformsGroup = this.createPlatforms(parsed.platforms);
    this.blocksGroup = this.createBlocks(parsed.blocks);
    this.collectiblesGroup = this.physics.add.group({ allowGravity: false });

    this.player = new Player(this, parsed.start.x + 8, parsed.start.y + 16);
    this.keyboardInput = new KeyboardInput(this);
    this.hud = new TestHud();

    this.physics.add.collider(this.player.sprite, terrainLayer);
    this.physics.add.collider(this.player.sprite, this.platformsGroup);
    this.physics.add.collider(
      this.player.sprite,
      this.blocksGroup,
      this.handleBlockCollision,
      null,
      this
    );
    this.physics.add.overlap(
      this.player.sprite,
      this.collectiblesGroup,
      this.handleCollectible,
      null,
      this
    );

    this.cameras.main.startFollow(this.player.sprite, true, 0.16, 0.16);
    this.cameras.main.setDeadzone(24, 16);

    this.onWorldStep = (delta) => {
      const dt = typeof delta === 'number' && delta > 0 ? delta : FIXED_STEP_S;
      this.resolvePendingHeadHits();
      const input = this.keyboardInput.sample();
      this.player.step(input, dt);
      this.checkBoundsAndEnd();
      this.hud.update({
        points: this.points,
        coffeeActive: this.player.coffeeActive,
        coffeeTimer: this.player.coffeeTimer
      });
    };

    this.physics.world.on('worldstep', this.onWorldStep);
    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);
  }

  update() {
    const scrollX = this.cameras.main.scrollX;
    for (const item of this.parallaxSprites) {
      item.sprite.tilePositionX = scrollX * item.factor;
    }
  }

  createParallax() {
    this.parallaxSprites = PARALLAX_LAYERS.map(({ key, factor, depth }) => {
      const sprite = this.add
        .tileSprite(0, 0, 320, 180, key)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depth);
      return { sprite, factor };
    });
  }

  createTerrain() {
    const map = this.make.tilemap({ key: 'fase-teste' });
    const tileset = map.addTilesetImage('tileset-chao', 'tileset-chao');
    const layer = map.createLayer('terreno', tileset, 0, 0);
    layer.setDepth(5);
    layer.setCollisionByExclusion([-1, 0]);
    return layer;
  }

  createScenery(sceneryList) {
    for (const item of sceneryList) {
      if (!this.textures.exists(item.sprite)) {
        continue;
      }
      this.add
        .image(item.x + 8, item.y, item.sprite)
        .setOrigin(0.5, 1)
        .setDepth(2);
    }
  }

  createPlatforms(platformList) {
    const group = this.physics.add.staticGroup();
    for (const item of platformList) {
      const key = this.textures.exists(item.sprite)
        ? item.sprite
        : 'plataforma-grande';
      const sprite = group.create(item.x + item.width / 2, item.y + item.height / 2, key);
      sprite.setDisplaySize(item.width, item.height);
      sprite.setDepth(6);
      sprite.refreshBody();
    }
    return group;
  }

  createBlocks(blockList) {
    const group = this.physics.add.staticGroup();
    for (const item of blockList) {
      const key = item.type === 'prompt' ? 'bloco-entrada' : 'bloco-comum';
      const centerX = item.x + item.width / 2;
      const centerY = item.y + item.height / 2;
      const sprite = group.create(centerX, centerY, key);
      sprite.setDepth(10);
      sprite.refreshBody();

      sprite.setData(
        'blockState',
        createBlockState({
          id: item.id,
          type: item.type === 'prompt' ? BLOCK_TYPES.PROMPT : BLOCK_TYPES.COMMON,
          centerX,
          centerY,
          content: item.content
        })
      );
    }
    return group;
  }

  handleBlockCollision(playerSprite, blockSprite) {
    const playerBody = playerSprite.body;
    const blockBody = blockSprite.body;
    const hitFromBelow =
      (playerBody.blocked.up || playerBody.touching.up) && blockBody.touching.down;

    if (!hitFromBelow) {
      return;
    }

    this.pendingHeadHits.add(blockSprite);
  }

  resolvePendingHeadHits() {
    if (this.pendingHeadHits.size === 0) {
      return;
    }

    const candidates = Array.from(this.pendingHeadHits)
      .filter((sprite) => sprite.active)
      .map((sprite) => ({
        sprite,
        state: sprite.getData('blockState')
      }))
      .filter((entry) => entry.state && !entry.state.broken);

    this.pendingHeadHits.clear();

    if (candidates.length === 0) {
      return;
    }

    const chosenState = selectHitBlock(
      this.player.headCenterX,
      candidates.map((entry) => entry.state)
    );

    const chosenEntry = candidates.find((entry) => entry.state.id === chosenState?.id);
    if (!chosenEntry) {
      return;
    }

    const result = resolveBlockHit(chosenEntry.state);
    chosenEntry.sprite.setData('blockState', result.block);

    if (result.action === 'break') {
      this.points += result.points;
      chosenEntry.sprite.destroy();
    } else if (result.action === 'spawn') {
      chosenEntry.sprite.setTexture('bloco-fixo');
      this.bumpBlock(chosenEntry.sprite);
      this.spawnBlockContent(chosenEntry.sprite, result.content);
    }
  }

  bumpBlock(blockSprite) {
    const originalY = blockSprite.y;
    this.tweens.add({
      targets: blockSprite,
      y: originalY - 3,
      duration: 60,
      yoyo: true,
      ease: 'Quad.easeOut'
    });
  }

  spawnBlockContent(blockSprite, content) {
    const x = blockSprite.x;
    const y = blockSprite.y - 16;

    if (content === 'cafe') {
      const coffee = this.collectiblesGroup.create(x, y, 'item-cafe');
      coffee.setData('kind', 'cafe');
      coffee.setDepth(15);
      this.tweens.add({
        targets: coffee,
        y: y - 3,
        duration: 450,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
      return;
    }

    // Conteúdo linha de código: sobe e desaparece como feedback visual imediato
    const coin = this.add.image(x, y, 'item-linha').setDepth(15);
    this.tweens.add({
      targets: coin,
      y: y - 16,
      alpha: 0,
      duration: 380,
      ease: 'Quad.easeOut',
      onComplete: () => coin.destroy()
    });
  }

  handleCollectible(_playerSprite, itemSprite) {
    const kind = itemSprite.getData('kind');
    if (kind === 'cafe') {
      this.player.grantCoffee();
    }
    itemSprite.destroy();
  }

  checkBoundsAndEnd() {
    const fellInPit = this.player.sprite.y > this.parsedMap.heightPx + 32;
    const reachedEnd =
      this.parsedMap.end && this.player.sprite.x >= this.parsedMap.end.x;

    if (fellInPit || reachedEnd) {
      this.player.respawn(
        this.parsedMap.start.x + 8,
        this.parsedMap.start.y + 16
      );
    }
  }

  cleanup() {
    if (this.onWorldStep) {
      this.physics.world.off('worldstep', this.onWorldStep);
    }
    if (this.keyboardInput) {
      this.keyboardInput.destroy();
    }
    if (this.hud) {
      this.hud.destroy();
    }
  }
}
