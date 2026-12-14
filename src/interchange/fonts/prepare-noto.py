"""Rebuild the application asset from the unmodified OFL font in Debian fonts-noto-mono 20201225-2.

Run with Python 3, fonttools 4.61.1 and the path to NotoSansMono-Regular.ttf.
The app needs neither a system font nor Python. See LICENSES/noto-sans-mono@2.006.
"""
import base64
import hashlib
import json
from pathlib import Path
import sys
import zlib

from fontTools.ttLib import TTFont

path = Path(sys.argv[1])
data = path.read_bytes()
assert hashlib.sha256(data).hexdigest() == "6b692c4b6d15ccf59f1c1fe8d11cb8a92f51960f3e9f1f523781755a3af7e29f"
font = TTFont(path)
# One cell of a ten-pitch screenplay at 12 pt is 600/1000 em. Exclude combining
# marks and wide glyphs rather than paint them on top of adjacent letters.
glyphs = {
    chr(code): font.getGlyphID(name)
    for code, name in sorted(font.getBestCmap().items())
    if font["hmtx"][name][0] == 600 and code >= 32
}
assert len(set(glyphs.values())) == len(glyphs)
asset = {
    "length": len(data),
    "deflated": base64.b64encode(zlib.compress(data, 9)).decode("ascii"),
    "glyphs": glyphs,
}
Path(__file__).with_name("noto-mono.json").write_text(json.dumps(asset, ensure_ascii=True) + "\n")
