// Lists entries in an Android full-backup tar stream and which probe markers each holds.
// usage: node tarlist.mjs <file> [...]
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f); let o = 0; const rows = [];
  console.log(`== ${f} (${b.length} bytes, first bytes: ${JSON.stringify(b.slice(0, 16).toString('latin1'))})`);
  while (o + 512 <= b.length) {
    const h = b.slice(o, o + 512);
    if (h.every(x => x === 0)) { o += 512; continue; }
    let name = h.slice(0, 100).toString('latin1').replace(/\0.*$/s, '');
    const prefix = h.slice(345, 500).toString('latin1').replace(/\0.*$/s, '');
    if (prefix) name = prefix + '/' + name;
    const size = parseInt(h.slice(124, 136).toString('latin1').replace(/\0/g, '').trim() || '0', 8);
    const type = String.fromCharCode(h[156] || 48);
    if (!/^[0-7 ]+$/.test(h.slice(124, 135).toString('latin1').replace(/\0/g, ' '))) { console.log('  not a tar header at', o); break; }
    const body = b.slice(o + 512, o + 512 + size);
    const marks = [...new Set((body.toString('latin1').match(/JAMBO-PROBE-MARKER-[a-z.]+-[a-z-]+/g) || []).map(m => m.split('-').slice(-2).join('-')))];
    rows.push({ type, size, name, markers: marks.join(' ') });
    o += 512 + Math.ceil(size / 512) * 512;
  }
  for (const r of rows) console.log(`  ${r.type} ${String(r.size).padStart(7)} ${r.name}${r.markers ? '   [' + r.markers + ']' : ''}`);
}
