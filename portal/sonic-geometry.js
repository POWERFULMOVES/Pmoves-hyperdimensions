/* Bounded v1 audio projection for local previews; never an attestation. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGeometry = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const FOLDS = new Set([1, 2, 3, 4, 6, 12]);
  const KEYS = new Set(['C','C#','Db','D','D#','Eb','E','F','F#','Gb','G','G#','Ab','A','A#','Bb','B']);
  const NAMED = new Map([[7.83,'schumann'],[40,'gamma'],[136.1,'om'],[432,'a432'],
    ...[174,285,396,417,528,639,741,852,963].map(hz => [hz, 'solfeggio_' + hz])]);
  const LIMIT = 2048;
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const finite = (v, hi) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi;
  const own = (v, key) => Object.prototype.hasOwnProperty.call(v, key);
  const label = v => typeof v === 'string' ? v.slice(0, 160) : 'Unnamed audio';
  const fail = () => { throw new Error('Invalid sonic feature projection'); };
  function fields(src, bounds) {
    const result = {};
    for (const [key, hi] of Object.entries(bounds)) {
      if (!own(src, key)) continue;
      if (!finite(src[key], hi)) fail();
      result[key] = src[key];
    }
    return result;
  }
  function project(meta) {
    if (!object(meta) || !own(meta, 'sonic_features_version') && !own(meta, 'sonic_features_hash')) return null;
    if (meta.sonic_features_version !== 1 || typeof meta.sonic_features_hash !== 'string' ||
        !/^[a-f0-9]{64}$/.test(meta.sonic_features_hash)) fail();
    const result = fields(meta, {tempo_bpm:1000, spectral_centroid:384000,
      spectral_flatness:1,onset_rate:10000,key_strength:1});
    for (const [key, hi] of [['sample_rate',768000],['beat_count',10000000]]) {
      if (!own(meta,key)) continue;
      if (!Number.isInteger(meta[key]) || !finite(meta[key],hi) || key === 'sample_rate' && !meta[key]) fail();
      result[key] = meta[key];
    }
    if (own(meta,'key') || own(meta,'scale')) {
      if (!KEYS.has(meta.key) || !['major','minor'].includes(meta.scale) || !(result.key_strength > 0)) fail();
      result.key = meta.key; result.scale = meta.scale;
    }
    if (own(meta,'beat_times')) {
      if (!Array.isArray(meta.beat_times) || meta.beat_times.length > 64 ||
          meta.beat_times.some((v,i,a) => !finite(v,864000) || i > 0 && v <= a[i-1])) fail();
      result.beat_times = meta.beat_times.slice();
    }
    if (own(meta,'cymatic')) {
      const c = meta.cymatic;
      if (!object(c)) fail();
      const measured = fields(c,{harmonic_ratio:1,tonality:1,rotational_symmetry:1,symmetry:1,
        onset_rate:10000,spectral_centroid:384000});
      if (own(c,'n_fold')) {
        if (!FOLDS.has(c.n_fold)) fail();
        measured.n_fold = c.n_fold;
      }
      if (own(c,'named_frequencies')) {
        const tags = c.named_frequencies;
        if (!Array.isArray(tags) || tags.length > 6) fail();
        const seen = new Set();
        measured.named_frequencies = tags.map((t,i) => {
          if (!object(t) || !NAMED.has(t.target_hz) || NAMED.get(t.target_hz) !== t.name ||
              seen.has(t.target_hz) || !finite(t.peak_hz,20000) || !finite(t.magnitude,1) ||
              t.peak_hz < t.target_hz * 2 ** (-60/1200) || t.peak_hz > t.target_hz * 2 ** (60/1200) ||
              i > 0 && (tags[i-1].magnitude < t.magnitude ||
                tags[i-1].magnitude === t.magnitude && tags[i-1].target_hz > t.target_hz)) fail();
          seen.add(t.target_hz);
          return {name:t.name,target_hz:t.target_hz,peak_hz:t.peak_hz,magnitude:t.magnitude};
        });
      }
      if (!Object.keys(measured).length) fail();
      result.cymatic = measured;
    }
    if (!Object.keys(result).length) fail();
    return {features: result, version: 1, hash: meta.sonic_features_hash};
  }
  function entry(name, meta, id) {
    // The digest is an opaque origin locator, never proof of authenticity.
    return {name:label(name), id:typeof id === 'string' ? id.slice(0,160) : null,
      projection:project(meta), trust:'unverified-preview'};
  }
  function readDocument(value) {
    const rows = [];
    if (Array.isArray(value)) {
      if (value.length > LIMIT) throw new Error('Catalog exceeds preview limit');
      for (const track of value) {
        if (!object(track)) throw new Error('Invalid catalog row');
        rows.push(entry(track.name,track.sonic_features,null));
      }
      return rows;
    }
    const cgp = object(value) && value.type === 'geometry.cgp.v1' ? value.data : value;
    if (!object(cgp) || cgp.spec !== 'chit.cgp.v0.2' || !Array.isArray(cgp.super_nodes))
      throw new Error('Expected a beats catalog or CGP v0.2');
    let total = 0;
    if (cgp.super_nodes.length > 64) throw new Error('Packet exceeds preview limit');
    for (const sn of cgp.super_nodes) {
      if (!object(sn) || !Array.isArray(sn.constellations) || sn.constellations.length > 256)
        throw new Error('Invalid constellation list');
      for (const cn of sn.constellations) {
        if (!object(cn) || !Array.isArray(cn.points)) throw new Error('Invalid point list');
        total += cn.points.length;
        if (total > LIMIT) throw new Error('Packet exceeds preview limit');
        for (const p of cn.points) {
          if (!object(p)) throw new Error('Invalid point');
          if (p.modality === 'audio') rows.push(entry(p.label || p.summary,p.meta,p.id));
        }
      }
    }
    return rows;
  }
  // Python round() uses ties-to-even. Preserve the producer's glyph mapping.
  function roundEven(x) {
    const floor = Math.floor(x);
    return x - floor === 0.5 ? floor + floor % 2 : Math.round(x);
  }
  function glyph(projection) {
    const c = projection && projection.features.cymatic;
    if (!c || !FOLDS.has(c.n_fold)) return null;
    const peak = c.named_frequencies && c.named_frequencies[0];
    if (!peak && !(own(c,'onset_rate') && own(c,'spectral_centroid'))) return null;
    return {n_fold:c.n_fold,m_radial:Math.max(1,Math.min(8,1+roundEven(c.onset_rate || 0))),
      dominant_hz:peak ? peak.peak_hz : c.spectral_centroid};
  }
  function mount(doc) {
    const file = doc.getElementById('sonic-file');
    if (!file) return;
    const pick = doc.getElementById('sonic-track');
    const status = doc.getElementById('sonic-status');
    const detail = doc.getElementById('sonic-detail');
    const canvas = doc.getElementById('sonic-glyph');
    const play = doc.getElementById('sonic-replay');
    const pulse = doc.getElementById('sonic-pulse');
    let rows = [], timer = null, serial = 0;
    function stop() {
      if (timer !== null) clearTimeout(timer);
      timer = null; pulse.textContent = ''; canvas.classList.remove('sonic-beat'); play.textContent = 'Preview recorded beats';
    }
    function draw(g) {
      const ctx = canvas.getContext('2d');
      canvas.hidden = !g;
      if (!ctx) return;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if (!g) return;
      const cx = canvas.width/2, cy = canvas.height/2, radius = cx*.92;
      ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 1;
      for (let i=1;i<=g.m_radial+1;i++) {
        ctx.beginPath(); ctx.arc(cx,cy,radius*i/(g.m_radial+1),0,2*Math.PI); ctx.stroke();
      }
      for (let i=0;i<g.n_fold;i++) {
        const dx=radius*Math.cos(Math.PI*i/g.n_fold), dy=radius*Math.sin(Math.PI*i/g.n_fold);
        ctx.beginPath(); ctx.moveTo(cx-dx,cy-dy); ctx.lineTo(cx+dx,cy+dy); ctx.stroke();
      }
    }
    function selected() { return rows[Number(pick.value)]; }
    function render() {
      stop();
      const row=selected(), p=row && row.projection, g=glyph(p);
      pick.disabled=!rows.length;
      if (!p) {
        detail.textContent=row ? 'No v1 measured projection; existing viewer remains available.' : 'No audio selected.';
        play.disabled=true; draw(null); return;
      }
      const f=p.features;
      detail.textContent=[own(f,'tempo_bpm') ? f.tempo_bpm+' BPM' : null,
        f.key ? f.key+' '+f.scale : null,
        g ? 'Procedural glyph: '+g.n_fold+' folds, '+g.m_radial+' rings, '+g.dominant_hz+' Hz' : 'Glyph unavailable',
        (f.beat_times || []).length+' recorded beats', 'Feature reference: '+p.hash].filter(Boolean).join(' · ');
      play.disabled=!(f.beat_times || []).some(t=>t<=120);
      draw(g);
    }
    file.addEventListener('change',async () => {
      stop(); const generation=++serial, chosen=file.files && file.files[0];
      rows=[]; pick.replaceChildren(); render();
      if (!chosen) { status.textContent='Choose a local JSON file.'; return; }
      try {
        if (chosen.size>8*1024*1024) throw new Error('File exceeds 8 MiB preview limit');
        const data=JSON.parse(await chosen.text());
        if (generation!==serial) return;
        rows=readDocument(data);
        rows.forEach((row,i)=>{const opt=doc.createElement('option'); opt.value=String(i); opt.textContent=row.name; pick.append(opt);});
        status.textContent=rows.length+' audio records · local, unverified preview';
        render();
      } catch (err) {
        if (generation!==serial) return;
        status.textContent='Cannot preview: '+(err instanceof SyntaxError?'invalid JSON':err.message);
      }
    });
    pick.addEventListener('change',render);
    play.addEventListener('click',()=>{
      if (timer!==null) { stop(); return; }
      const row=selected();
      const beats=(row.projection.features.beat_times || []).filter(t=>t<=120);
      let index=0;
      const start=performance.now();
      play.textContent='Stop preview';
      function next() {
        if (index===beats.length) { stop(); return; }
        const delay=Math.max(0,beats[index]*1000-(performance.now()-start));
        timer=setTimeout(()=>{
          canvas.classList.remove('sonic-beat');
          void canvas.offsetWidth;
          canvas.classList.add('sonic-beat');
          pulse.textContent='Beat '+(index+1)+' at '+beats[index].toFixed(3)+' s';
          index++;
          if (index===beats.length) timer=setTimeout(stop,500);
          else next();
        },delay);
      }
      next();
    });
    rootCleanup();
    function rootCleanup() { doc.defaultView.addEventListener('pagehide',()=>{++serial;stop();}); }
    render();
  }
  return {project,readDocument,glyph,mount};
});
if (typeof document !== 'undefined') SonicGeometry.mount(document);
