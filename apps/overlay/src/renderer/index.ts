import { initApp } from './app';

const canvas = document.getElementById('anima-canvas') as HTMLCanvasElement;
if (canvas) {
  initApp(canvas);
}
