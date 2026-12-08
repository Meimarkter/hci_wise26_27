import { World } from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import { installEmulatorMouse } from './dev/emulator-mouse.js';
import { installEmulatorRoom } from './dev/emulator-room.js';
import { FlowController } from './flow/flow-controller.js';
import { HeadGestureSystem } from './gestures/head-gesture-system.js';
import { Bridge, type HotLike } from './net/bridge.js';
import { headsetHot, openPort } from './net/channel.js';
import { LazyFollowSystem } from './overlays/lazy-follow-system.js';
import { OverlayManager } from './overlays/overlay-manager.js';
import { cafeScenario } from './scenario/cafe.js';

const sceneContainer = document.getElementById('scene-container');
if (!(sceneContainer instanceof HTMLDivElement)) {
  throw new Error('Missing #scene-container');
}

/** Without any moderator connection the app still runs. */
const offlineHot: HotLike = { send: () => {}, on: () => {} };

/**
 * Dev server: Vite's HMR WebSocket (relay + logs on the laptop).
 * Static build (GitHub Pages): BroadcastChannel to moderator.html in the same browser.
 */
function moderatorConnection(): HotLike {
  if (import.meta.hot != null) return import.meta.hot;
  const port = openPort();
  if (port == null) {
    console.warn('[ontime] no dev server and no BroadcastChannel: moderator control and logging are off');
    return offlineHot;
  }
  console.info('[ontime] static mode: open moderator.html in this browser to control the app');
  return headsetHot(port);
}

// Create the IWSDK world from iwsdk.config.json and its active scene.
World.create(sceneContainer, projectOptions).then(async (world) => {
  world.registerSystem(LazyFollowSystem);
  world.registerSystem(HeadGestureSystem);

  installEmulatorMouse(); // laptop only: no-op without the XR emulator
  installEmulatorRoom(); // laptop only: table with Tom opposite instead of the desk
  const bridge = new Bridge(moderatorConnection());
  const overlay = await OverlayManager.create(world, cafeScenario);
  new FlowController(world, overlay, bridge, cafeScenario).start();
});
