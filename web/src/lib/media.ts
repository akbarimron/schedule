/** Records the microphone and returns 16 kHz mono WAV, which every browser can make and the model can read. */
export async function record(onLevel: (v: number) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), ac = new AudioContext(), an = ac.createAnalyser(), buf = new Uint8Array(256);
  ac.createMediaStreamSource(stream).connect(an); const rec = new MediaRecorder(stream), parts: Blob[] = []; rec.ondataavailable = (e) => parts.push(e.data);
  const ended = new Promise<Blob>((ok) => { rec.onstop = () => ok(new Blob(parts, { type: rec.mimeType })); }); rec.start();
  const t = setInterval(() => { an.getByteTimeDomainData(buf); let m = 0; for (const b of buf) m = Math.max(m, Math.abs(b - 128)); onLevel(Math.min(1, m / 70)); }, 80);
  const close = () => { clearInterval(t); for (const x of stream.getTracks()) x.stop(); };
  return { cancel: () => { rec.stop(); close(); void ac.close(); }, stop: async () => { rec.stop(); const blob = await ended; close(); const a = await ac.decodeAudioData(await blob.arrayBuffer()); void ac.close(); const len = Math.min(a.duration, 90), off = new OfflineAudioContext(1, Math.ceil(len * 16000), 16000), src = off.createBufferSource(); src.buffer = a; src.connect(off.destination); src.start(); return wav((await off.startRendering()).getChannelData(0)); } };
}
function wav(s: Float32Array) {
  const b = new DataView(new ArrayBuffer(44 + s.length * 2)), w = (o: number, t: string) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); b.setUint32(4, 36 + s.length * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, s.length * 2, true);
  for (let i = 0; i < s.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s[i])) * 32767, true);
  return dataUrl(new Blob([b], { type: 'audio/wav' }));
}
const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('Berkas tidak bisa dibaca.')); r.readAsDataURL(b); });
/** Shrinks a photo so it uploads quickly, without its location data. */
export async function photo(f: File, side = 1400) {
  const i = await createImageBitmap(f).catch(() => { throw new Error('Foto ini tidak bisa dibuka. Pakai JPG atau PNG.'); }), k = Math.min(1, side / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
  c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82);
}
