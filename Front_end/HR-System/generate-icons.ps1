Add-Type -AssemblyName System.Drawing

$source = "public/icons/logo.png"

$sizes = @(72,96,128,144,152,192,384,512)

foreach ($size in $sizes) {
    $img = [System.Drawing.Image]::FromFile($source)
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bmp)

    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($img, 0, 0, $size, $size)

    $output = "public/icons/icon-$size`x$size.png"
    $bmp.Save($output, [System.Drawing.Imaging.ImageFormat]::Png)

    $graphics.Dispose()
    $bmp.Dispose()
    $img.Dispose()
}

Write-Host "Icons generated successfully!"