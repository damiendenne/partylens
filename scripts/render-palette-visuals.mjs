import sharp from 'sharp';
import { resolve } from 'node:path';

const files = ['palette-pro-variantes.svg', 'palette-pro-variantes-2.svg'];
for (const file of files) {
  const input = resolve(file);
  const output = resolve(file.replace('.svg', '.png'));
  await sharp(input).png().toFile(output);
  console.log(output);
}
