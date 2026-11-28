import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateBlockResults, DEFAULT_COURSES, restoreCourses } from '../src/lib/ders-bloklari.ts';

const totalCredits = (courses) => courses.reduce((total, { credit }) => total + credit, 0);
const withScores = (courses, scores) => courses.map((course) => ({
  ...course,
  score: scores[course.id] === undefined ? '' : String(scores[course.id]),
}));

test('ders satırlarının kredi toplamları ve Pedodonti yarıyılı', () => {
  const { sinif1, sinif2 } = DEFAULT_COURSES;
  assert.deepEqual(
    [sinif1.guz, sinif1.bahar, sinif2.guz, sinif2.bahar].map(totalCredits),
    [16.5, 13.5, 10, 12],
  );
  assert.equal(sinif2.guz.some(({ name }) => name === 'Pedodonti'), false);
  assert.equal(sinif2.bahar.find(({ name }) => name === 'Pedodonti')?.credit, 1);
});

test('Dönem 1 anatomi ve histoloji pratik ağırlıkları korunur', () => {
  const { guz, bahar } = DEFAULT_COURSES.sinif1;
  const { guzAvg, baharAvg } = calculateBlockResults({
    guz: withScores(guz, { 1: 80, 10: 50, 3: 60, 11: 100 }),
    bahar: withScores(bahar, { 101: 80, 110: 50, 103: 70 }),
  });
  assert.ok(Math.abs(guzAvg - (80 * 2 + 50 + 63.2 * 2.5) / 5.5) < 1e-10);
  assert.equal(baharAvg, (80 * 2 + 50 + 70 * 2.5) / 5.5);
});

test('güz ve bahar ortalamaları toplam blok kredileriyle birleşir', () => {
  const { guz, bahar } = DEFAULT_COURSES.sinif2;
  const results = calculateBlockResults({
    guz: withScores(guz, { 201: 60 }),
    bahar: withScores(bahar, { 301: 90, 308: 0 }),
  });
  assert.deepEqual(results, { guzAvg: 60, baharAvg: 60, vizeAvg: 60, neededFinal: 60 });

  const unequal = calculateBlockResults({
    guz: withScores(guz, { 201: 50 }),
    bahar: withScores(bahar, { 301: 80 }),
  });
  assert.equal(unequal.vizeAvg, (50 * 10 + 80 * 12) / 22);
  assert.equal(unequal.neededFinal, 54);

  const belowBar = calculateBlockResults({
    guz: withScores(guz, { 201: 100 }),
    bahar: withScores(bahar, { 301: 100 }),
  });
  assert.equal(belowBar.neededFinal, 50);
});

test('eski notlar yeni listeye aktarılır ama eski ders ve kredi tanımları aktarılmaz', () => {
  const restored = restoreCourses(JSON.stringify({
    sinif1: { bahar: [{ id: 103, score: '50' }, { id: 111, score: '100' }] },
    sinif2: {
      guz: [{ id: 201, score: '0', credit: 4 }, { id: 207, score: '90' }],
    },
  }));
  assert.equal(restored.sinif1.bahar.find(({ id }) => id === 103)?.score, '54');
  assert.equal(restored.sinif2.guz.find(({ id }) => id === 201)?.score, '0');
  assert.equal(restored.sinif2.guz.find(({ id }) => id === 201)?.credit, 2);
  assert.equal(restored.sinif2.guz.some(({ id }) => id === 207), false);
  assert.equal(restored.sinif2.bahar.find(({ id }) => id === 308)?.score, '');
  assert.deepEqual(restoreCourses(JSON.stringify(restored)), restored);
  assert.deepEqual(restoreCourses('{'), DEFAULT_COURSES);
});
