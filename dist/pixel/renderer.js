'use strict';
const NexusPixel = (() => {
  const {cards,size,grid} = NexusSprites;
  const {width,height,cols,rows,files,positions} = NexusFrames;
  const curated = {bg43162:'kasumi','demon-tanjiro':'tanjiro',bg3453:'conan',bg2010:'pikachu'};
  const loaded = new Map();

  function frame(c) {
    const id = c.characterId || c.id;
    if (curated[id]) {
      return {src:'art/'+curated[id]+'.png', x:0, y:0, w:width, h:height};
    }
    const tile = cards[id][0];
    const position = positions[tile];
    const slot = position % (cols*rows);
    return {
      src:'pixel/frames/'+files[Math.floor(position/(cols*rows))],
      x:(slot%cols)*width, y:Math.floor(slot/cols)*height,
      w:cols*width, h:rows*height
    };
  }

  // A single raster contains the landscape and the character. The viewBox only
  // selects a finished illustration; it never positions a separate character layer.
  function crop(f,x,y,w,h,cssClass) {
    const view = [f.x+x,f.y+y,w,h].join(' ');
    return '<svg class="'+cssClass+'" width="'+w+'" height="'+h+'" viewBox="'+view+'" preserveAspectRatio="none" overflow="hidden" focusable="false" aria-hidden="true"><image width="'+f.w+'" height="'+f.h+'" href="'+f.src+'" xlink:href="'+f.src+'"/></svg>';
  }
  function scene(c) {
    const f = frame(c);
    if (f.w===width) return '<img class="pixel-scene" src="'+f.src+'" width="'+width+'" height="'+height+'" alt="" draggable="false">';
    return crop(f,0,0,width,height,'pixel-scene');
  }
  function closeup(c) {
    return crop(frame(c),55,36,34,34,'pixel-closeup');
  }
  function figure(c) {
    const id = c.characterId || c.id;
    if(curated[id])return crop(frame(c),56,36,32,32,'pixel-figure');
    const tile = cards[id][0], cells = grid*grid, slot = tile%cells;
    const sheet = 'pixel/atlas-'+String(Math.floor(tile/cells)).padStart(3,'0')+'.png';
    return crop({src:sheet,x:0,y:0,w:grid*size,h:grid*size},
      (slot%grid)*size,Math.floor(slot/grid)*size,size,size,'pixel-figure');
  }
  function load(url) {
    if (!loaded.has(url)) {
      loaded.set(url,new Promise((resolve,reject)=>{
        const img = new Image();
        img.onload = ()=>resolve(img);
        img.onerror = ()=>{loaded.delete(url);reject(new Error('无法读取像素插图'));};
        img.src = url;
      }));
    }
    return loaded.get(url);
  }
  async function paint(ctx,c,x,y,w,h) {
    const f = frame(c), image = await load(f.src);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image,f.x,f.y,width,height,x,y,w,h);
    ctx.restore();
  }
  return Object.freeze({figure,scene,closeup,paint});
})();
