from pathlib import Path
import math,random
R=random.Random(8);u=R.uniform
out=Path(__file__).parent/'plugins/biu-work-brand/rest/art'
out.mkdir(exist_ok=True)
def svg(name,w,h,s):
 (out/(name+'.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice">{s}</svg>')
def grad(id,*cols,rad=False):
 g='radialGradient' if rad else 'linearGradient'
 opt='cx="35%" cy="25%" r="76%"' if rad else 'x2="0" y2="1"'
 return f'<{g} id="{id}" {opt}>'+''.join(f'<stop offset="{i/(len(cols)-1):.2f}" stop-color="#{v}"/>' for i,v in enumerate(cols))+f'</{g}>'
def col(c):return f'url(#{c[1:]})' if c.startswith('$') else '#'+c
def p(d,c,o=1):return f'<path d="{d}" fill="{col(c)}" opacity="{o}"/>'
def circ(x,y,r,c,o=1):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{col(c)}" opacity="{o}"/>'
def group(t,s):return f'<g transform="{t}">{s}</g>'
def line(d,c,w=2,o=1):return f'<path d="{d}" fill="none" stroke="#{c}" stroke-width="{w}" stroke-linecap="round" opacity="{o}"/>'
def rect(x,y,w,h,c,r=0):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{col(c)}"/>'
def pine(x,y,h,c):
 return group(f'translate({x} {y}) scale({h/100:.2f})',p('M-2 0V-19L-22 -13L-10 -37L-19 -32L-8 -56L-14 -52L0 -100L13 -53L7 -57L18 -34L10 -37L22 -14L2 -19V0Z',c))
def bird(x,y,s):
 return group(f'translate({x} {y}) scale({s})',line('M-11 -4 Q-3 -4 0 2 Q4 -5 12 -7','28575a',2))
s=grad('sky','86cfc9','ffeac4','ffd69f')+grad('lake','bde2cb','70bdb5','589c9e')+grad('far','739e99','bcd6bb')+grad('near','2e716f','529a8b')+rect(0,0,1400,440,'$sky')
for x,y,r in [(1000,149,124),(1000,149,96),(1000,149,70)]:
 s+=circ(x,y,r,'fff8ce',1 if r==70 else .17)
for x,y in [(623,103),(1230,80),(795,154),(1150,127),(931,70)]:
 s+=group(f'translate({x} {y})',p('M-114 5Q-60 4 -35 -1Q-9 -24 10 -10Q47 -57 86 -6L168 6Z','ffffec',.27))
s+=p('M200 214 L460 104 570 151 630 131 730 189 823 134 865 161 899 159 950 190 1030 179 1138 116 1198 164 1310 86 1400 102V270H200Z','$far')
s+=p('M0 225L546 97 680 177 709 166 862 207 995 221 1120 193 1250 134 1400 80V260H0Z','669c91',.75)
s+=rect(0,232,1400,208,'$lake')
for i in range(155):
 x=int(u(510,1380));y=int(u(238,440))
 s+=line(f'M{x} {y}h{int(u(8,110))}','f3ffea',round(u(.6,2),1),round(u(.08,.45),2))
for i in range(42):
 y=int(u(232,423));x=int(1000+u(-26,26))
 s+=line(f'M{x-int(u(0,56))} {y}h{int(u(10,90))}','ffefb8',round(u(.9,4),1),.69)
for x,y,k in [(736,63,.9),(765,85,.6),(819,76,.75),(1060,55,.66),(1090,46,.39)]:s+=bird(x,y,k)
s+=p('M0 150L584 133Q733 204 910 237H0Z','$near')
s+=p('M1070 249Q1160 219 1220 173T1400 89V249Z','$near')
for i in range(96):
 x=int(u(490,873));y=int(236-(875-x)*.18)
 s+=pine(x,y,int(u(11,70)*(900-x)/400+6),'327672')
for i in range(80):
 x=int(u(1094,1400));y=245-int((x-1090)*.18);s+=pine(x,y,int(u(16,103)*(x-1080)/270+9),'246566')
s+=p('M1400 183Q1270 212 1228 232T1065 249H1400Z','246566')
s+=p('M1400 216 Q1320 243 1210 252L1144 265 1398 272Z','255659')
# A small sailboat, reflections and distant lights
s+=group('translate(927 289)',line('M0 0V-51','4f5248',1.7)+p('M-3 -48L-27 -4H-3Z','fff7de')+p('M3 -39L22 -5H3Z','ffbc71')+p('M-31 -2H30L21 6H-23Z','184d51')+line('M-44 9h77m-45 5h32','ffe7c4',2,.8))
s+=p('M0 191 Q395 250 550 249T819 338Q673 346 580 375L560 440H0Z','337e71')
s+=p('M0 192Q350 398 630 341T944 440H0Z','21594f')
s+=p('M946 441Q1122 354 1260 371Q1345 303 1400 306V441Z','194e49')
for x,y,h in [(497,330,204),(603,357,154),(682,345,98),(720,354,72),(1231,400,154),(1310,400,263),(1366,408,353),(1157,388,94),(1298,388,131),(1400,395,218)]:
 s+=pine(x,y,h,'184d48')
for i in range(45):
 x=int(u(1010,1410));y=int(481-(x-1000)*.23-u(10,47));s+=line(f'M{x} {y+70}l7 -70','43826b',3)+circ(x+7,y,int(u(2,6)),R.choice(['ffd27f','ffeacd','de926d']))
svg('valley',1400,440,s)
def flower(x,y,r,color):
 return group(f'translate({x} {y}) scale({r/20})',''.join(group(f'rotate({a})',circ(0,-12,9,color)) for a in range(0,360,60))+circ(0,0,8,'ffc454'))
def bubble(x,y,r):
 return group(f'translate({x} {y}) scale({r/50})',circ(0,0,49,'ffffff',.36)+circ(0,0,47,'$b',.78)+line('M-32 -20Q-24 -34 -9 -36','ffffff',7)+circ(4,-37,3,'ffffff')+line('M12 39Q26 35 31 26','fff7bd',5))
for i,(a,b) in enumerate([('91dbe9','cff5f1'),('ffdf9c','ffecc7'),('65bcc6','95e6d4'),('ffc2ae','ffdfba'),('baaadb','e6e0fd')]):
 s=grad('a',a,b)+rect(0,0,400,236,'$a')
 for j in range(20):s+=circ(round(u(0,400)),round(u(0,235)),round(u(1,6)),'ffffff',.36)
 if i==0:
    s+=grad('b','ffffff','aeeeff','a9c1f9','ffe8f1',rad=True)
    for spec in [(75,138,41),(300,69,38),(188,105,77),(106,38,17),(270,183,26),(345,147,14)]:s+=bubble(*spec)
 if i==1:
    s+=p('M0 158Q103 103 207 163T400 114V236H0Z','a2c587')+p('M0 184Q150 217 275 155T400 163V236H0Z','70a786')
    for x,y,r,c in [(102,128,32,'fffdee'),(277,86,37,'f48b75'),(205,65,48,'fff9e0'),(164,131,26,'ff9872'),(328,170,22,'fff9e3')]:
        s+=line(f'M{x} 219Q{x-12} 150 {x} {y}','3a7751',6)+group(f'translate({x} {y+57})',p('M0 0 Q-41 3 -39 -27 Q-7 -28 0 0 M0 -5 Q5 -42 39 -40 Q38 -8 0 -5','398b61'))+flower(x,y,r,c)
 if i==2:
    for x,y,k in [(153,136,1.25),(269,65,-.79)]:
        s+=group(f'translate({x} {y}) scale({k} {abs(k)}) rotate(-9)',p('M-30 0Q-80 -53 -70 0 Q-81 55 -30 0','ff915d')+p('M-31 2Q-26 -70 25 -17L26 20Q-32 60 -31 2','ffab63')+p('M-49 0Q5 -64 63 0Q6 60 -49 0','fff2d1')+p('M-48 0Q-28 -24 -8 -24Q-17 0 -6 24Q-28 21 -48 0 M11 -27Q48 -21 63 0Q46 20 16 24Q28 0 11 -27','ff7744')+circ(39,-4,5,'233f45'))
    for x,y in [(201,95),(218,64),(67,39),(339,178)]:s+=circ(x,y,8,'ffffff',.52)
 if i==3:
    for x,y,r,c in [(105,126,53,'ef6354'),(275,120,59,'77944f'),(190,141,69,'ff9f31')]:
        s+=group(f'translate({x} {y})',circ(0,0,r,c)+line(f'M-{r//2} -{r//3}q6 -12 21 -14','fff7ca',9,.85)+p(f'M0 -{r-4}q-18 -45 -53 -31q14 38 53 31M0 -{r-4}q5 -49 53 -39q-8 34 -53 39','277556'))
 if i==4:
    for x,y,ang,c,n in [(101,125,-15,'fff5e8',2),(294,128,15,'f4c079',4),(187,96,4,'8a74bf',8)]:
        s+=group(f'translate({x} {y}) rotate({ang})',rect(-53,-42,106,106,'72599c',24)+rect(-53,-53,106,106,c,24)+f'<text y="23" text-anchor="middle" fill="{col("ffffff" if n==8 else "4c3972")}" font-size="68" font-weight="bold" font-family="sans-serif">{n}</text>')
 svg('g'+str(i),400,236,s)
for i,(a,b,c) in enumerate([('df9582','f7d8a4','7c4a52'),('d1c9e2','ffbf93','745679'),('7999b0','c5ebdd','1d5556'),('609fca','bce7f0','135176'),('d9bd8f','fcdeb2','815f4b'),('cb96ae','efdee7','5c476f'),('5d7094','f69486','2d365b'),('7771a2','fdceaa','383859'),('2f4166','a99fdc','1b2440'),('6d968e','bfd9ab','255041'),('f18a5f','fddc74','aa4b37'),('9dbe66','f8ed9a','436941')]):
 s=grad('a',a,b)+rect(0,0,240,240,'$a')+circ(142,92,48,'fff6dc',.84)
 for j in range(4):
    y=112+28*j
    s+=p(f'M0 {y} Q{int(u(15,100))} {y-70} 135 {y} T270 {y}V240H0Z',c,.3+j*.2)
 if i==2:
    for j in range(45):s+=line(f'M{int(u(0,250))} {int(u(0,180))}l-9 25','ffffff',2,.62)
 elif i%3==0:s+=pine(50,210,100,c)+pine(81,213,64,c)
 else:s+=bird(70,70,.9)+bird(90,55,.5)
 svg('m'+str(i),240,240,s)
