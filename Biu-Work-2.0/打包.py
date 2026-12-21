"""从老师的原包生成可迁移版本，只覆盖列出的源码和已检查的脱敏材料。"""
import os, re, zipfile, hashlib
from pathlib import Path
os.umask(0o077)
root = Path(__file__).resolve().parent
source = root.parent/'课堂资料'/'Biu-Work-2.0.zip'
dest = root.parent/'交付'
dest.mkdir(exist_ok=True)
sha = lambda b: hashlib.sha256(b).hexdigest()
if sha(source.read_bytes()) != '52f3e7d7177fb8a41bff55c1456e04ab921672e37b59c9f0f50b26d9f1bd439c':
    raise ValueError('原包校验失败')
prefix='Biu-Work-2.0/'
with zipfile.ZipFile(source) as z:
    data={n[len(prefix):]:z.read(n) for n in z.namelist() if n.startswith(prefix)}
data['SHA256SUMS.原版']=data.pop('SHA256SUMS')
(root/'SHA256SUMS.原版').write_bytes(data['SHA256SUMS.原版'])
for line in data['SHA256SUMS.原版'].decode().splitlines():
    digest,name=line.split('  ',1)
    if sha(data[name])!=digest: raise ValueError('原始文件校验失败')
files=['开始使用.md','课堂演示.md','进度.md','启动Biu-Work2']
folder='Biu-Work-Standard/'
files += [folder+f for f in (
  'Start.command','linux.mjs','package.json','package-lock.json',
  'home/profiles/biu-work/package.json','home/profiles/biu-work/cordis.patch.yml','home/profiles/desktop/cordis.patch.yml',
  'home/skills/biu-work-travel/SKILL.md','home/skills/biu-work-templates/SKILL.md','home/skills/biu-work-analysis/SKILL.md',
  'home/skills/biu-work-forms/SKILL.md','home/skills/biu-work-policy/SKILL.md','plugins/biu-work-write-guard/office.js',
  'plugins/biu-work-brand/client.js','tests/receipts.test.mjs','tests/acceptance.test.mjs',
  'tests/isolated-web.mjs','tests/trace.mjs','tests/read-web.mjs','tests/read-only.mjs','tests/verify-report.py','tests/test_report.py')]
files+=['验收样本/'+f+'.txt' for f in ['隔离联调','单元测试','实机脱敏记录','工作台只读核对','外部服务只读核对','界面补充检查','深圳文件核对','实机季报核对','报销期限核对']]
files+=['验收样本/'+f+'.png' for f in ['隔离期限核对','隔离独立试算','隔离办理记录','隔离拒绝','隔离授权卡','隔离沿用','隔离补充信息']]
for f in files:
    path=root/f
    if path.resolve()!=path or not path.is_file():raise ValueError('文件不是本地普通文件')
    data[f]=path.read_bytes()
for f,b in data.items():
    if f.endswith('/biu-work.env') or re.search(rb'[?&]token=[\w.-]{6,}|(?:AIHUBMIX_API_KEY|YUNFAN_OA_KEY|YUNFAN_KB_KEY)=[A-Za-z0-9_/-]{8,}',b):
        raise ValueError('请检查凭据或私密链接 '+f)
    if f.startswith('验收样本/') and f.endswith('.txt') and re.search(rb'(?:EX|TR)-\d{8}|https?://|/home/',b):raise ValueError('检查脱敏摘要')
data['.gitignore']=b'*.env\nnode_modules/\n**/home/sessions/\n**/home/storages/\n**/home/private/\n.test-*/\n'+ '办公区/\n'.encode()
manifest=''.join(sha(v)+'  '+k+'\n' for k,v in sorted(data.items()) if k!='.gitignore')
(root/'SHA256SUMS').write_text(manifest)
data['SHA256SUMS']=manifest.encode()
target=dest/'Biu-Work-2.0.zip'
with zipfile.ZipFile(target.with_suffix('.zip.tmp'),'w') as z:
    for f,b in sorted(data.items()):
        info=zipfile.ZipInfo('Biu-Work-2.0/'+f)
        info.create_system=3
        info.external_attr=(0o100700 if f.endswith(('.command','启动Biu-Work2')) else 0o100600)<<16
        z.writestr(info,b,compress_type=zipfile.ZIP_DEFLATED)
os.replace(target.with_suffix('.zip.tmp'),target)
target.with_suffix('.zip.sha256').write_text(sha(target.read_bytes())+'  '+target.name+'\n')
print('标准版与 Linux 适配，共',len(data),'份文件')
