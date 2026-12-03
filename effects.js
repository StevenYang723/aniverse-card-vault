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
    SP:  { ink:'#86bdd8', light:'#f3fdff', duration:2580, sparks:72, accent:'钻石切面' }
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
  function open(packMarkup,grade,label,featuredCard=null){
    leaveOpen?.();
    if(reduced())return Promise.resolve(false);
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
      const stop=e=>{if(e.key==='Escape'||e.key==='Enter'||e.key===' '){e.preventDefault();finish(true)}};
      function finish(skipped=true){
        if(leaveOpen!==finish)return;
        clearTimeout(timer);leaveOpen=null;
        document.removeEventListener('keydown',stop,true);
        veil.remove();world.inert=priorInert;
        if(oldFocus?.isConnected)oldFocus.focus({preventScroll:true});
        resolve(skipped);
      }
      leaveOpen=finish;
      timer=setTimeout(()=>{
        if(!featuredCard){finish(false);return}
        const stage=document.createElement('div');
        stage.className='ten-feature resultview';stage.inert=true;
        stage.innerHTML=featuredCard;
        veil.replaceChildren(stage,button);
        const card=stage.querySelector('.paper-card');
        veil.setAttribute('aria-label',card.getAttribute('aria-label'));
        button.focus({preventScroll:true});
        arrival(card,grade);
        timer=setTimeout(()=>finish(false),1700);
      },material.duration);
      button.addEventListener('click',()=>finish(true),{once:true});
      document.addEventListener('keydown',stop,true);
    });
  }
  // The caller owns the draw. Ending this sequence only resolves its Promise.
  async function upgrade(baseCardMarkup,spCardMarkup,labels={}){
    leaveOpen?.();
    const copy={open:'SP 卡面升级',base:'原始卡面',sp:'SP · 钻石切面',skip:'跳过',...labels};
    const calm=reduced(),world=document.querySelector('.world'),priorInert=world?.inert;
    const priorFocus=document.activeElement,veil=document.createElement('div');
    veil.className='diamond-upgrade';
    veil.dataset.phase='base';framing(veil,'SP');
    veil.setAttribute('role','dialog');veil.setAttribute('aria-modal','true');
    veil.setAttribute('aria-label',copy.open);
    veil.innerHTML='<div class="diamond-stage" inert aria-hidden="true"><div class="diamond-aura"></div><i class="diamond-orbit"></i><i class="diamond-orbit small"></i><div class="upgrade-base"></div><div class="upgrade-front"></div><i class="diamond-scan"></i><span class="diamond-dust"></span></div><p class="upgrade-label" role="status" aria-live="polite"></p><button type="button" class="skip-cinema"></button>';
    const base=veil.querySelector('.upgrade-base'),front=veil.querySelector('.upgrade-front');
    const status=veil.querySelector('.upgrade-label'),button=veil.querySelector('.skip-cinema');
    base.innerHTML=baseCardMarkup;front.innerHTML=spCardMarkup;
    button.textContent=copy.skip;status.textContent=copy.base;
    document.body.append(veil);if(world)world.inert=true;
    button.focus({preventScroll:true});
    return new Promise(resolve=>{
      const timers=[];
      function finish(skipped=true){
        if(leaveOpen!==finish)return;
        leaveOpen=null;timers.forEach(clearTimeout);
        document.removeEventListener('keydown',key,true);veil.remove();
        if(world)world.inert=priorInert;
        if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});
        resolve(skipped);
      }
      function key(e){
        if(e.key==='Tab'){e.preventDefault();button.focus();return}
        if(e.key==='Escape'||e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();finish()}
      }
      function reveal(){
        veil.dataset.phase='diamond';status.textContent=copy.sp;
        if(!calm)sparkField(veil.querySelector('.diamond-dust'),'SP','upgrade');
      }
      leaveOpen=finish;
      if(!calm)timers.push(setTimeout(()=>{veil.dataset.phase='charge'},1080));
      timers.push(setTimeout(reveal,calm?420:1520),setTimeout(()=>finish(false),calm?890:2850));
      button.addEventListener('click',()=>finish(true),{once:true});document.addEventListener('keydown',key,true);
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
  return {open,arrival,upgrade,stock,stop:()=>leaveOpen?.()};
})();
