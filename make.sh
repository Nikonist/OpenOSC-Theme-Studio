#!/bin/sh
# Rebuild everything: HTML app -> embedded data -> 32-bit Windows exe (needs python3+Pillow, clang, lld, llvm-dlltool, llvm-rc)
set -e
cd "$(dirname "$0")"
python3 build.py
cd launcher
python3 - <<'PY'
import pathlib
d=pathlib.Path('..')
data=(d/'dist/OpenOSC-Theme-Studio.html').read_bytes()
with open('app_data.c','w') as f:
    f.write('const unsigned long app_html_size=%d;\nconst unsigned char app_html[]={\n'%len(data))
    for i in range(0,len(data),32): f.write(','.join(str(b) for b in data[i:i+32])+',\n')
    f.write('0};\n')
PY
T=--target=i686-pc-windows-msvc
clang $T -ffreestanding -fno-builtin -fno-stack-protector -O1 -Wall -c launcher.c -o launcher.o
clang $T -ffreestanding -O1 -c app_data.c -o app_data.o
llvm-rc /FO app.res app.rc
lld-link /subsystem:windows,6.01 /entry:start /nodefaultlib /out:../dist/OpenOSC-Theme-Studio.exe /machine:x86 launcher.o app_data.o app.res kernel32.lib shell32.lib user32.lib /merge:.rdata=.text /filealign:512
echo built ../dist/OpenOSC-Theme-Studio.exe
