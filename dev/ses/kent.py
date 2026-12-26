"""Emukent sesleri: gerçek kayıtlar ve gerçek çalgılar. python3 dev/ses/kent.py <paketlerin klasörü>"""
import sys
from lab import *
O=(sys.argv[2] if len(sys.argv)>2 else 'public/ses')+'/'
def ui(n,x,d,p=.7,b=.08,sr=32000):save(O+n+'.mp3',fade(peak(pad(x,d),p),.001,b),sr,6)
ui('tap',src('impact-sounds/impactWood_light_001'),.14,.45)
ui('open',src('casino-audio/card-slide-1'),.3,.45)
ui('build',lay((src('opengameart/hammer-2'),0,.8),(src('opengameart/hammer-3'),.17,1),(src('impact-sounds/impactPlank_medium_001'),.36,.8)),.8,.7,.2)
ui('road',lay((src('e:step-gravel'),0,1),(src('impact-sounds/impactSoft_medium_002'),.02,.6)),.35,.5,.12)
ui('demolish',src('e:break-rock'),1.05,.75,.3)
ui('grow',lay((src('e:drawer-wood'),0,.35),(calgi([(0,12,69,84,.3),(.09,12,74,92,.3),(.18,12,78,100,.5)],.9),.04,1)),.95,.55,.4)
ui('goal',calgi([(0,45,62,96,.3),(0,46,74,84,.5),(.13,46,78,88,.5),(.26,46,81,96,.8),(.26,45,69,100,.5),(.26,12,81,80,.6)],1.5),1.5,.6,.6)
ui('bad',lay((src('e:knock-wood'),0,1)),.32,.5)
ui('coin',src('e:coins-handful'),.5,.5,.15)
ui('fire',cut(src('opengameart/siren-1'),1,1.6),1.6,.4,.5)
ui('douse',src('e:water-sizzle'),1.0,.55,.4)
ui('card',src('casino-audio/card-place-1'),.3,.6)
ui('star',calgi([(0,9,86,86,.5),(.07,9,90,90,.5),(.14,9,93,98,.9),(.14,8,81,90,.9)],1.3),1.3,.5,.6)
ui('firework',src('freesound/firework-1'),2.0,.6,.7)
ui('rank',calgi([(0,56,62,92,.15),(0,60,54,84,.15),(.16,56,66,96,.15),(.16,60,57,84,.15),(.32,56,69,104,.9),(.32,56,74,108,.9),(.32,60,62,94,.9),(.32,57,54,90,.9),(.32,47,38,104,.9)],1.9),1.9,.6,.7)
ui('jury',src('e:drum-roll'),1.4,.55,.25)
save(O+'deniz.mp3',rms(wrap(loop(even(src('e:waves-sand'),2),5,.8)),.12),32000,7)
save(O+'marti.mp3',fade(peak(cut(src('opengameart/seagull-1'),0,2.4),.5),.01,.5),32000,7)
save(O+'cirik.mp3',rms(wrap(loop(hp(even(src('opengameart/crickets-2'),2),250),9)),.06),32000,7)
# Müzik: Re majör, sakin. Klasik gitar, kontrbas, marimba, yaylı yastık. Notalar burada yazılı.
import random
CH=[[38,62,66,69,73],[35,62,66,69,71],[31,62,67,71,74],[33,61,64,69,71],[38,62,66,69,76],[30,61,66,69,73],[31,59,67,71,74],[33,62,64,69,73]]
A=[(0,78,3),(3,76,1),(4,74,4),(8,71,3),(11,74,1),(12,76,4),(16,78,2),(18,81,2),(20,83,4),(24,81,3),(27,78,1),(28,76,4),
   (32,78,3),(35,81,1),(36,86,4),(40,85,2),(42,81,2),(44,78,4),(48,79,3),(51,78,1),(52,74,4),(56,76,3),(59,73,1),(60,74,4)]
def parca(bpm,gece):
    r=random.Random(7);b=60/bpm/2;N=[];bars=16
    for m in range(bars):
        c=CH[m%8];t=m*8*b
        for i,k in enumerate([0,2,1,3,2,3,1,2]):
            if gece and i%2:continue
            N.append((t+i*b+r.uniform(0,.012),24,c[1+k]-12,58+(8 if i==0 else 0)+r.randint(-6,6),b*2.6))
        N.append((t,32,c[0],74,b*3.4));N.append((t+5*b,32,c[0]+(7 if m%2 else 12),62,b*2))
        for n in c[1:4]:N.append((t,48,n,34 if gece else 30,b*8))
    for s,n,d in A:
        for off in ((8,) if gece else (0,8)):
            if off==0 and s>=32:continue
            N.append(((off*8+s)*b+r.uniform(0,.015),11 if gece else 12,n-(12 if gece else 0),64+r.randint(-6,6),d*b))
    L=bars*8*b;x=calgi(N,L+2.5,55,stereo=True)
    n=int(L*SR);y=x[:n].copy();k=min(len(x)-n,n);y[:k]+=x[n:n+k];return y # kuyruk başa karışır: dikişsiz döngü
for ad,bpm,g in (('gunduz',88,False),('gecemuzik',72,True)):
    y=parca(bpm,g);y=y/np.sqrt((y**2).mean())*.1;y=np.concatenate([y,y[:int(.2*SR)]])
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-ar','32000','-c:a','libmp3lame','-b:a','64k',O+ad+'.mp3'],input=np.tanh(y).astype(np.float32).tobytes(),check=True)
print(sorted(used))
