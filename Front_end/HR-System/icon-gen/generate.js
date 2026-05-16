const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const inputFile = path.join(__dirname, '..', 'public', 'icons', 'logo_hr.png');
const outDir = path.join(__dirname, '..', 'public', 'icons');
const faviconOut = path.join(__dirname, '..', 'public', 'favicon.ico');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];

async function generate() {
    try {
        console.log('Generating icons...');
        
        // Ensure outDir exists
        if (!fs.existsSync(outDir)) {
            fs.mkdirSync(outDir, { recursive: true });
        }

        const image = sharp(inputFile);
        const metadata = await image.metadata();

        for (const size of sizes) {
            // For PWA maskable icons, we want 20% padding around the image.
            // So the actual logo will take up 60% of the image size.
            const padding = Math.floor(size * 0.2);
            const innerSize = size - (padding * 2);

            await sharp({
                create: {
                    width: size,
                    height: size,
                    channels: 4,
                    background: { r: 15, g: 23, b: 42, alpha: 1 } // #0f172a (theme background)
                }
            })
            .composite([
                {
                    input: await sharp(inputFile)
                        .resize({
                            width: innerSize,
                            height: innerSize,
                            fit: 'contain',
                            background: { r: 0, g: 0, b: 0, alpha: 0 }
                        })
                        .toBuffer(),
                    gravity: 'center'
                }
            ])
            .png()
            .toFile(path.join(outDir, `icon-${size}x${size}.png`));
            
            console.log(`Created icon-${size}x${size}.png`);
        }

        // Create favicon (typically 32x32)
        // Just resize and save as PNG but name it .ico (browsers accept PNG as favicon.ico)
        await sharp(inputFile)
            .resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toFile(faviconOut);
            
        console.log('Created favicon.ico');
        
    } catch (err) {
        console.error('Error generating icons:', err);
    }
}

generate();
