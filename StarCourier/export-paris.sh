#!/bin/bash
set -eu
cd "$(dirname "$0")"
dir=/tmp/paris-master
src="$dir/p_%04d.png"
name="Un Amour de Paris - UHD"
test "$(find "$dir" -name 'p_????.png' | wc -l | tr -d ' ')" = 120
ffmpeg -v error -y -framerate 20 -start_number 1 -i "$src" -i 'Valse miniature.wav' \
-filter_complex '[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv444p10le,split=2[m][o];[o]scale=flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p10le[v]' \
-map '[m]' -map 1:a -color_primaries bt709 -colorspace bt709 -color_trc bt709 -c:v prores_ks -profile:v 5 -c:a pcm_s16le -metadata title="Un Amour de Paris • Master" "$name.mov" \
-map '[v]' -map 1:a -color_primaries bt709 -colorspace bt709 -color_trc bt709 -c:v libx265 -crf 12 -preset medium -tag:v hvc1 -x265-params log-level=error -movflags +faststart -c:a aac -b:a 256k -metadata title="Un Amour de Paris" "$name.mp4"
for f in "$name".{mp4,mov}; do
 ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames,r_frame_rate,pix_fmt,profile -of compact "$f"
 ffmpeg -xerror -v error -i "$f" -f null -
done
