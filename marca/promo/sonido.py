"""Sonido original del promo (síntesis, sin muestras ni licencias): python3 sonido.py salida.wav"""
import sys, wave, numpy as np
R=48000; D=21.0; N=int(R*D); mezcla=np.zeros((N,2)); az=np.random.default_rng(7)
def pon(x,t,g=1,pan=0):
    i=int(t*R); x=x[:N-i]; mezcla[i:i+len(x),0]+=x*g*min(1,1-pan); mezcla[i:i+len(x),1]+=x*g*min(1,1+pan)
T=lambda d:np.arange(int(R*d))/R
def filtro(x,fc):                       # paso bajo de un polo, dos veces, con corte variable
    a=1-np.exp(-2*np.pi*np.broadcast_to(fc,x.shape)/R); y=x.copy()
    for _ in range(2):
        e=0.; o=np.empty_like(y)
        for k in range(len(y)): e+=a[k]*(y[k]-e); o[k]=e
        y=o
    return y
def cuerda(f,d=1.6,b=.6): t=T(d); return sum(np.sin(2*np.pi*f*n*t)*b**n*np.exp(-t*(2.2+n*1.7)) for n in range(1,7))*np.minimum(1,t*400)
def campo(fs,d): t=T(d); e=np.minimum(1,t/1.2)*np.minimum(1,(d-t)/1.0); return sum(np.sin(2*np.pi*f*t+.6*np.sin(2*np.pi*.13*t+i))+.4*np.sin(2*np.pi*f*1.003*t) for i,f in enumerate(fs))*e/len(fs)
def papel(d=.45): t=T(d); return filtro(az.standard_normal(len(t)),900+2600*np.sin(np.pi*t/d))*np.sin(np.pi*t/d)**1.5
def golpe(f=62,d=.7): t=T(d); return np.sin(2*np.pi*(f*t+26*(1-np.exp(-t*28))/28*3))*np.exp(-t*6.5)
def tic(): t=T(.09); return (np.sin(2*np.pi*1900*t)+.6*np.sin(2*np.pi*2870*t))*np.exp(-t*70)
def tubo(d,sube):                       # zumbido de lámpara fluorescente con chispazo
    t=T(d); z=sum(np.sin(2*np.pi*120*n*t+n)/n for n in (1,2,3,5,7)); v=np.sin(np.pi*np.clip(t/d,0,1))**.7
    aire=filtro(az.standard_normal(len(t)),(500+3800*(t/d if sube else 1-t/d))); return (z*.16+aire*1.3)*v
# base: re menor bajo la duda, re mayor cuando vuelve la luz
pon(campo([73.4,110,146.8,174.6],5.4),0,.16); pon(campo([73.4,116.5,146.8,220],7.6),4.9,.17); pon(campo([98,146.8,196,233],4.6),12,.15); pon(campo([73.4,146.8,185,220,293.7],4.9),16.1,.2)
for k in range(8): pon(golpe(55,.35),2.1+k*.25+0*k,.10+.018*k)        # pulso que crece hasta la lámpara; se corta antes de encender
pon(papel(.5),0,.5); pon(papel(.6),1.8,.28)
pon(tic(),3.92,.5); pon(tic(),4.0,.35); pon(tubo(1.35,False),3.9,.55)
for i,f in enumerate((587.3,880,1174.7)): pon(cuerda(f,2.2,.45),4.6+i*.05,.20,(-.3,0,.3)[i])
pon(papel(1.0),5.3,.35); pon(golpe(48,1.2),6.02,.75); pon(cuerda(293.7,2),6.02,.18); pon(papel(.9),8.55,.35)
for n,f in enumerate((293.7,349.2,440)): t=9.35+n*.62; pon(cuerda(f,1.5),t,.30,(-.25,0,.25)[n]); pon(golpe(70,.3),t,.32)
pon(papel(.6),12.05,.5); pon(golpe(46,1.1),12.55,.8); pon(cuerda(146.8,2),12.55,.28)
pon(tubo(1.0,True),15.85,.5)
for t,f in ((16.8,293.7),(17.1,370),(17.4,440),(17.7,587.3)): pon(cuerda(f,2),t,.24)
pon(papel(.6),18.1,.45); pon(golpe(58,.9),18.6,.6)
for i,f in enumerate((293.7,440,587.3,740)): pon(cuerda(f,2.4,.5),18.95+i*.06,.24,(-.3,-.1,.1,.3)[i])
f=np.ones(N); k=int(.45*R); f[-k:]=np.linspace(1,0,k)**1.5; mezcla*=f[:,None]; mezcla=np.tanh(mezcla/np.abs(mezcla).max()*1.25)*.7
with wave.open(sys.argv[1],'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((mezcla*32767).astype('<i2').tobytes())
