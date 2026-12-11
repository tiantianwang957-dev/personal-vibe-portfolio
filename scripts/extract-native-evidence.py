"""Extract original pictures, preserving their pixels and provenance."""
from pathlib import Path
from zipfile import ZipFile
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PPT = Path(r'C:\Users\wangt\Desktop\wtt\比赛\最终版 AI 解码千年漆艺基因，再造非遗数字生命 漆语智韵--AI雕漆非遗文创.pptx')
def webp(data, output, width=960):
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i','pipe:0','-vf',f'scale=min({width}\\,iw):-1','-frames:v','1','-c:v','libwebp','-quality','88',str(ROOT/'public/media'/output)],input=data,check=True)
with ZipFile(PPT) as z:
    for source,name in [('image55.png','craft-video'),('image56.png','shop'),('image57.png','model'),('image61.png','pattern-white'),('image62.png','pattern-red'),('image63.png','pattern-gold'),('image64.png','ip-gold'),('image65.png','ip-red'),('image66.png','ip-green'),('image82.png','museum'),('image104.png','workshop')]:
        webp(z.read('ppt/media/'+source),'aigc/evidence-'+name+'.webp',800)
# The original interview slide contains two adjacent campaign pictures.
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(ROOT/'public/media/weibo/ppt-creators-original.png'),'-vf','crop=140:380:937:137','-frames:v','1','-c:v','libwebp','-quality','92',str(ROOT/'public/media/weibo/creator-post.webp')],check=True)
# Remove the empty surroundings of the platform radar, retaining every label.
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(ROOT/'public/media/photography/note-diagnosis.png'),'-vf','crop=740:620:180:210','-frames:v','1','-c:v','libwebp','-quality','92',str(ROOT/'public/media/photography/diagnosis-radar.webp')],check=True)
