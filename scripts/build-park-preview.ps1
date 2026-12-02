# 将现有 APP 原型截图制作成循环展示，保留原图内容；运行后应生成 MP4 和 GIF。
$ErrorActionPreference = 'Stop'
$assetRoot = Join-Path $PSScriptRoot '../public/media/pocket-park'
$navigation = Join-Path $assetRoot 'app-navigation.jpeg'
$information = Join-Path $assetRoot 'app-information.jpeg'
$motion = Join-Path $assetRoot 'app-walkthrough.mp4'
$gif = Join-Path $assetRoot 'app-walkthrough.gif'
$poster = Join-Path $assetRoot 'app-walkthrough-poster.jpg'
$filter = @'
[0:v]scale=392:800:force_original_aspect_ratio=decrease,pad=392:800:(ow-iw)/2:(oh-ih)/2:white,crop=392:520:0:'min(280,max(0,(t-1.2)*140))',setsar=1,settb=AVTB,split=2[a][c];[1:v]scale=392:800:force_original_aspect_ratio=decrease,pad=392:800:(ow-iw)/2:(oh-ih)/2:white,crop=392:520:0:'min(280,max(0,(t-1.2)*140))',setsar=1,settb=AVTB[b];[a][b]xfade=transition=slideleft:duration=0.4:offset=4[ab];[ab][c]xfade=transition=slideright:duration=0.4:offset=8,format=yuv420p[out]
'@
& ffmpeg -hide_banner -loglevel error -y -loop 1 -framerate 15 -t 4.4 -i $navigation -loop 1 -framerate 15 -t 4.4 -i $information -filter_complex $filter -map '[out]' -t 8.4 -an -c:v libx264 -crf 18 -preset medium -movflags +faststart $motion
if ($LASTEXITCODE -ne 0) { throw 'APP 循环视频生成失败。' }
& ffmpeg -hide_banner -loglevel error -y -i $motion -filter_complex 'fps=10,split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=bayer:bayer_scale=3' -loop 0 $gif
if ($LASTEXITCODE -ne 0) { throw 'GIF 生成失败。' }
& ffmpeg -hide_banner -loglevel error -y -i $motion -frames:v 1 -q:v 2 $poster
if ($LASTEXITCODE -ne 0) { throw '动图封面生成失败。' }
Get-Item -LiteralPath $motion,$gif,$poster | Select-Object Name,Length
