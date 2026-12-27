"""Assemble two source apps for App Lab from the same web build and trajectory."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import subprocess

root = Path(__file__).resolve().parents[1]
src = root / 'arduino'
dest = root / 'apps'
dest.mkdir(exist_ok=True)
tracks = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import {tracks} from './src/cell.js'; console.log(JSON.stringify(tracks))"
], cwd=root))
duration = round(tracks[0][-1][0]*1000)
assert all(len(side) == len(tracks[0]) and round(side[-1][0]*1000) == duration for side in tracks)


def header(board, macro):
    rows = []
    for side in tracks:
        frames = []
        for t, q in side:
            assert len(q) == 9
            axes = ', '.join(str(round(x*1e6)) for x in q)
            frames.append('    {%d, {%s}}' % (round(t*1000), axes))
        rows.append('  {\n' + ',\n'.join(frames) + '\n  }')
    return f'''// Generated from web/src/cell.js. SI scaled by 1e6.
#pragma once
#include <stdint.h>
#ifndef ARDUINO_{macro}
#error Select Arduino {macro} or import the corresponding SophiRobot app.
#endif
constexpr char programId[] = "P03B1-{board}";
constexpr uint32_t durationMs = {duration};
struct Key {{ uint32_t ms; int32_t q[9]; }};
constexpr int keyCount = {len(tracks[0])};
constexpr Key tracks[2][keyCount] = {{
''' + ',\n'.join(rows) + '\n};\n'


for board, name in [('unoq', 'UNO Q'), ('ventunoq', 'VENTUNO Q')]:
    folder = 'sophi-' + name.lower().replace(' ', '-') + '/'
    path = dest / (folder[:-1] + '.zip')
    with ZipFile(path, 'w', ZIP_DEFLATED, compresslevel=4) as z:
        z.writestr(folder + 'app.yaml', f'''name: SophiRobot {name}
description: P03-B dual-arm dry run and MuJoCo workbench
icon: "🤖"
ports:
  - 7000
bricks: []
''')
        z.write(src / 'README.md', folder + 'README.md')
        for f in ['python/main.py', 'python/io_monitor.py', 'sketch/sketch.ino', 'sketch/sketch.yaml']:
            z.write(src / f, folder + f)
        z.writestr(folder + 'sketch/trajectory.h', header(board, name.replace(' ', '_')))
        z.writestr(folder + 'python/profile_q.py', f'BOARD = "{board}"\nDURATION_MS = {duration}\n')
        www = folder + 'python/www/'
        page = (root / 'index.html').read_text().replace('<head>', f'<head>\n  <meta name="sophi-board" content="{board}">')
        z.writestr(www + 'index.html', page)
        for f in ['app.js', 'style.css', 'assets/brand.svg', 'assets/geist.woff2']:
            z.write(root / f, www + f)
        for f in sorted((root / 'assets/scenes').glob('*.webp')):
            z.write(f, www + 'assets/scenes/' + f.name)
        for f in sorted((root / 'assets/studio').glob('*.jpg')):
            z.write(f, www + 'assets/studio/' + f.name)
        for f in sorted((root / 'assets/hardware').glob('*')):
            if f.suffix in ['.jpg','.png','.webp']:
                z.write(f, www + 'assets/hardware/' + f.name)
        for f in sorted((root / 'licenses').glob('*.txt')):
            z.write(f, folder + 'licenses/' + f.name)
    print('App Lab', path.name, path.stat().st_size, 'bytes')
