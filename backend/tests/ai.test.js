const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeAnalysisPayload } = require('../src/services/photo-analysis.service');
const { getAiConfig } = require('../src/config/ai.config');

test('normalizeAnalysisPayload validates category and sanitizes tags', () => {
  const result = normalizeAnalysisPayload({
    category: 'birthday',
    caption: '  Happy 1st Birthday Tirtha!  ',
    description: '  A joyful celebration with cake.  ',
    tags: ['Birthday', 'CAKE', 'birthday', '', 'Family'],
  });

  assert.equal(result.category, 'Birthday');
  assert.equal(result.caption, 'Happy 1st Birthday Tirtha!');
  assert.equal(result.description, 'A joyful celebration with cake.');
  assert.deepEqual(result.tags, ['birthday', 'cake', 'family']);
});

test('normalizeAnalysisPayload falls back to Other for unknown categories', () => {
  const result = normalizeAnalysisPayload({
    category: 'UnknownRandomCategory',
    caption: '',
    description: '',
    tags: [],
  });

  assert.equal(result.category, 'Other');
  assert.ok(result.caption.length > 0);
  assert.ok(result.description.length > 0);
});

test('getAiConfig defaults to gemini-3.5-flash-lite when AI_PROVIDER is unset', () => {
  const prevProvider = process.env.AI_PROVIDER;
  const prevModel = process.env.AI_MODEL;
  delete process.env.AI_PROVIDER;
  delete process.env.AI_MODEL;

  const cfg = getAiConfig();
  assert.equal(cfg.provider, 'gemini');
  assert.equal(cfg.model, 'gemini-3.5-flash-lite');

  if (prevProvider !== undefined) process.env.AI_PROVIDER = prevProvider;
  if (prevModel !== undefined) process.env.AI_MODEL = prevModel;
});
