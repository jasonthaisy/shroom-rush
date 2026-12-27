"""Piece names must be unique across all prop files, or the last file to load silently replaces the first.  names.py"""
import collections, glob, json, os, struct, sys
found = collections.defaultdict(list)
for path in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', '*.glb'))):
    data = open(path, 'rb').read()
    for node in json.loads(data[20:20 + struct.unpack('<I', data[12:16])[0]])['nodes']:
        if 'mesh' in node: found[node['name'].split('__')[-1]].append(os.path.basename(path))
double = {name: files for name, files in found.items() if len(files) > 1}
print(len(found), 'pieces,', 'no name twice' if not double else f'TWICE: {double}')
sys.exit(bool(double))
