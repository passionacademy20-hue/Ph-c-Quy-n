#!/usr/bin/env bash
# Dựng app Android (APK) và Windows (zip) từ mã nguồn game.
# Cần: aapt zipalign apksigner dalvik-exchange libandroid-23-java (Ubuntu), JDK, node, python3 + Pillow.
# KEYSTORE và KEYPASS là khóa ký; phải dùng lại đúng khóa cũ thì bản mới mới cập nhật đè được bản đã cài.
# ELECTRON_ZIP là tệp electron-*-win32-x64.zip tải từ trang phát hành của Electron.
set -euo pipefail
cd "$(dirname "$0")"; ROOT=$(cd .. && pwd); OUT=${OUT:-$ROOT/app/dist}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir -p "$OUT"
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}

# Tệp game, thay phông trên mạng bằng phông đóng kèm
mkdir -p "$T/assets/www"; cp -r "$ROOT"/{index.html,js,vendor} "$T/assets/www/"; cp -r fonts "$T/assets/www/fonts"
python3 - "$T/assets/www/index.html" <<'P'
import re,sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read(); s,n=re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis[^>]*>','<link rel="stylesheet" href="fonts/fonts.css">',s); assert n==1; assert 'src="http' not in s and 'href="http' not in s
open(p,'w',encoding='utf-8').write(s)
P

if [ -n "${KEYSTORE:-}" ]; then
  cp -r android/res "$T/res"
  python3 - "$T/res" <<'P'
import os,sys
from PIL import Image,ImageDraw
r=sys.argv[1]; im=Image.open('icon/icon.png').convert('RGBA')
for d,k in dict(mdpi=1,hdpi=1.5,xhdpi=2,xxhdpi=3,xxxhdpi=4).items():
    os.makedirs(f'{r}/mipmap-{d}',exist_ok=True); n=int(48*k); m=Image.new('L',(n*4,n*4),0); ImageDraw.Draw(m).rounded_rectangle((n*.16,n*.16,n*3.84,n*3.84),n*.8,fill=255)
    a=im.crop((112,112,912,912)).resize((n,n),Image.LANCZOS); a.putalpha(m.resize((n,n),Image.LANCZOS)); a.save(f'{r}/mipmap-{d}/ic_launcher.png'); q=int(108*k); im.resize((q,q),Image.LANCZOS).convert('RGB').save(f'{r}/mipmap-{d}/ic_back.png')
os.makedirs(f'{r}/mipmap-anydpi-v26',exist_ok=True)
open(f'{r}/mipmap-anydpi-v26/ic_launcher.xml','w').write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@mipmap/ic_back"/><foreground android:drawable="@android:color/transparent"/></adaptive-icon>\n')
P
  mkdir "$T/cls"; javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR" -d "$T/cls" $(find android/src -name '*.java')
  dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/cls"
  aapt package -f -M android/AndroidManifest.xml -S "$T/res" -A "$T/assets" -I "$JAR" -0 arsc -0 woff2 -F "$T/a.apk"
  (cd "$T" && aapt add a.apk classes.dex >/dev/null); zipalign -f -p 4 "$T/a.apk" "$T/b.apk"
  apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$OUT/CoTuong3D.apk" "$T/b.apk"; rm -f "$OUT/CoTuong3D.apk.idsig"
fi

if [ -n "${ELECTRON_ZIP:-}" ]; then
  D="$T/CoTuong3D"; mkdir "$D"; python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$ELECTRON_ZIP" "$D"
  rm -f "$D/resources/default_app.asar"; find "$D/locales" -type f ! -name 'vi.pak' ! -name 'en-US.pak' -delete
  mkdir "$D/resources/app"; cp desktop/{main.js,package.json} "$D/resources/app/"; cp -r "$T/assets/www" "$D/resources/app/www"; python3 -c "
from PIL import Image
im=Image.open('icon/icon.png').crop((112,112,912,912)); im.resize((256,256),Image.LANCZOS).save('$D/resources/app/icon.png'); im.resize((256,256),Image.LANCZOS).save('$T/icon.ico',sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])"
  mv "$D/electron.exe" "$D/CoTuong3D.exe"; [ -z "${RESEDIT:-}" ] || node desktop/icon.mjs "$D/CoTuong3D.exe" "$T/icon.ico"
  rm -f "$OUT/CoTuong3D-Windows.zip"; (cd "$T" && python3 -c "
import zipfile,os
z=zipfile.ZipFile('$OUT/CoTuong3D-Windows.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6)
for r,_,f in os.walk('CoTuong3D'):
    for x in f: z.write(os.path.join(r,x))
z.close()")
fi
ls -l "$OUT"
