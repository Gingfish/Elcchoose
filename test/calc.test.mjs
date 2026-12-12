import test from 'node:test';
import assert from 'node:assert/strict';

import { lookupAmpacity, selectSection, uniqueValues } from '../js/calc/cable.js';
import { estimateTransformer } from '../js/calc/transformer.js';
import { checkBreaker, describeTripZone } from '../js/calc/breaker.js';
import { estimateShortCircuit } from '../js/calc/shortcircuit.js';

const cableRows = [
  { material: '铜', section: 1.5, cores: 3, method: '穿管', ampacity: 17 },
  { material: '铜', section: 2.5, cores: 3, method: '穿管', ampacity: 23 },
  { material: '铜', section: 4, cores: 3, method: '穿管', ampacity: 30 },
  { material: '铝', section: 4, cores: 3, method: '明敷', ampacity: 28 },
];

test('电缆：按条件查询与截面反选', () => {
  const matched = lookupAmpacity(cableRows, { material: '铜', method: '穿管' });
  assert.equal(matched.length, 3);
  assert.deepEqual(selectSection(cableRows, 24, { material: '铜', method: '穿管' }), { section: 4, ampacity: 30 });
  assert.equal(selectSection(cableRows, 999, { material: '铜', method: '穿管' }), null);
  assert.equal(selectSection(cableRows, -1), null);
  assert.deepEqual(uniqueValues(cableRows, 'section'), [1.5, 2.5, 4]);
});

test('变压器：常规估算、上取容量与边界', () => {
  const normal = estimateTransformer(100, 0.8, 0.8, [50, 100, 160, 200]);
  assert.equal(normal.sCalc, 100);
  assert.equal(normal.sSelected, 100);
  assert.equal(normal.overRange, false);

  const rounded = estimateTransformer(200, 0.625, 1, [50, 100, 160]);
  assert.equal(rounded.sCalc, 125);
  assert.equal(rounded.sSelected, 160);
  assert.equal(rounded.overRange, false);

  const over = estimateTransformer(500, 1, 1, [50, 100]);
  assert.equal(over.overRange, true);
  assert.equal(over.sSelected, 100);

  assert.throws(() => estimateTransformer(-1, 0.5, 0.9, [100]), RangeError);
  assert.throws(() => estimateTransformer(10, 1.2, 0.9, [100]), RangeError);
  assert.throws(() => estimateTransformer(10, 0.5, 0, [100]), RangeError);
  assert.throws(() => estimateTransformer(10, 0.5, 0.9, []), RangeError);
});

test('断路器：负荷校验与瞬时脱扣区间', () => {
  const curve = { min_multiple: 5, max_multiple: 10 };
  const base = checkBreaker({ loadCurrent: 80, ratedCurrent: 100, curve });
  assert.equal(base.correctedRating, 100);
  assert.equal(base.loadOk, true);
  assert.equal(base.loadingRate, 0.8);
  assert.equal(base.magneticMin, 500);
  assert.equal(base.magneticMax, 1000);

  assert.equal(checkBreaker({ loadCurrent: 80, ratedCurrent: 100, shortCircuitCurrent: 0.4, curve }).tripZone, 'below');
  assert.equal(checkBreaker({ loadCurrent: 80, ratedCurrent: 100, shortCircuitCurrent: 0.7, curve }).tripZone, 'uncertain');
  assert.equal(checkBreaker({ loadCurrent: 80, ratedCurrent: 100, shortCircuitCurrent: 1.2, curve }).tripZone, 'above');
  assert.equal(checkBreaker({ loadCurrent: 110, ratedCurrent: 100, curve }).loadOk, false);
  assert.equal(describeTripZone('above'), '高于瞬时脱扣上限，保证瞬时动作');
  assert.throws(() => checkBreaker({ loadCurrent: -1, ratedCurrent: 100, curve }), RangeError);
});

test('短路电流：三相简化法与参数边界', () => {
  const result = estimateShortCircuit(1000, 0.4, 6);
  assert.ok(Math.abs(result.ratedCurrentA - 1443.375) < 0.01);
  assert.ok(Math.abs(result.shortCircuitKa - 24.056) < 0.01);
  assert.equal(result.ukPerUnit, 0.06);
  assert.throws(() => estimateShortCircuit(0, 0.4, 6), RangeError);
  assert.throws(() => estimateShortCircuit(1000, 0.4, 100), RangeError);
  assert.throws(() => estimateShortCircuit(Number.NaN, 0.4, 6), TypeError);
});
