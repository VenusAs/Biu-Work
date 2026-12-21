"""Original procedural instrumental music and field-like soundscapes for BiuWork, numpy + lameenc."""
import numpy as np, lameenc
from pathlib import Path
out=Path(__file__).parent/'plugins/biu-work-brand/rest/music'
out.mkdir(exist_ok=True)
fs=32000
pi=np.pi
for k in range(12):
 rng=np.random.default_rng(k+74)
 beat=60/[70,82,72,72,64,77,80,86,54,62,94,102][k]
 dur=beat*96
 n=int(fs*dur)
 a=np.zeros(n)
 def sound(t,v):
    i=int(fs*t); m=min(len(v),n-i)
    if m>0:a[i:i+m]+=v[:m]
 def note(start,midi,vol,length,kind):
    t=np.arange(int(fs*length))/fs
    f=440*2**((midi-69)/12)
    z=2*pi*t*f
    if kind=='pad':
        y=(np.sin(z)+.38*np.sin(z*1.003)+.23*np.sin(z*2.001))*np.sin(t*pi/length)**1.7
    elif kind=='bass':
        y=(np.sin(z)+.16*np.sin(z*2))*np.exp(-t*2/length)*(1-np.exp(-t*22))
    else:
        y=(np.sin(z)+.26*np.sin(z*2.001)*np.exp(-t*1.8)+.11*np.sin(z*3.003)*np.exp(-t*4)+.05*np.sin(z*4.009)*np.exp(-t*6))
        if kind=='bell':y+=.16*np.sin(2.38*z)*np.exp(-t*2)
        y*=np.exp(-t*(2.8 if kind=='pluck' else 1.4))*(1-np.exp(-t*(35 if k in [8,9] else 150)))
    y*=np.minimum(1,(length-t)*12)
    sound(start,vol*y)
 def noise(alpha):
    freq=np.fft.rfftfreq(n,1/fs)
    spec=(rng.normal(size=len(freq))+1j*rng.normal(size=len(freq)))/(freq+65)**alpha
    spec[freq>9800]=0
    y=np.fft.irfft(spec,n);return y/np.std(y)
 if k in [2,3]:
    t=np.arange(n)/fs
    if k==2:
        a+=.126*noise(.67)*(.85+.1*np.sin(.49*t)+.05*np.sin(1.33*t))+.015*noise(.04)
        for at in rng.uniform(0,dur,3100):
            tt=np.arange(2400)/fs;f=rng.uniform(500,2700)
            sound(at,rng.uniform(.01,.115)*np.sin(2*pi*f*tt*(1+tt*3))*np.exp(-tt*83)*(1-np.exp(-tt*970)))
    else:
        tide=.5+.34*np.sin(2*pi*t/9+.45*np.sin(t*.3))+.15*np.cos(t*.51)
        a+=noise(1.13)*(.053+.14*tide)+noise(.5)*(.014+.115*tide**2)
 else:
    key=[60,62,0,0,57,63,58,55,53,61,60,62][k]
    chords=[(0,4,7,11),(-3,0,4,7),(-5,-1,2,7),(-7,-3,0,4),(2,5,9,12),(4,7,11,14)]
    prog=[[0,5,1,3,4,2,3,0],[3,2,1,0,3,4,2,0],[1,3,0,2,4,1,3,0]][k%3]
    rhythm=[0,1,1.5,2.5,3] if k>=10 else [0,.75,1.5,2.5] if k in [6,7] else [0,1.5,2,3]
    for b in range(24):
        c=chords[prog[b%8]]
        at=b*beat*4
        for j,v in enumerate(c):
            note(at+j*.036,key+v,.15 if k in [8,9] else .076,beat*5.8,'pad')
        note(at,key+c[0]-12,.24,beat*3.9,'bass')
        if k not in (8,9):
            for j in range(8):
                q=[0,2,1,2,3,2,1,2][j if k%2 else (j+2)%8]
                note(at+j*beat/2,key+c[q],(.135 if k in [4,5] else .065)*rng.uniform(.6,1),2.7,'piano')
        for j,r in enumerate(rhythm):
            if (b%4==3 and j>1) or (k in (8,9) and j not in [0,3]) or (j and rng.random()<.18):continue
            m=key+12+c[([2,1,3,2,0][j]+(b%4)+k+(b//8==1))%4]
            note(at+r*beat,m,.16*rng.uniform(.72,1.12),4,'bell' if k in [0,8,11] else 'pluck' if k in [1,10] else 'piano')
        if k in [6,7,10,11]:
            for j in range(4):
                tt=np.arange(int(fs*.31))/fs
                if j%2==0 or k>=10:sound(at+j*beat,.23*np.sin(2*pi*(54*tt+2*(1-np.exp(-35*tt))))*np.exp(-tt*14))
                if j%2:sound(at+j*beat,.053*rng.normal(size=len(tt))*np.exp(-tt*28))
                sound(at+(j+.52)*beat,.019*np.diff(rng.normal(size=len(tt)+1))*np.exp(-tt*62))
    for ms,g in [(.217,.145),(.371,.09),(.631,.065)]:
        shift=int(ms*fs);a[shift:]+=g*a[:-shift]
 a[:fs]*=np.linspace(0,1,fs);a[-2*fs:]*=np.linspace(1,0,2*fs)
 a=np.tanh(a*.155/np.sqrt(np.mean(a*a)))*.88
 enc=lameenc.Encoder();enc.set_bit_rate(80);enc.set_in_sample_rate(fs);enc.set_channels(1);enc.set_quality(3)
 (out/f'{k}.mp3').write_bytes(enc.encode((a*32767).astype('<i2').tobytes())+enc.flush())
 print(k,round(dur),flush=True)
