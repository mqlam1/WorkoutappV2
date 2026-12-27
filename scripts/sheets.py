"""Rebuild mobile animation sheets and still previews. Run with Python, Pillow and Blender."""
from pathlib import Path
import subprocess,tempfile,math
from PIL import Image
root=Path(__file__).resolve().parents[1]/'assets/moves'
for video in root.glob('*.mp4'):
    with tempfile.TemporaryDirectory() as tmp:
        code=f"""import bpy
s=bpy.context.scene
s.view_settings.view_transform='Standard'
r=s.render
r.fps=30
st=s.sequence_editor_create().strips.new_movie('Demo',{str(video)!r},1,1)
el=st.elements[0]
r.resolution_x=el.orig_width
r.resolution_y=el.orig_height
r.resolution_percentage=100
r.image_settings.file_format='PNG'
r.image_settings.compression=1
r.filepath='{tmp}/'
s.frame_end=st.frame_duration
bpy.ops.render.render(animation=True)"""
        subprocess.run(['/Applications/Blender.app/Contents/MacOS/Blender','-b','--factory-startup','--python-exit-code','1','--python-expr',code],check=True)
        frames=sorted(Path(tmp).glob('*.png'))
        w,h=Image.open(frames[0]).size
        cols=math.ceil(math.sqrt(len(frames)*h/w))
        rows=math.ceil(len(frames)/cols)
        width=min(4096//cols, int(4096/rows*w/h),w)//4*4
        height=round(width*h/w)
        sheet=Image.new('RGB',(width*cols,height*rows))
        for i,path in enumerate(frames):
            with Image.open(path) as img:
                sheet.paste(img.resize((width,height)),(width*(i%cols),height*(i//cols)))
        sheet.save(video.with_suffix('.jpg'),quality=89)
        Image.open(frames[len(frames)//2 if video.stem in ['bird-dog','jumping-jack'] else 0]).convert('RGB').save(root/(video.stem+'-still.jpg'),quality=92)
        print('SHEET',video.stem,len(frames),cols,rows,width,height,flush=True)
