// Render the same fixed sprite and finish when a card is saved as a PNG.
const NexusPrint = (() => {
  const ends={
    N:['#eee4cb','#c3b69d','#f7f0dc'],
    R:['#e3f3ff','#748ba8','#cde6f1','#8ca3be'],
    SR:['#ffe8a4','#d3a347','#fce6a7','#b9853b'],
    SSR:['#fff1b5','#b98336','#ffe6a6','#cba05d','#fff1c7'],
    UR:['#dfb7e2','#acdaeb','#cde6c8','#ffe3a0','#f0bbc9','#b0bee6','#dfb7e2'],
    SP:['#cfd6e7','#888da9','#e9eef7','#aea8c9','#c3d4e3','#e8e7f0']
  };
  async function loadTile(k){
    const image=new Image();image.src='materials/'+k+'.png';await image.decode();return image;
  }
  function panel(g,x,y,w,h,r,fill,edge=null,width=1){
    g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
    if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke()}
  }
  function words(g,str,x,y,size,bold=false,maxWidth=520,color='#312b30'){
    g.fillStyle=color;g.font=(bold?'700 ':'')+size+'px "Noto Sans CJK SC", sans-serif';
    g.fillText(String(str),x,y,maxWidth);
  }
  function chart(g,items){
    const cx=300,cy=839,r=96;
    const xy=(i,n)=>[cx+r*n*Math.sin(i*2*Math.PI/items.length),cy-r*n*Math.cos(i*2*Math.PI/items.length)];
    function ring(points){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()}
    g.lineWidth=1.25;g.strokeStyle='#b7ac97';
    for(const n of [.25,.5,.75,1]){ring(items.map((_,i)=>xy(i,n)));g.stroke()}
    const values=items.map((item,i)=>xy(i,Math.max(0,(item[2]??item[1])/100)));
    ring(values);g.fillStyle='#aa884940';g.fill();g.strokeStyle='#816637';g.lineWidth=2.5;g.stroke();
    items.forEach(([label,val],i)=>{
      const [x,y]=xy(i,1.16);g.textAlign=i===0?'center':i<3?'left':'right';
      words(g,label+' '+val,x,y+5,16,false,130);
      const [px,py]=values[i];g.beginPath();g.arc(px,py,3.5,0,Math.PI*2);g.fillStyle='#805e31';g.fill();
    });g.textAlign='left';
  }
  async function paint(c,props){
    const canvas=document.createElement('canvas');canvas.width=600;canvas.height=1158;
    const g=canvas.getContext('2d'),hues=ends[c.rank],metal=g.createLinearGradient(0,0,590,1140);
    hues.forEach((color,i)=>metal.addColorStop(i/(hues.length-1),color));
    panel(g,2,2,596,1154,25,metal,'#584e4d',4);
    const tile=await loadTile(c.rank==='SR'?'SSR':c.rank);
    panel(g,6,6,588,1146,22,g.createPattern(tile,'repeat'),'#fff5d7ce',2);
    panel(g,19,20,562,311,14,'#2e2a35','#352b39',4);
    g.save();g.beginPath();g.roundRect(22,23,556,305,10);g.clip();
    await NexusPixel.paint(g,c,22,23,556,305);g.restore();
    g.shadowColor='#20192d';g.shadowBlur=4;
    words(g,'NO. '+c.id.toUpperCase(),34,316,12,true,275,'#fff6da');g.shadowBlur=0;
    panel(g,19,345,562,791,16,'#f5efdf','#605444',3);
    g.save();g.globalAlpha=.105;panel(g,21,347,558,787,14,g.createPattern(tile,'repeat'));g.restore();
    panel(g,37,366,69,46,7,metal,'#aa9177',1.5);
    words(g,c.rank,43,399,25,true,57);
    words(g,c.name,118,400,37,true,377);
    g.textAlign='right';words(g,c.importance,560,400,33,true,58,'#725b40');g.textAlign='left';
    const a=props.profile,key=c.characterId||c.id;
    words(g,a.series+' · '+a.group,39,440,20,false,514,'#6f646a');
    g.fillStyle='#bbad98';g.fillRect(40,460,515,1);g.fillRect(40,539,515,1);
    const stats=a.stats;
    stats.forEach(([label,value],i)=>{g.textAlign='center';words(g,label,126+i*171,485,15,false,152,'#756d73');words(g,value,126+i*171,519,23,true,151)});
    g.textAlign='left';words(g,t('角色手记','Character notes'),40,572,15,false,510,'#806e54');
    words(g,a.story,40,602,21,true,514);
    if(a.axes)chart(g,a.axes.map((v,i)=>[v,a.values[i],(a.sizes||a.values)[i]]));
    else{
      g.strokeStyle='#a59490';g.lineWidth=2;
      for(const radius of [47,51]){g.beginPath();g.arc(300,820,radius,0,Math.PI*2);g.stroke()}
      g.textAlign='center';words(g,NexusCard.engraving(key),300,842,54,false,94,'#9a8892');
      words(g,c.work,300,911,19,true,488,'#80727c');g.textAlign='left';
    }
    panel(g,39,1038,520,44,6,metal);
    g.textAlign='center';words(g,a.tags.join('　·　'),300,1068,20,true,493);g.textAlign='left';
    words(g,c.id.toUpperCase(),40,1116,14,false,350,'#76685c');
    g.textAlign='right';words(g,props.brand,560,1116,14,true,150,'#76685c');
    g.save();g.beginPath();g.roundRect(4,4,592,1150,22);g.clip();
    if(c.rank==='SP'){
      for(const [i,f] of NexusCard.facets(key).entries()){
        g.beginPath();f.tri.forEach(([u,v],j)=>j?g.lineTo(u*6,v*11.58):g.moveTo(u*6,v*11.58));g.closePath();
        g.fillStyle='rgba(196,193,242,'+(i%8===0?.17:.036)+')';g.fill();
        if(i%17===0){
          const x=f.x*6,y=f.y*11.58;g.fillStyle='#fffdf2';g.beginPath();
          for(let j=0;j<8;j++){const radius=j%2?1.9:8,angle=j*Math.PI/4;j?g.lineTo(x+radius*Math.cos(angle),y+radius*Math.sin(angle)):g.moveTo(x+radius,y)}
          g.closePath();g.fill();
        }
      }
    }else if(['SR','SSR','UR'].includes(c.rank)){
      const shine=g.createLinearGradient(0,200,600,535),tones=c.rank==='UR'?['#fcb7d542','#f8ed9a55','#9fdfce52','#a5c9ef44','#d2a7e73b']:['#fff0a524','#ffe09155','#ffeca126'];
      shine.addColorStop(.25,'#ffffff00');tones.forEach((tone,i)=>shine.addColorStop(.32+i*.37/(tones.length-1),tone));shine.addColorStop(.76,'#ffffff00');
      g.fillStyle=shine;g.fillRect(0,0,600,1158);
    }
    g.restore();return canvas;
  }
  return {paint};
})();
