"""Export combined Study and Online patches from the pinned GitHub review commits.
Runs only in local Git clones. No push, merge, SQL or deployment.
"""
from pathlib import Path
import argparse, subprocess, tempfile
HERE=Path(__file__).resolve().parent
STUDY_MAIN='7f836eea19345aa4bb5b3f53354da59018e30d05'
STUDY_REVIEW='92240067d4b891b0c606649f80dad1352f481b7e'
ONLINE_MAIN='06670773fe0f31d32b67791de054d74986f7a1db'
ONLINE_REVIEW='1dc5b24cefe3861271ca5552e42b770ba1048c4a'
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--study',required=True,type=Path,help='Existing ilmAI Git clone')
p.add_argument('--online',required=True,type=Path,help='Existing ilmai.online Git clone')
p.add_argument('--output',type=Path,default=HERE/'full-patches')
a=p.parse_args(); out=a.output.resolve(); out.mkdir(parents=True,exist_ok=True)

def git(repo,*args,capture=False):
    return subprocess.run(['git','-C',str(repo),*map(str,args)],check=True,text=True,capture_output=capture).stdout.strip() if capture else subprocess.run(['git','-C',str(repo),*map(str,args)],check=True)

def fetch_check(repo,main,review,branch):
    repo=repo.resolve()
    git(repo,'rev-parse','--git-dir',capture=True)
    git(repo,'fetch','origin','main',branch)
    for sha in (main,review): git(repo,'cat-file','-e',sha+'^{commit}')
    git(repo,'merge-base','--is-ancestor',main,review)
    return repo

study=fetch_check(a.study,STUDY_MAIN,STUDY_REVIEW,'review/audit-profile-security')
online=fetch_check(a.online,ONLINE_MAIN,ONLINE_REVIEW,'review/shared-study-wallet')
# Detached temporary worktrees leave existing working directories/branches untouched.
with tempfile.TemporaryDirectory(prefix='ilmai-patches-') as tmp:
    wt=Path(tmp)/'study-review'
    git(study,'worktree','add','--detach',wt,STUDY_REVIEW)
    try:
        extra=HERE/'ilmAI-remaining-study.patch'
        git(wt,'apply','--check',extra)
        git(wt,'apply','--index',extra)
        git(wt,'diff','--cached','--check',STUDY_REVIEW)
        git(wt,'diff','--cached','--binary','--full-index','--output='+str(out/'ilmAI-study-full.patch'),STUDY_MAIN)
    finally:
        # Only the temporary detached worktree created by this script is discarded.
        git(study,'worktree','remove','--force',wt)
    git(online,'diff','--binary','--full-index','--output='+str(out/'ilmAI-online-full.patch'),ONLINE_MAIN,ONLINE_REVIEW)
    for repo,base,name in [(study,STUDY_MAIN,'ilmAI-study-full.patch'),(online,ONLINE_MAIN,'ilmAI-online-full.patch')]:
        wt=Path(tmp)/name.replace('.patch','-main')
        git(repo,'worktree','add','--detach',wt,base)
        try: git(wt,'apply','--check',out/name)
        finally: git(repo,'worktree','remove',wt)
print('Full patch files generated and applicability checked:',out)
print('These contain prior review code and new Study changes, not a certified production release. Repair the Space lockfile and run the README checks before push/deploy.')
