const test = require('node:test');
const assert = require('node:assert/strict');
const {readDocument,project,glyph} = require('../portal/sonic-geometry');
const fixture = require('./fixtures/sonic-projection.json');
const clone = value => JSON.parse(JSON.stringify(value));

test('parent producer CGP and catalog share a projection and glyph', () => {
  const [audio,legacy] = readDocument(fixture.catalog);
  const [point] = readDocument(fixture.envelope);
  assert.deepEqual(point.projection,audio.projection);
  assert.equal(point.trust,'unverified-preview');
  assert.equal(point.id,'track-test');
  assert.deepEqual(glyph(point.projection),{n_fold:4,m_radial:3,dominant_hz:529});
  assert.deepEqual(point.projection.features.beat_times,[0.5,1,1.5,2]);
  assert.equal(legacy.projection,null);
  assert.equal(glyph(legacy.projection),null);
});
test('signed-looking local packets remain unverified and non-audio is skipped', () => {
  const env=clone(fixture.envelope);
  env.data.meta.signed=true; env.data.sig={alg:'HMAC-SHA256',kid:'test',hmac:'not verified'};
  const points=env.data.super_nodes[0].constellations[0].points;
  points.push({...points[0],modality:'text'});
  assert.equal(readDocument(env).length,1);
  assert.equal(readDocument(env)[0].trust,'unverified-preview');
});
test('reject malformed v1 projection, unsupported version and oversized input', () => {
  for (const invalid of [{tempo_bpm:Infinity},{tempo_bpm:'120'},{sonic_features_version:2},
      {beat_times:[2,1]},{beat_times:new Array(65).fill(0)},{cymatic:{n_fold:99}},
      {cymatic:{named_frequencies:[{name:'false',target_hz:528,peak_hz:529,magnitude:1}]}},
      {sonic_features_hash:'not-a-hash'}]) {
    assert.throws(()=>project({...fixture.catalog[0].sonic_features,...invalid}));
  }
  assert.throws(()=>readDocument(Array.from({length:2049},()=>({}))));
  assert.throws(()=>readDocument({spec:'chit.cgp.v0.1',super_nodes:[]}));
});
test('ignore unrelated/private fields and never invent missing glyphs', () => {
  const p=project({...fixture.catalog[0].sonic_features,path:'/private/audio.wav',sig:'untrusted',
    cymatic:{n_fold:4,arbitrary:'private'}});
  assert.equal(p.features.path,undefined);
  assert.deepEqual(p.features.cymatic,{n_fold:4});
  assert.equal(glyph(p),null);
});
