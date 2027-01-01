// Australia PAYG Take-Home Pay & 12% Super emblem icon generator (180, 192, 512 PNG)
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n - 0.5;
      const ny = (y + 0.5) / n - 0.5;
      const adx = Math.abs(nx);
      const ady = Math.abs(ny);
      // Outer eucalyptus-green field with subtle wattle-gold frame
      const inRing = Math.max(adx, ady) >= 0.43 && Math.max(adx, ady) <= 0.46;
      // Clean coin / payslip disc in warm ivory
      const r2 = nx * nx + ny * ny;
      const inDisc = r2 <= 0.115;
      // Stylized 'A$' / vertical bar + horizontal chevrons emblem
      const inSpine = adx <= 0.032 && ady <= 0.23;
      const inTopBar = ny >= -0.14 && ny <= -0.075 && adx <= 0.14;
      const inMidBar = ny >= -0.03 && ny <= 0.035 && adx <= 0.14;
      const inBotBar = ny >= 0.08 && ny <= 0.145 && adx <= 0.14;
      const inLeftArm = nx >= -0.14 && nx <= -0.075 && ny >= -0.14 && ny <= 0.035;
      const inRightArm = nx >= 0.075 && nx <= 0.14 && ny >= -0.03 && ny <= 0.145;
      const inDollar = inSpine || inTopBar || inMidBar || inBotBar || inLeftArm || inRightArm;

      let color = 0x0b5d47; // Australian deep eucalyptus green
      if (inRing) color = 0xe8d9a8;
      else if (inDisc && inDollar) color = 0x0b5d47;
      else if (inDisc) color = 0xf6f4ef; // warm ivory disc
      else if (r2 <= 0.138) color = 0xf0b429; // Australian wattle gold halo
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
