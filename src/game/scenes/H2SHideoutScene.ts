import * as Phaser from "phaser";
import { eventBus } from "../core/EventBus";
import {
  AVATAR_PROFILE_UPDATED_EVENT,
  HOPE_PORTRAIT,
  NETRUNNER_EQUIP_CHROME,
  NETRUNNER_PORTRAIT_1,
  NETRUNNER_PORTRAIT_2,
  loadAvatarProfile,
  type AvatarProfile
} from "../core/avatarProfile";

export class H2SHideoutScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Image;
  private playerEquipOverlay?: Phaser.GameObjects.Image;
  private computer!: Phaser.Types.Physics.Arcade.ImageWithStaticBody;
  private hopeNpc?: Phaser.Physics.Arcade.Image;
  private wasOverlappingHope = false;
  private enforcers: Phaser.Physics.Arcade.Image[] = [];
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private backgroundImage?: Phaser.GameObjects.Image;
  private vignetteImage?: Phaser.GameObjects.Image;
  private wasOverlappingComputer = false;
  private combatCooldown = false;
  private avatarProfile: AvatarProfile = loadAvatarProfile();
  private avatarUpdateListener?: () => void;
  private missingAssetPaths = new Set<string>();

  constructor() {
    super("H2SHideoutScene");
  }

  preload(): void {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      const src = file.src ?? file.key;
      this.missingAssetPaths.add(src);
      console.error(`[ASSET ERROR] PNG manquant: ${src}`);
    });

    this.load.image("h2s-hideout-bg", "/assets/ui/portraits/Ville.png");

    // Requested mapping targets (may be absent in repository, fallback handled in create/update).
    this.load.image("netrunner-full-1", "/assets/ui/portraits/NETRUNNER_male_1_full.png");
    this.load.image("netrunner-full-2", "/assets/ui/portraits/NETRUNNER_male_2_full.png");

    // Guaranteed available portrait fallbacks.
    this.load.image("netrunner-fallback-1", NETRUNNER_PORTRAIT_1);
    this.load.image("netrunner-fallback-2", NETRUNNER_PORTRAIT_2);
    this.load.image("netrunner-equip-overlay", NETRUNNER_EQUIP_CHROME);
    this.load.image("hope-portrait", HOPE_PORTRAIT);

    this.load.image("world-terminal", "/assets/ui/sprites/60.png");
    this.load.image("enforcer-patrol-1", "/assets/ui/portraits/Enforcers 1.png");
    this.load.image("enforcer-patrol-2", "/assets/ui/portraits/Enforcers 2.png");
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#050a14");

    const width = this.scale.width;
    const height = this.scale.height;
    const wallThickness = 38;

    if (!this.textures.exists("h2s-hideout-bg")) {
      console.error("[ASSET ERROR] Background PNG manquant: /assets/ui/portraits/Ville.png");
      return;
    }

    this.backgroundImage = this.add.image(width / 2, height / 2, "h2s-hideout-bg");
    this.backgroundImage.setDisplaySize(width, height);
    this.backgroundImage.setDepth(-5);

    this.createVignette(width, height);

    this.physics.world.setBounds(
      wallThickness,
      wallThickness,
      width - wallThickness * 2,
      height - wallThickness * 2
    );

    this.player = this.physics.add.image(140, height * 0.55, this.getPlayerTextureKey());
    this.player.setDepth(12);
    this.player.setCollideWorldBounds(true);
    this.scaleImageToHeight(this.player, 200);
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    playerBody.setSize(this.player.displayWidth * 0.36, this.player.displayHeight * 0.5);
    playerBody.setOffset(this.player.displayWidth * 0.32, this.player.displayHeight * 0.42);

    this.playerEquipOverlay = this.add.image(this.player.x, this.player.y, "netrunner-equip-overlay");
    this.playerEquipOverlay.setDepth(13);
    this.playerEquipOverlay.setVisible(false);
    this.scaleImageToHeight(this.playerEquipOverlay, 200);

    // Create Hope NPC
    this.hopeNpc = this.physics.add.image(width * 0.35, height * 0.45, "hope-portrait");
    this.scaleImageToHeight(this.hopeNpc, 180);
    this.hopeNpc.setDepth(10);
    this.hopeNpc.setCollideWorldBounds(true);
    const hopeBody = this.hopeNpc.body as Phaser.Physics.Arcade.Body;
    hopeBody.setSize(this.hopeNpc.displayWidth * 0.4, this.hopeNpc.displayHeight * 0.5);
    hopeBody.setOffset(this.hopeNpc.displayWidth * 0.3, this.hopeNpc.displayHeight * 0.4);

    if (!this.textures.exists("world-terminal")) {
      console.error("[ASSET ERROR] PNG manquant: /assets/ui/sprites/60.png (terminal monde)");
    }
    this.computer = this.physics.add.staticImage(width - 132, height * 0.52, "world-terminal");
    this.scaleImageToHeight(this.computer, 150);
    this.computer.setDepth(8);
    this.computer.refreshBody();

    const enforcer1 = this.physics.add.image(width * 0.58, height * 0.36, "enforcer-patrol-1");
    const enforcer2 = this.physics.add.image(width * 0.72, height * 0.66, "enforcer-patrol-2");
    this.enforcers = [enforcer1, enforcer2];
    this.enforcers.forEach((enforcer, index) => {
      this.scaleImageToHeight(enforcer, 190);
      enforcer.setDepth(11);
      enforcer.setCollideWorldBounds(true);
      enforcer.setBounce(1, 1);
      enforcer.setVelocity(index === 0 ? 82 : -72, index === 0 ? 66 : -64);
      const body = enforcer.body as Phaser.Physics.Arcade.Body;
      body.setSize(enforcer.displayWidth * 0.42, enforcer.displayHeight * 0.52);
      body.setOffset(enforcer.displayWidth * 0.3, enforcer.displayHeight * 0.4);
    });
    this.physics.add.collider(enforcer1, enforcer2);

    this.updatePlayerAppearance();

    this.avatarUpdateListener = () => {
      this.avatarProfile = loadAvatarProfile();
      this.updatePlayerAppearance();
    };
    window.addEventListener(AVATAR_PROFILE_UPDATED_EVENT, this.avatarUpdateListener);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.avatarUpdateListener) {
        window.removeEventListener(AVATAR_PROFILE_UPDATED_EVENT, this.avatarUpdateListener);
      }
    });

    const keyboard = this.input.keyboard;
    this.cursors = keyboard ? keyboard.createCursorKeys() : undefined;

    this.scale.on(Phaser.Scale.Events.RESIZE, (gameSize: Phaser.Structs.Size) => {
      this.backgroundImage?.setPosition(gameSize.width / 2, gameSize.height / 2);
      this.backgroundImage?.setDisplaySize(gameSize.width, gameSize.height);
      this.vignetteImage?.setPosition(gameSize.width / 2, gameSize.height / 2);
      this.vignetteImage?.setDisplaySize(gameSize.width, gameSize.height);
    });

    this.addGlowFx(this.player, 0x48f0ff);
    this.enforcers.forEach((enforcer) => this.addGlowFx(enforcer, 0xff4f6d));

    if (this.cache.audio.exists("h2s_lofi")) {
      this.sound.play("h2s_lofi", { loop: true, volume: 0.22 });
    }

    this.physics.add.overlap(this.player, this.enforcers, () => {
      this.handleEnforcerCollision();
    });
  }

  update(): void {
    const speed = 168;
    const body = this.player.body as Phaser.Physics.Arcade.Body;

    body.setVelocity(0, 0);

    if (this.cursors?.left?.isDown) {
      body.setVelocityX(-speed);
    } else if (this.cursors?.right?.isDown) {
      body.setVelocityX(speed);
    }

    if (this.cursors?.up?.isDown) {
      body.setVelocityY(-speed);
    } else if (this.cursors?.down?.isDown) {
      body.setVelocityY(speed);
    }

    body.velocity.normalize().scale(speed);

    if (this.playerEquipOverlay) {
      this.playerEquipOverlay.setPosition(this.player.x, this.player.y);
    }

    this.updateGlowPulse();

    const overlappingComputer = this.physics.world.overlap(this.player, this.computer);

    if (overlappingComputer && !this.wasOverlappingComputer) {
      eventBus.emit("pc:open", undefined);
    }

    this.wasOverlappingComputer = overlappingComputer;

    // Hope NPC interaction
    if (this.hopeNpc) {
      const overlappingHope = this.physics.world.overlap(this.player, this.hopeNpc);
      if (overlappingHope && !this.wasOverlappingHope) {
        eventBus.emit("hope:dialog", undefined);
      }
      this.wasOverlappingHope = overlappingHope;
    }
  }

  private updatePlayerAppearance(): void {
    const nextTexture = this.getPlayerTextureKey();
    this.player.setTexture(nextTexture);
    this.scaleImageToHeight(this.player, 200);

    const hasEquipOverlay =
      this.avatarProfile.portrait.chromeOverlayUnlocked ||
      this.avatarProfile.owned.includes("portrait-chrome-equip-3") ||
      this.avatarProfile.owned.includes("NETRUNNER_male_equipement_3");

    if (this.playerEquipOverlay) {
      this.playerEquipOverlay.setVisible(hasEquipOverlay && this.textures.exists("netrunner-equip-overlay"));
      this.scaleImageToHeight(this.playerEquipOverlay, 200);
    }
  }

  private getPlayerTextureKey(): string {
    const legacyPortrait = (this.avatarProfile as AvatarProfile & { appearance?: { portrait?: string } }).appearance?.portrait;
    const selectedPortrait = legacyPortrait ?? this.avatarProfile.portrait.base;

    if (selectedPortrait === NETRUNNER_PORTRAIT_2) {
      return this.resolvePlayerMappedTexture(
        "netrunner-full-2",
        "netrunner-fallback-2",
        "/assets/ui/portraits/NETRUNNER_male_2_full.png"
      );
    }

    return this.resolvePlayerMappedTexture(
      "netrunner-full-1",
      "netrunner-fallback-1",
      "/assets/ui/portraits/NETRUNNER_male_1_full.png"
    );
  }

  private resolvePlayerMappedTexture(primaryKey: string, fallbackKey: string, expectedPath: string): string {
    if (this.textures.exists(primaryKey)) {
      return primaryKey;
    }

    console.error(
      `[ASSET ERROR] Mapping portrait->full introuvable (${expectedPath}). Fallback PNG utilise: ${fallbackKey}`
    );

    if (this.textures.exists(fallbackKey)) {
      return fallbackKey;
    }

    console.error(`[ASSET ERROR] Fallback PNG introuvable pour ${fallbackKey}.`);
    return "enforcer-patrol-1";
  }

  private scaleImageToHeight(target: Phaser.GameObjects.Image, desiredHeight: number): void {
    const sourceHeight = target.texture.getSourceImage() as { height?: number };
    const rawHeight = sourceHeight?.height ?? 1;
    const safeHeight = rawHeight > 0 ? rawHeight : 1;
    target.setScale(desiredHeight / safeHeight);
  }

  private updateGlowPulse(): void {
    const pulse = 0.86 + (Math.sin(this.time.now / 220) + 1) * 0.1;
    this.player.setAlpha(pulse);
    if (this.playerEquipOverlay?.visible) {
      this.playerEquipOverlay.setAlpha(0.58 + (Math.sin(this.time.now / 170) + 1) * 0.16);
    }
    this.enforcers.forEach((enforcer, index) => {
      const shift = index * 0.7;
      enforcer.setAlpha(0.84 + (Math.sin(this.time.now / 180 + shift) + 1) * 0.08);
    });
  }

  private addGlowFx(target: Phaser.GameObjects.Image, color: number): void {
    const postFx = (target as Phaser.GameObjects.Image & { postFX?: { addGlow?: (...args: unknown[]) => void } }).postFX;
    if (postFx?.addGlow) {
      postFx.addGlow(color, 4, 0, false, 0.08, 14);
    }
  }

  private handleEnforcerCollision(): void {
    if (this.combatCooldown) {
      return;
    }

    const profile = loadAvatarProfile();
    if (!profile.mission.mission01Completed) {
      // Combat locked until Mission 01 (OS tutorial) is completed.
      return;
    }

    this.combatCooldown = true;
    this.cameras.main.shake(220, 0.013);
    this.cameras.main.flash(180, 255, 36, 36, true);
    eventBus.emit("enforcer:detected", {
      enemyPortrait: "/assets/ui/portraits/Enforcers 1.png",
      threatLevel: "high"
    });

    this.time.delayedCall(1300, () => {
      this.combatCooldown = false;
    });
  }

  private createVignette(width: number, height: number): void {
    const textureKey = "h2s-vignette";
    if (!this.textures.exists(textureKey)) {
      const canvas = this.textures.createCanvas(textureKey, 512, 512);
      if (!canvas) {
        return;
      }
      const ctx = canvas.getContext();
      const gradient = ctx.createRadialGradient(256, 256, 100, 256, 256, 256);
      gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradient.addColorStop(0.6, "rgba(0, 0, 0, 0.1)");
      gradient.addColorStop(1, "rgba(0, 0, 0, 0.82)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 512);
      canvas.refresh();
    }

    this.vignetteImage = this.add.image(width / 2, height / 2, textureKey);
    this.vignetteImage.setDisplaySize(width, height);
    this.vignetteImage.setDepth(50);
    this.vignetteImage.setScrollFactor(0);
  }
}
