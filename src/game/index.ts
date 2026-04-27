import * as Phaser from "phaser";
import { createPhaserConfig } from "./config/phaserConfig";

export function startGame(parentId: string): Phaser.Game {
  return new Phaser.Game(createPhaserConfig(parentId));
}
