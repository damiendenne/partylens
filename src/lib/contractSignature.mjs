import { decode, hasPngSignature } from "fast-png";

export function hasSignature(value) {
  const prefix = "data:image/png;base64,";
  if (typeof value !== "string" || value.length > 200000 || !value.startsWith(prefix)) return false;
  const bytes = Buffer.from(value.slice(prefix.length), "base64");
  if (bytes.length < 33 || !hasPngSignature(bytes) ||
      bytes.readUInt32BE(16) !== 900 || bytes.readUInt32BE(20) !== 360 ||
      bytes[24] !== 8 || bytes[25] !== 6) return false;
  try {
    const { data } = decode(bytes, {checkCrc: true});
    let ink = 0;
    for (let i=0; i<data.length; i+=4) {
      if (data[i+3] > 80 && data[i] < 160 && data[i+1] < 160 && data[i+2] < 160 && ++ink >= 20) return true;
    }
  } catch { return false; }
  return false;
}
