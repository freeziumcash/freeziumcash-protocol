import sys,glob,struct,collections
from PIL import Image
for f in sorted(glob.glob('brand/*')+glob.glob('reference/*')):
    b=open(f,'rb').read()
    im=Image.open(f); 
    line=f"{f} size={len(b)} fmt={im.format} {im.size} mode={im.mode}"
    if b[:8]==b'\x89PNG\r\n\x1a\n':
        w,h,bd,ct=struct.unpack('>IIBB',b[16:26]); line+=f" IHDR w={w} h={h} depth={bd} colourtype={ct}"
    print(line)
    rgba=im.convert('RGBA'); px=list(rgba.getdata())
    a=collections.Counter(p[3] for p in px)
    print('  alpha: 0=%d 255=%d partial=%d'%(a.get(0,0),a.get(255,0),sum(v for k,v in a.items() if 0<k<255)))
    black_t=sum(1 for p in px if p[3]==0 and p[:3]==(0,0,0))
    print('  fully-transparent pure-black px:',black_t)
    q=collections.Counter((p[0]>>3<<3,p[1]>>3<<3,p[2]>>3<<3) for p in px if p[3]>0)
    print('  dominant:',[('#%02x%02x%02x'%k,round(v*100/len(px),1)) for k,v in q.most_common(5)])
