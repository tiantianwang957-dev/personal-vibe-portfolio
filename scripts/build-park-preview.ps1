param([string[]]$Only = @())
# 将三组现有 APP 原型截图制作成循环展示，保留原图内容；运行后应生成 MP4、GIF 和封面。
$ErrorActionPreference = 'Stop'
$assetRoot = Join-Path $PSScriptRoot '../public/media/pocket-park'
$previews = @(
    @{ Name='app-walkthrough'; First='app-navigation.jpeg'; Second='app-information.jpeg' },
    @{ Name='activities-walkthrough'; First='app-activities.jpeg'; Second='app-sports.jpeg' },
    @{ Name='feedback-walkthrough'; First='app-feedback.jpeg'; Second='app-profile.jpeg' }
)
$filter = @'
[0:v]scale=392:800:force_original_aspect_ratio=decrease,pad=392:800:(ow-iw)/2:(oh-ih)/2:white,crop=392:520:0:'min(280,max(0,(t-1.2)*140))',setsar=1,settb=AVTB,split=2[a][c];[1:v]scale=392:800:force_original_aspect_ratio=decrease,pad=392:800:(ow-iw)/2:(oh-ih)/2:white,crop=392:520:0:'min(280,max(0,(t-1.2)*140))',setsar=1,settb=AVTB[b];[a][b]xfade=transition=slideleft:duration=0.4:offset=4[ab];[ab][c]xfade=transition=slideright:duration=0.4:offset=8,format=yuv420p[out]
'@
foreach ($preview in $previews) {
if ($Only.Count -gt 0 -and $preview.Name -notin $Only) { continue }
$navigation = Join-Path $assetRoot $preview.First
$information = Join-Path $assetRoot $preview.Second
$motion = Join-Path $assetRoot ($preview.Name + '.mp4')
$gif = Join-Path $assetRoot ($preview.Name + '.gif')
$poster = Join-Path $assetRoot ($preview.Name + '-poster.jpg')
& ffmpeg -hide_banner -loglevel error -y -loop 1 -framerate 15 -t 4.4 -i $navigation -loop 1 -framerate 15 -t 4.4 -i $information -filter_complex $filter -map '[out]' -t 8.4 -an -c:v libx264 -crf 18 -preset medium -movflags +faststart $motion
if ($LASTEXITCODE -ne 0) { throw 'APP 循环视频生成失败。' }
& ffmpeg -hide_banner -loglevel error -y -i $motion -filter_complex 'fps=10,split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=bayer:bayer_scale=3' -loop 0 $gif
if ($LASTEXITCODE -ne 0) { throw 'GIF 生成失败。' }
& ffmpeg -hide_banner -loglevel error -y -i $motion -frames:v 1 -q:v 2 $poster
if ($LASTEXITCODE -ne 0) { throw '动图封面生成失败。' }
Get-Item -LiteralPath $motion,$gif,$poster | Select-Object Name,Length
}
