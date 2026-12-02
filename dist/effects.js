/* The opening veil never owns game state. An interrupted or skipped animation
   leaves the IndexedDB settlement and the returned cards unchanged. */
const NexusFX = (() => {
  const order = tiers;
  const stock = {
    N:   { ink:'#9b8668', light:'#f4e9ca', duration:1100, sparks:7,  accent:'素纹纸卡' },
    R:   { ink:'#5284af', light:'#c8edff', duration:1320, sparks:16, accent:'银箔压纹' },
    SR:  { ink:'#c19541', light:'#fff0a6', duration:1650, sparks:26, accent:'金色闪光' },
    SSR: { ink:'#c58f35', light:'#ffebad', duration:1900,sparks:42, accent:'浮雕鎏金' },
    UR:  { ink:'#ab78c0', light:'#fff2c7', duration:2180,sparks:62, accent:'虹彩光刻' },
    SP:  { ink:'#aaa7d7', light:'#e4edff', duration:2580, sparks:72, accent:'碎镜星闪' }
  };
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let leaveOpen = null;
  let edition = null;

  function sparkField(host,grade,mode) {
    const tier=order.indexOf(grade), data=stock[grade];
    const positions=[];
    const count=mode==='arrival'?data.sparks:Math.ceil(data.sparks*.55);
    for(let i=0;i<count;i++){
      const angle=i*Math.PI*2/count+(Math.random()-.5)*.42;
      const speed=.49+Math.random()*.66;
      const hue=grade==='UR'?['#fbdba6','#b7ecd7','#b9dcff','#cdbaff','#ffc7cf'][i%5]:i%3?data.light:data.ink;
      const s=document.createElement('i');
      s.className='fly-speck shape-'+(i%5);
      s.style.setProperty('--travel-x',Math.cos(angle)*speed*(mode==='arrival'?190:114)+'px');
      s.style.setProperty('--travel-y',(Math.sin(angle)*speed*(mode==='arrival'?230:115)-(mode==='arrival'?12:30))+'px');
      s.style.setProperty('--twist',Math.round(Math.random()*320-160)+'deg');
      s.style.setProperty('--scale',(.45+Math.random()*(tier>=3?1.1:.7)).toFixed(2));
      s.style.setProperty('--life',(650+Math.random()*480+tier*125)+'ms');
      s.style.setProperty('--delay',(Math.random()*(mode==='arrival'?140:180))+'ms');
      s.style.setProperty('--particle',hue);
      positions.push(s);
    }
    host.append(...positions);
  }
  function mirrors(node,tier) {
    for(let i=0;i<Math.max(0,tier-1);i++){
      const ring=document.createElement('i');
      ring.className='fx-ring ring-'+i;
      node.append(ring);
    }
  }
  function framing(el,grade){
    el.dataset.fxGrade=grade;
    el.style.setProperty('--fx-ink',stock[grade].ink);
    el.style.setProperty('--fx-light',stock[grade].light);
  }
  function open(packMarkup,grade,label){
    leaveOpen?.();
    if(reduced())return Promise.resolve();
    const level=order.indexOf(grade), material=stock[grade];
    const veil=document.createElement('div');
    veil.className='opening-veil';
    framing(veil,grade);
    veil.setAttribute('role','dialog');
    veil.setAttribute('aria-label',label.open);
    veil.setAttribute('aria-modal','true');
    veil.style.setProperty('--duration',material.duration+'ms');
    veil.innerHTML='<div class="veil-well"></div><div class="opening-object"><i class="pack-halo"></i><div class="foil-ghost"></div><div class="wrapper-split"><div class="lower-half">'+packMarkup+'</div><div class="lid-half">'+packMarkup+'</div></div><i class="rip-seam"></i><div class="ribbon-seed"></div></div><button type="button" class="skip-cinema"></button>';
    const button=veil.querySelector('button');
    button.textContent=label.skip;
    document.body.append(veil);
    const world=document.querySelector('.world');
    const priorInert=world.inert;
    world.inert=true;
    const oldFocus=document.activeElement;
    button.focus({preventScroll:true});
    const seed=veil.querySelector('.ribbon-seed');
    sparkField(seed,grade,'tear');
    if(level>=2)mirrors(veil.querySelector('.opening-object'),level);
    return new Promise(resolve=>{
      let timer;
      const stop=e=>{if(e.key==='Escape'||e.key==='Enter'||e.key===' '){e.preventDefault();finish()}};
      function finish(){
        if(leaveOpen!==finish)return;
        clearTimeout(timer);leaveOpen=null;
        document.removeEventListener('keydown',stop,true);
        veil.remove();world.inert=priorInert;
        if(oldFocus?.isConnected)oldFocus.focus({preventScroll:true});
        resolve();
      }
      leaveOpen=finish;
      timer=setTimeout(finish,material.duration);
      button.addEventListener('click',finish,{once:true});
      document.addEventListener('keydown',stop,true);
    });
  }
  function arrival(card,grade) {
    edition?.remove();edition=null;
    if(!card||reduced())return;
    card.classList.add('drawn');
    const view=card.closest('.resultview');
    const burst=document.createElement('div');
    burst.className='arrival-fx';burst.setAttribute('aria-hidden','true');
    framing(burst,grade);
    const rect=card.getBoundingClientRect(), parent=view.getBoundingClientRect();
    burst.style.left=(rect.left+rect.width/2-parent.left)+'px';
    burst.style.top=(rect.top+rect.height*.44-parent.top+view.scrollTop)+'px';
    burst.innerHTML='<div class="arrival-glow"></div><div class="halo-wheel"></div>';
    mirrors(burst,order.indexOf(grade));sparkField(burst,grade,'arrival');
    view.prepend(burst);edition=burst;
    setTimeout(()=>{burst.remove();if(edition===burst)edition=null},2600);
  }
  return {open,arrival,stock,stop:()=>leaveOpen?.()};
})();
