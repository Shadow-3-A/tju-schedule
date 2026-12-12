export const skyTextureUrl = 'assets/textures/galactic-sky.webp?v=20261210-14';
export const skyTilt = .44;
export const skyPitch = .37;
const TAU = 2 * Math.PI;

export function createSkyPainter() {
  const panorama = new Image();
  const projected = document.createElement('canvas');
  const context = projected.getContext('2d', { alpha: false });
  let source, frame, last;
  const tiltCos = Math.cos(skyTilt), tiltSin = Math.sin(skyTilt);
  const pitchCos = Math.cos(skyPitch), pitchSin = Math.sin(skyPitch);

  panorama.onload = () => {
    const input = document.createElement('canvas');
    input.width = panorama.naturalWidth;
    input.height = panorama.naturalHeight;
    const pixels = input.getContext('2d', { willReadFrequently: true });
    pixels.drawImage(panorama, 0, 0);
    source = pixels.getImageData(0, 0, input.width, input.height);
  };
  panorama.src = skyTextureUrl;

  return (canvas, axes, width, height, lens, yaw, pitch, now) => {
    if (!source || !context) return false;
    const ratio = Math.min(1, 216 / width, 360 / height);
    const columns = Math.max(1, Math.floor(width * ratio));
    const rows = Math.max(1, Math.floor(height * ratio));
    if (projected.width !== columns || projected.height !== rows || !frame) {
      projected.width = columns;
      projected.height = rows;
      frame = context.createImageData(columns, rows);
      last = null;
    }
    if (!last || now - last.now >= 53 &&
      (Math.abs(last.yaw - yaw) + Math.abs(last.pitch - pitch) > .001 || last.lens !== lens)) {
      const { ahead, right, up } = axes;
      const { data, width: mapWidth, height: mapHeight } = source;
      const raster = frame.data;
      let pixel = 0;
      for (let j = 0; j < rows; j++) {
        const v = (.5 - (j + .5) / rows) * height / lens;
        for (let i = 0; i < columns; i++) {
          const u = ((i + .5) / columns - .5) * width / lens;
          const x = ahead[0] + right[0] * u + up[0] * v;
          const y = ahead[1] + right[1] * u + up[1] * v;
          const z = ahead[2] + right[2] * u + up[2] * v;
          const rx = tiltCos * x - tiltSin * y;
          const ry = tiltSin * x + tiltCos * y;
          const latitude = pitchCos * ry - pitchSin * z;
          const depth = pitchSin * ry + pitchCos * z;
          const inverseLength = 1 / Math.sqrt(1 + u * u + v * v);
          const longitude = Math.atan2(rx, -depth) / TAU + .5;
          const row = .5 - Math.asin(latitude * inverseLength) / Math.PI;
          const texel = 4 * ((Math.min(mapHeight - 1, Math.floor(row * mapHeight))) * mapWidth
            + Math.floor(longitude * mapWidth) % mapWidth);
          raster[pixel++] = data[texel];
          raster[pixel++] = data[texel + 1];
          raster[pixel++] = data[texel + 2];
          raster[pixel++] = 255;
        }
      }
      context.putImageData(frame, 0, 0);
      last = { yaw, pitch, lens, now };
    }
    canvas.drawImage(projected, 0, 0, width, height);
    return true;
  };
}
