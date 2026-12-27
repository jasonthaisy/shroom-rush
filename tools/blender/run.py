"""Runs asset scripts inside Blender, in the scene "Shroom Rush" (made if missing), and prints only triangles and file sizes (up to three scripts), and errors.

    import runpy
    runpy.run_path('<repo>/tools/blender/run.py', init_globals={'SCRIPTS': ['nature'], 'WORK': '<workdir>/build'})

SCRIPTS: names without .py; leave it out for every asset script (not the templates).
WORK:    a folder outside the repo. Files then land in WORK/assets instead of the repo's assets/, and each is compared byte by byte with
         the repo's. Leave it out to write into assets/. The templates write a file only if WORK is given.
"""
import bpy, contextlib, glob, io, os, runpy, shutil, sys, time, traceback

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
work = globals().get('WORK')
names = globals().get('SCRIPTS') or [n for n in sorted(f[:-3] for f in os.listdir(HERE) if f.endswith('.py')) if n not in ('kit', 'run') and not n.startswith('template')]

place = HERE
if work:   # the scripts find assets/ from where they lie, so a copy of them writes beside itself
    work = os.path.realpath(work)
    if (work + os.sep).startswith(os.path.realpath(REPO) + os.sep):
        raise ValueError('WORK must be outside the repo')
    place = os.path.join(work, 'tools', 'blender')
    for folder in (place, *(os.path.join(work, 'assets', kind) for kind in ('monsters', 'props', 'characters'))):
        os.makedirs(folder, exist_ok=True)
    for path in glob.glob(os.path.join(HERE, '*.py')):
        shutil.copy(path, place)
    for path in glob.glob(os.path.join(REPO, 'assets', 'characters', 'character-*.glb')):   # the skeletons for heroes.py
        shutil.copy(path, os.path.join(work, 'assets', 'characters'))

# the window shows the working scene from here on: exporting and `look` both use the open scene
scene = bpy.data.scenes.get('Shroom Rush') or bpy.data.scenes.new('Shroom Rush')
bpy.context.window_manager.windows[0].scene = scene

path_before, quiet, started = list(sys.path), sys.dont_write_bytecode, time.time()
sys.dont_write_bytecode = True   # no __pycache__ in the repo
try:
    for name in names:
        log = io.StringIO()
        try:
            with contextlib.redirect_stdout(log):
                runpy.run_path(os.path.join(place, name + '.py'), init_globals={'OUT': os.path.join(work, 'assets') if work else None})
        except Exception:
            print(f'{name} FAILED\n{traceback.format_exc()[-1500:]}')
        for line in log.getvalue().splitlines():
            if 'had to repair' in line or 'bytes' in line and len(names) < 4:
                print(line)
finally:
    sys.path[:], sys.dont_write_bytecode = path_before, quiet
    sys.modules.pop('kit', None)

if work:
    same = []
    for path in sorted(glob.glob(os.path.join(work, 'assets', '*', '*.glb'))):
        if os.path.getmtime(path) < started - 1 or os.path.basename(path).startswith('character-'):
            continue
        name = os.path.relpath(path, work)
        old = os.path.join(REPO, name)
        if os.path.exists(old) and open(path, 'rb').read() == open(old, 'rb').read():
            same.append(name)
        else:
            print(name, 'DIFFERENT from the repo' if os.path.exists(old) else 'is new')
    print(len(same), 'files with the same bytes as in the repo')
print(f'{len(names)} scripts, {time.time() - started:.0f} s')
