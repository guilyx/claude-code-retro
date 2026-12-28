/**
 * Is this ZIP a claude.ai export? Reads only the ZIP's central directory (its table of
 * contents, at the end of the file) and looks for conversations.json. No unzipping.
 * `read(start, end)` returns those bytes, so this works on browser Files and Node files alike.
 */
export async function zipHasConversationsJson(
  size: number,
  read: (start: number, end: number) => Promise<Uint8Array>,
  name = '',
): Promise<boolean> {
  const tailSize = Math.min(size, 66_000);
  if (tailSize < 22) return false;
  const tailBytes = await read(size - tailSize, size);
  const tail = new DataView(tailBytes.buffer, tailBytes.byteOffset, tailBytes.byteLength);
  for (let i = tailSize - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) !== 0x06054b50) continue;
    const cdSize = tail.getUint32(i + 12, true);
    const offset = tail.getUint32(i + 16, true);
    if (offset === 0xffffffff || offset + cdSize > size) return /^data-/i.test(name); // zip64: trust the name
    const cd = await read(offset, offset + cdSize);
    const dv = new DataView(cd.buffer, cd.byteOffset, cd.byteLength);
    const dec = new TextDecoder();
    let p = 0;
    while (p + 46 <= cd.length && dv.getUint32(p, true) === 0x02014b50) {
      const n = dv.getUint16(p + 28, true);
      const extra = dv.getUint16(p + 30, true);
      const comment = dv.getUint16(p + 32, true);
      if (/(^|\/)conversations\.json$/i.test(dec.decode(cd.subarray(p + 46, p + 46 + n)))) return true;
      p += 46 + n + extra + comment;
    }
    return false;
  }
  return false;
}
