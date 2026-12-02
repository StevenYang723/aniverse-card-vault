'use strict';
const NexusPixel = (() => {
  const { cards, sceneNames, size, grid } = NexusSprites;
  const loaded = new Map();
  const curated = {bg43162:'kasumi','demon-tanjiro':'tanjiro',bg3453:'conan',bg2010:'pikachu'};
  const original = c => c.characterId || c.id;
  function assets(c) {
    const row = cards[original(c)];
    if (!row) throw new Error('Missing pixel identity: ' + c.id);
    const [index, sceneIndex] = row;
    const slot = index % (grid * grid);
    const sheet = Math.floor(index / (grid * grid));
    return {
      sheet: 'pixel/atlas-' + String(sheet).padStart(3, '0') + '.png',
      x: slot % grid,
      y: Math.floor(slot / grid),
      scene: 'pixel/' + sceneNames[sceneIndex]
    };
  }
  function figure(c) {
    const sample=curated[original(c)];
    if(sample)return '<span class="pixel-figure curated-thumb" aria-hidden="true" style="background-image:url(art/'+sample+'.png)"></span>';
    const a = assets(c);
    const vars = '--pixel-atlas:url(' + a.sheet + ');--pixel-x:' +
      (100 * a.x / (grid - 1)) + '%;--pixel-y:' + (100 * a.y / (grid - 1)) + '%';
    return '<span aria-hidden="true" class="pixel-figure" style="' + vars + '"></span>';
  }
  function scene(c) {
    const sample=curated[original(c)];
    if(sample)return '<img src="art/'+sample+'.png" alt="" draggable="false">';
    const a = assets(c);
    return '<span class="pixel-scene" aria-hidden="true" style="--pixel-landscape:url(' +
      a.scene + ')">' + figure(c) + '</span>';
  }
  function load(url) {
    if (!loaded.has(url)) {
      loaded.set(url, new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => { loaded.delete(url); reject(new Error('无法读取像素素材')); };
        img.src = url;
      }));
    }
    return loaded.get(url);
  }
  async function paint(ctx, c, x, y, w, h) {
    const sample=curated[original(c)];
    if(sample){
      const frame=await load('art/'+sample+'.png');
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(frame,x,y,w,h);ctx.restore();
      return;
    }
    const a = assets(c);
    const [portrait, landscape] = await Promise.all([load(a.sheet), load(a.scene)]);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(landscape, x, y, w, h);
    ctx.translate(x, y);
    ctx.scale(w / 144, h / 76);
    ctx.drawImage(portrait, a.x * size, a.y * size, size, size, 60, 41.36, 24, 24);
    ctx.restore();
  }
  return Object.freeze({ figure, scene, paint });
})();
