import { World } from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import { FlowController } from './flow/flow-controller.js';
import { HeadGestureSystem } from './gestures/head-gesture-system.js';
import { Bridge, type HotLike } from './net/bridge.js';
import { LazyFollowSystem } from './overlays/lazy-follow-system.js';
import { OverlayManager } from './overlays/overlay-manager.js';
import { cafeScenario } from './scenario/cafe.js';

const sceneContainer = document.getElementById('scene-container');
if (!(sceneContainer instanceof HTMLDivElement)) {
  throw new Error('Missing #scene-container');
}

/** Without the dev server there is no moderator connection; the app still runs. */
const offlineHot: HotLike = { send: () => {}, on: () => {} };

// Create the IWSDK world from iwsdk.config.json and its active scene.
World.create(sceneContainer, projectOptions).then(async (world) => {
  world.registerSystem(LazyFollowSystem);
  world.registerSystem(HeadGestureSystem);

  if (import.meta.hot == null) {
    console.warn('[termini] no dev-server connection: moderator control and logging are off');
  }
  const bridge = new Bridge(import.meta.hot ?? offlineHot);
  const overlay = await OverlayManager.create(world, cafeScenario);
  new FlowController(world, overlay, bridge, cafeScenario).start();
});
