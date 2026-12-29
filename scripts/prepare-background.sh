#!/usr/bin/env bash
# Oddiy videodan ilova uchun fon tayyorlaydi (ffmpeg kerak):
#   1) <nom>.mp4       – choksiz aylanadigan, ovozsiz video (telefon uchun)
#   2) <nom>-wide.mp4  – tik videoning keng ekran uchun varianti
#   3) <nom>.jpg       – birinchi kadr (video yuklanguncha ko'rinadi)
#
# Ishlatish:  bash scripts/prepare-background.sh videom.mp4 tungi-shahar
set -euo pipefail

input=$1
name=$2
out="$(dirname "$0")/../public/backgrounds"
fade=1.5 # oxiri boshiga shuncha soniya ichida qo'shilib ketadi
mkdir -p "$out"

duration=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$input")
body=$(awk "BEGIN { print $duration - $fade }")
# Bitta kalit kadr va bir tekis sifat: aks holda har 8 soniyada va aylanish joyida rasm "sakrab" turadi.
encode=(-an -c:v libx264 -preset slow -pix_fmt yuv420p -movflags +faststart
  -x264-params "keyint=infinite:ipratio=1.0:scenecut=0")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Videoning dumi (oxirgi 1.5 soniya) boshining ustiga eritib qo'yiladi,
# shuning uchun oxirgi kadrdan keyin birinchi kadr tabiiy davom etadi.
ffmpeg -v error -y -i "$input" -filter_complex "
  [0:v]fps=30,split[a][b];
  [a]trim=0:$body,setpts=PTS-STARTPTS[start];
  [b]trim=$body,setpts=PTS-STARTPTS,format=yuva420p,fade=t=out:st=0:d=$fade:alpha=1[tail];
  [start][tail]overlay=eof_action=pass,format=yuv420p[v]" \
  -map "[v]" -an -c:v libx264 -preset veryfast -qp 0 "$work/loop.mp4" # hali siqilmagan nusxa
ffmpeg -v error -y -i "$work/loop.mp4" "${encode[@]}" -crf 21 "$out/$name.mp4"

ffmpeg -v error -y -i "$out/$name.mp4" -frames:v 1 -q:v 4 "$out/$name.jpg"

# Tik video keng ekranda juda kattalashib ketadi. Shuning uchun uning to'rtta
# nusxasini, har birini boshqa vaqtdan boshlab, yonma-yon silliq ulaymiz.
read -r w h < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$input" | tr ',' ' ')
if (( h > w )); then
  loop=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$work/loop.mp4")
  col=$(( w * 1080 / h / 2 * 2 ))         # bitta ustun kengligi (1080p da)
  step=$(( (1920 - col + 2) / 3 ))        # ustunlar orasidagi qadam
  soft=$(( col - step ))                  # ustma-ust tushadigan, eriydigan qism
  graph="[0:v]split=8[a0][b0][a1][b1][a2][b2][a3][b3];"
  for i in 0 1 2 3; do
    cut=$(awk "BEGIN { print $loop * ($i + 0.5) / 4 }") # shu joydan boshlanib, aylanib qaytadi
    graph+="[a$i]trim=$cut,setpts=PTS-STARTPTS[x$i];[b$i]trim=0:$cut,setpts=PTS-STARTPTS[y$i];"
    graph+="[x$i][y$i]concat,fps=30,scale=$col:1080"
    (( i > 0 )) && graph+=",format=yuva444p,geq=lum='p(X,Y)':cb='p(X,Y)':cr='p(X,Y)':a='255*min(1,X/$soft)'"
    graph+="[c$i];"
  done
  graph+="[c0]pad=1920:1080:0:0[p0];"
  graph+="[p0][c1]overlay=$step:0[p1];[p1][c2]overlay=$((step * 2)):0[p2];[p2][c3]overlay=$((step * 3)):0,format=yuv420p[v]"
  ffmpeg -v error -y -i "$work/loop.mp4" -filter_complex "$graph" -map "[v]" "${encode[@]}" -crf 23 "$out/$name-wide.mp4"
  ffmpeg -v error -y -i "$out/$name-wide.mp4" -frames:v 1 -q:v 4 "$out/$name-wide.jpg"
fi

ls -lh "$out" | grep "$name"
