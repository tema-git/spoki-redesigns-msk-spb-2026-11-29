import * as THREE from './vendor/three.module.js';
import { mountScene } from './stadium.mjs';

const stage = document.querySelector('#hero-model');
if (stage) {
  const release = mountScene(stage, { THREE });
  window.addEventListener('pagehide', event => { if (!event.persisted) release(); }, { once: true });
}
