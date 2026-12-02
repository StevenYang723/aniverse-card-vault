"""Small reusable foil and paper texture tiles, generated independently of screen resolution."""
from pathlib import Path
from math import sin, cos, pi
from random import Random
from PIL import Image, ImageDraw
out=Path(__file__).resolve().parents[1]/'dist/materials'
out.mkdir(exist_ok=True)
scale=3
for grade in ('N','R','SR','SSR','UR'):
    size=128 if grade!='UR' else 192
    im=Image.new('RGBA',(size*scale,size*scale)); draw=ImageDraw.Draw(im); rng=Random(14)
    def line(points, color, width=1):
        draw.line([(round(x*scale),round(y*scale)) for x,y in points],fill=color,width=max(1,round(width*scale)))
    if grade=='N':
        for i in range(280):
            x,y=rng.randrange(size),rng.randrange(size)
            line([(x,y),(x+rng.randrange(1,4),y+rng.choice([-1,0,1]))],(104,85,66,rng.randrange(10,35)),.5)
    elif grade=='R':
        for y in range(0,size,3):
            line([(0,y),(size,y)],(255,255,255,rng.randrange(18,50)),.6)
        for x in range(-size,size,16):
            line([(x,0),(x+size,size)],(160,228,255,50),1)
    elif grade=='SR':
        for y in range(-32,size+32,16):
            for x in range(-32,size+32,32):
                x+=16*((y//16)%2)
                line([(x,y-8),(x+14,y),(x,y+8),(x-14,y),(x,y-8)],(255,235,255,100),.65)
                line([(x-14,y),(x+14,y),(x,y-8),(x,y+8)],(233,214,255,65),.5)
    else:
        for y in range(-size//4,size+size//4,4):
            pts=[(x,y+sin(x*2*pi/size*2+y*pi/36)*11+sin(x*2*pi/size*3-y*pi/48)*5) for x in range(size+1)]
            line(pts,(255,247,209,115),.67)
        step=size//2
        for y in range(0,size+1,step):
            for x in range(0,size+1,step):
                if grade=='UR':
                    for r in [12,15,18,21]:
                        pts=[]
                        for i in range(241):
                            a=i/240*2*pi;radius=r*(1+.24*cos(8*a))
                            pts.append((x+radius*cos(a),y+radius*sin(a)))
                        line(pts,(250,252,255,160),.67)
                else:
                    line([(x,y-6),(x+2,y-1),(x+6,y),(x+2,y+1),(x,y+6),(x-2,y+1),(x-6,y),(x-2,y-1),(x,y-6)],(255,250,213,185),.8)
    im.resize((size,size),Image.Resampling.LANCZOS).save(out/(grade+'.png'))
