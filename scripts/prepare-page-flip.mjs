import { readFile, writeFile, mkdir } from 'node:fs/promises';

// 固定上游2.0.7，按需绘制、修复生命周期，并禁用翻页克隆的交互。
// 将产物纳入项目，运行网页不依赖此脚本；升级上游时必须重新检查补丁。
const root = new URL('../', import.meta.url);
let code = await readFile(
  new URL('node_modules/page-flip/dist/js/page-flip.module.js', root),
  'utf8',
);
const patches = [
  [
    'const e=Math.round((t-this.animation.startedAt)/this.animation.durationFrame);',
    'const e=Math.max(0,Math.round((t-this.animation.startedAt)/this.animation.durationFrame));',
  ],
  [
    'this.copiedElement=this.element.cloneNode(!0),this.element.parentElement.appendChild(this.copiedElement)',
    'this.copiedElement=this.element.cloneNode(!0),this.copiedElement.setAttribute("aria-hidden","true"),this.copiedElement.inert=true,this.copiedElement.dataset.flipCopy="true",this.element.parentElement.appendChild(this.copiedElement)',
  ],
  [
    'start(){this.update();const t=e=>{this.render(e),requestAnimationFrame(t)};requestAnimationFrame(t)}',
    'start(){this.stopped=false;this.frame=0;this.tick=t=>{this.frame=0;if(this.stopped)return;this.drawRequested=false;this.render(t);if(this.animation!==null||this.drawRequested||this.app.getState()!=="read")this.requestFrame()};this.update();this.invalidate()}requestFrame(){if(!this.stopped&&!this.frame&&this.tick)this.frame=requestAnimationFrame(this.tick)}invalidate(){this.drawRequested=true;this.requestFrame()}stop(){this.stopped=true;cancelAnimationFrame(this.frame);this.frame=0;this.finishAnimation()}',
  ],
  [
    'startAnimation(t,e,i){this.finishAnimation(),this.animation={frames:t,duration:e,durationFrame:e/t.length,onAnimateEnd:i,startedAt:this.timer}}',
    'startAnimation(t,e,i){this.finishAnimation(),this.animation={frames:t,duration:e,durationFrame:e/t.length,onAnimateEnd:i,startedAt:performance.now()};this.invalidate()}',
  ],
  [
    'update(){this.boundsRect=null;const t=this.calculateBoundsRect();this.orientation!==t&&(this.orientation=t,this.app.updateOrientation(t))}',
    'update(){this.boundsRect=null;const t=this.calculateBoundsRect();this.orientation!==t&&(this.orientation=t,this.app.updateOrientation(t));this.invalidate()}',
  ],
  [
    'updateState(t){this.trigger("changeState",this,t)}updatePageIndex(t){this.trigger("flip",this,t)}',
    'updateState(t){this.render.invalidate();this.trigger("changeState",this,t)}updatePageIndex(t){this.render.invalidate();this.trigger("flip",this,t)}',
  ],
  [
    'destroy(){this.app.getSettings().useMouseEvents&&this.removeHandlers(),this.distElement.remove(),this.wrapper.remove()}',
    'destroy(){this.removeHandlers(),this.distElement.remove(),this.wrapper.remove()}',
  ],
  [
    'destroy(){this.ui.destroy(),this.block.remove()}',
    'destroy(){this.render.stop(),this.ui.destroy(),this.block.remove()}',
  ],
];
for (const [before, after] of patches) {
  if (!code.includes(before) || code.indexOf(before) !== code.lastIndexOf(before))
    throw new Error('翻页库版本发生变化，请人工复核补丁。');
  code = code.replace(before, after);
}
await mkdir(new URL('src/vendor/', root), { recursive: true });
const license = await readFile(new URL('node_modules/page-flip/LICENSE', root), 'utf8');
await writeFile(
  new URL('src/vendor/page-flip.js', root),
  `/* StPageFlip 2.0.7 — on-demand rendering and lifecycle fixes by this project.\n${license}\n*/\n${code}`,
);
console.log('已生成按需绘制并修复生命周期的翻页模块。');
