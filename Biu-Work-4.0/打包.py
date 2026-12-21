from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile,ZIP_DEFLATED
from base64 import b64encode
import json, re
root=Path(__file__).resolve().parent
out=root.parent/'交付'
out.mkdir(exist_ok=True)
b=root/'Biu-Work-Standard'
brand=b/'plugins/biu-work-brand'
rest=brand/'rest'
assets=[rest/n for n in ['index.html','app.js','style.css','games.js','rules.js']]+list((rest/'music').glob('*.mp3'))+list((rest/'art').glob('*.svg'))
assert len(list((rest/'music').glob('*.mp3')))==12
def checksum(p):return sha256(p.read_bytes()).hexdigest()
def seal(p):
 (p.parent/(p.name+'.sha256')).write_text(checksum(p)+'  '+p.name+'\n')
 print(p.name,p.stat().st_size)
keys=[v.strip().strip('"').strip("'").encode() for k,_,v in (s.partition('=') for s in (b/'biu-work.env').read_text().splitlines()) if k.endswith('_KEY') and len(v)>6] if (b/'biu-work.env').exists() else []
def check(p):
 assert p.is_file() and not p.is_symlink(),p
 data=p.read_bytes()
 assert not any(k in data for k in keys) and not re.search(rb'\?token=[a-z0-9_.-]{18,}',data,re.I),p
for p in assets:check(p)
web=out/'午休时光-4.0-Web.zip'
with ZipFile(web,'w',ZIP_DEFLATED) as z:
 for p in sorted(assets):
  if p.name=='games.js':z.writestr('games.js',p.read_text().replace("location.protocol==='file:'","true"))
  else:z.write(p,p.relative_to(rest))
seal(web)
def url(p):return 'data:'+('audio/mpeg' if p.suffix=='.mp3' else 'image/svg+xml')+';base64,'+b64encode(p.read_bytes()).decode()
embedded={p.relative_to(rest).as_posix():url(p) for p in assets if p.suffix in ['.mp3','.svg']}
def read(file):return (rest/file).read_text()
js=read('app.js').replace("src:'music/'+i+'.mp3',cover:'art/m'+i+'.svg'","src:embeds['music/'+i+'.mp3'],cover:embeds['art/m'+i+'.svg']").replace('art/g${i}.svg',"${embeds['art/g'+i+'.svg']}")
s=read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>').replace('<script src="rules.js"></script><script src="games.js"></script><script src="app.js"></script>','<script>'+read('rules.js')+'</script><script>'+read('games.js')+'</script><script>'+js+'</script>')
for name in ['art/m9.svg','art/m2.svg','art/m5.svg','art/valley.svg']:s=s.replace(name,embedded[name])
s=s.replace('<script>','<script>const embeds='+json.dumps(embedded,separators=(',',':'))+';</script><script>',1)
offline=out/'午休时光-4.0.html'
offline.write_text(s)
seal(offline)
package=out/'Biu-Work-4.0.zip'
paths=[root/n for n in ['启动Biu-Work4','Agent评测报告.md','启动午休时光','.gitignore','README.md','打包.py']]
paths.extend(b/n for n in ['Start.command','Start-Web.command','THIRD_PARTY_LICENSE.txt','linux.mjs','package-lock.json','package.json','biu-work.env.example','relax-server.mjs','compose_music.py'])
paths+=list((b/'tests').glob('*.mjs'))+list((b/'tests').glob('*.py'))+list((b/'home/skills').glob('biu-work-*/SKILL.md'))
for profile in ['desktop','biu-work']:
 paths.extend(b/'home/profiles'/profile/n for n in ['cordis.yml','cordis.patch.yml','package.json'])
for name in ['biu-work-brand','biu-work-write-guard']:
 paths.extend(b/'plugins'/name/n for n in ['index.js','cordis.patch.yml','package.json'])
paths+= [brand/n for n in ['rooms.js','client.js','recommend.js','assets.js']]+[b/'plugins/biu-work-write-guard/office.js']+assets
paths += [root/'Biu-Work远程管理', b/'README.md', b/'illustrations.py']
paths += [f for f in (root/'远程网页').rglob('*') if f.is_file() and f.suffix in {'.mjs','.js','.html','.md','.conf','.example'}]
paths = list(dict.fromkeys(paths))
for p in paths:check(p)
sums=root/'SHA256SUMS'
sums.write_text(''.join(checksum(p)+'  '+str(p.relative_to(root))+'\n' for p in sorted(paths)))
with ZipFile(package,'w',ZIP_DEFLATED) as z:
 for p in sorted(paths+[sums]):z.write(p,root.name+'/'+str(p.relative_to(root)))
with ZipFile(package) as z:assert z.testzip() is None
seal(package)
