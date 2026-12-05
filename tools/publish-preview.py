#!/usr/bin/env python3
"""Promote a reviewed content/media snapshot, never preview code. Run from a clean main checkout."""
import argparse
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path

CONTENT = {f'content/{name}.json' for name in ('about','contact','design','home','portfolio','portfolio-order','seo','site-settings','skills')}
ROOT = {'.htaccess','index.html','about.html','skills.html','contact.html','portfolio/index.html','favicon.ico','robots.txt','sitemap.xml','render-page.php','release-status.php'}
RUNTIME = ('api/','css/','js/','lib/','design-editor/','publish/')
MANAGED = ('content/projects/','content/categories/','content/companies/','assets/images/','assets/downloads/')
IGNORED = {'.pages.yml','content/cms-test.json'}

def git(*args):
    return subprocess.check_output(['git',*args])

def managed(p):
    return p in CONTENT or p.startswith(MANAGED)

def runtime(p):
    return p in ROOT or p.startswith(RUNTIME)

def validate_path(p):
    if any(ord(c)<32 or ord(c)==127 or c=='\\' for c in p):
        raise ValueError(f'Invalid managed filename: {p!r}')
    for part in p.split('/'):
        if not part or part.startswith('.') or re.search(r'\.(?:php[0-9]*|phtml|phar|cgi|pl|shtml|asp|aspx|jsp|exe|sh)(?:\.|$)',part,re.I):
            raise ValueError(f'Unsafe managed filename: {p!r}')
    if p.startswith('content/') and p not in CONTENT and not re.fullmatch(r'content/(projects|categories|companies)/[^/]+\.json',p):
        raise ValueError(f'Unexpected content path: {p!r}')
    if p.startswith('assets/images/') and not re.search(r'\.(?:jpe?g|png|webp|gif|avif)\Z',p,re.I):
        raise ValueError(f'Unsupported image: {p!r}')
    if p.startswith('assets/downloads/') and not re.search(r'\.pdf\Z',p,re.I):
        raise ValueError(f'Unsupported document: {p!r}')

def tree(ref):
    result={}
    for line in git('ls-tree','-r','-z',ref).split(b'\0'):
        if not line:continue
        info,path=line.split(b'\t',1);mode,kind,oid=info.decode('ascii').split(' ')
        p=path.decode('utf-8')
        result[p]=(mode,kind,oid)
    return result

def blob(item):
    mode,kind,oid=item
    if kind!='blob' or mode not in ('100644','100755'):
        raise ValueError('Only regular files can be published')
    return git('cat-file','blob',oid)

def strict_json(data):
    def reject_constant(value):raise ValueError(f'Invalid JSON constant: {value}')
    obj=json.loads(data,parse_constant=reject_constant)
    if not isinstance(obj,dict):raise ValueError('CMS JSON must be an object')

def snapshot(files):
    if missing:=(ROOT|CONTENT)-files.keys():raise ValueError(f'Missing release files: {sorted(missing)}')
    for prefix in RUNTIME:
        if not any(p.startswith(prefix) for p in files):raise ValueError(f'Missing runtime directory: {prefix}')
    h=hashlib.sha256()
    for p in sorted((p for p in files if managed(p) or runtime(p)),key=lambda p:p.encode('utf-8')):
        if managed(p):validate_path(p)
        data=blob(files[p])
        if p.startswith('content/'):
            strict_json(data)
        h.update(p.encode('utf-8')+b'\0'+hashlib.sha256(data).hexdigest().encode('ascii')+b'\n')
    return h.hexdigest()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--source',required=True,help='Pinned preview commit SHA (fetched by workflow)')
    parser.add_argument('--expected',required=True,help='Reviewed release SHA256 fingerprint')
    parser.add_argument('--check-only',action='store_true')
    args=parser.parse_args()
    if not re.fullmatch(r'[0-9a-f]{40}',args.source) or not re.fullmatch(r'[0-9a-f]{64}',args.expected):raise ValueError('Invalid preview snapshot identifier')
    if git('status','--porcelain','--untracked-files=normal').strip():raise ValueError('Publishing requires a clean working tree')
    base=git('rev-parse','HEAD').decode().strip();prod=tree(base);preview=tree(args.source)
    # Reject code differences, including configuration in managed directories with an unsafe path.
    code=lambda files:{p:v for p,v in files.items() if not managed(p) and p not in IGNORED}
    if code(prod)!=code(preview):
        diffs=sorted(p for p in code(prod).keys()|code(preview).keys() if code(prod).get(p)!=code(preview).get(p))
        raise ValueError('Preview and production code differ; developer must synchronize branches first: '+', '.join(diffs[:12]))
    for p in prod:
        if managed(p):validate_path(p);blob(prod[p])
    if snapshot(preview)!=args.expected:raise ValueError('Preview changed or deployment is not current. Refresh and review again.')
    if args.check_only:print('Reviewed snapshot and production code verified; no files changed.');return
    for p in sorted(p for p in prod if managed(p) and p not in preview):Path(p).unlink()
    for p in sorted(p for p in preview if managed(p)):
        if prod.get(p)==preview[p]:continue
        dest=Path(p);dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(blob(preview[p]));dest.chmod(0o644)
    # Explicitly stage only the configured content and media paths, never code or config.
    for p in sorted(p for p in prod.keys()|preview.keys() if managed(p) and prod.get(p)!=preview.get(p)):
        git('add','--',p)
    staged=git('diff','--cached','--name-only','-z').split(b'\0')
    if any(not managed(p.decode('utf-8')) for p in staged if p):raise ValueError('Unexpected staged file')
    # Verify the index exactly matches the requested runtime snapshot before committing.
    staged_tree=git('write-tree').decode().strip()
    if snapshot(tree(staged_tree))!=args.expected:raise ValueError('Staged release does not match the reviewed preview')
    print(f'Prepared reviewed preview {args.source[:12]} ({args.expected[:12]}).')

if __name__=='__main__':main()
