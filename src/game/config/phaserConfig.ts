import * as Phaser from "phaser";
import { H2SHideoutScene } from "../scenes/H2SHideoutScene";

export function createPhaserConfig(parent: string): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#04070d",
    scene: [H2SHideoutScene],
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false
      }
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: window.innerWidth,
      height: window.innerHeight
    },
    render: {
      pixelArt: true,
      antialias: false,
      roundPixels: true
    }
  };
}
