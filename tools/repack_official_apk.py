#!/usr/bin/env python3
"""Inject the TizenTube optimization JS into an official Cobalt APK.

The official APK does not ship the optimization script as a file: the loader
script is compiled into libchrobalt.so. The script replaces that loader (a
NUL-terminated JS string) with one that fetches the given URL and evaluates
it, which is how the optimization runs at document start.

The replacement must fit in the original slot, so the slot is located by
searching for the "JSDelivr is not reachable" preflight script.

Usage:
  repack_official_apk.py --source cobalt-arm64.apk --output patched.apk \
      --js-url https://example.invalid/tizentube_optimization.js
"""

import argparse
import sys
import zipfile

SO_PATH = 'lib/arm64-v8a/libchrobalt.so'
PREFLIGHT_MARKER = b'JSDelivr is not reachable'

LOADER_TEMPLATE = (
    "fetch('{url}')"
    '.then(function(r){{return r.text()}})'
    '.then(function(t){{(0,eval)(t)}})'
    '.catch(function(e){{console.error("tizentube optimization load failed",e);'
    'try{{h5vcc.tizentube.ShowAlertDialog("Error",'
    '"TizenTube optimization failed to load")}}catch(_){{}}}});'
)


def find_slot(data):
    """Return (offset, length) of the NUL-terminated preflight script."""
    marker = data.find(PREFLIGHT_MARKER)
    if marker < 0:
        sys.exit('preflight script not found: this APK layout is unsupported')
    start = data.rfind(b'\x00', 0, marker) + 1
    end = data.find(b'\x00', marker)
    if end < 0:
        sys.exit('preflight script is not NUL-terminated')
    return start, end - start


def patch_so(data, loader):
    start, length = find_slot(data)
    if len(loader) > length:
        sys.exit(f'loader is {len(loader)} bytes, slot only fits {length}')
    buf = bytearray(data)
    buf[start:start + length] = loader + b' ' * (length - len(loader))
    return bytes(buf), start, length


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--js-url', required=True)
    args = parser.parse_args()

    loader = LOADER_TEMPLATE.format(url=args.js_url).encode()
    source = zipfile.ZipFile(args.source)

    with zipfile.ZipFile(args.output, 'w') as output:
        for info in source.infolist():
            data = source.read(info.filename)
            if info.filename == SO_PATH:
                data, offset, slot = patch_so(data, loader)
                print(f'{SO_PATH}: loader {len(loader)}B in slot {slot}B '
                      f'at 0x{offset:x}')
            entry = zipfile.ZipInfo(info.filename, date_time=info.date_time)
            entry.compress_type = info.compress_type
            entry.external_attr = info.external_attr
            entry.internal_attr = info.internal_attr
            entry.create_system = info.create_system
            output.writestr(entry, data)

    print(f'wrote {args.output}')


if __name__ == '__main__':
    main()
