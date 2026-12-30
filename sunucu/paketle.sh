#!/bin/sh
# public_html içine atılıp çıkarılacak tek zip'i hazırlar: vitrin site + yönetim paneli + API.
# Kullanım: sunucu/paketle.sh CIKTI.zip   (Ayar dosyası ve veriler pakete girmez.)
set -e
cd "$(dirname "$0")/.."
cikti=$(realpath -m "${1:?çıktı dosyası gerekli}"); gecici=$(mktemp -d)
cp -r site/. "$gecici/"; cp -r sunucu/api "$gecici/api"
rm -f "$cikti"; (cd "$gecici" && zip -qr -X "$cikti" .); rm -rf "$gecici"
echo "$cikti"
