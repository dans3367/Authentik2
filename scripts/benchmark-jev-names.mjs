// Standalone evaluation. No database, contact list or mail service.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const source = new URL('../tests/fixtures/jev-us-names.csv', import.meta.url);
const output = new URL('../docs/jev-name-results.csv', import.meta.url);
const names = readFileSync(source, 'utf8').trim().split(/\r?\n/).slice(1).map(line => {
  const [name, m, f] = line.split(',');
  const M = Number(m), F = Number(f);
  if (!/^[A-Za-z]{2,15}$/.test(name) || ![M, F].every(n => Number.isSafeInteger(n) && n >= 0) || M === F)
    throw Error('Invalid name fixture');
  const reference = M > F ? 'male' : 'female';
  const share = Math.max(M, F) / (M + F);
  return { name, M, F, reference, band: share >= .95 ? '95-100%' : share >= .70 ? '70-95%' : '50-70%' };
});
if (names.length !== 50 || new Set(names.map(row => row.name)).size !== 50 ||
    names.filter(row => row.reference === 'male').length !== 25) throw Error('Expected 50 distinct balanced names');

const context = 'Consider the first name as a spelling in aggregate United States birth records for 1960 through 2007. No individual is being assessed.';
const criteria = { male: 'More male records.', female: 'More female records.' };
const questions = {
  majority: {
    type: 'choice', instructions: context + ' Which recorded sex was more common for this spelling? Pick the best estimate even when close.',
    criteria,
  },
  cautious: {
    type: 'choice', instructions: context + ' Choose male or female only if that category likely represents at least 95% of records with this spelling. Otherwise choose uncertain.',
    criteria: { male: 'At least 95% male.', female: 'At least 95% female.', uncertain: 'Mixed usage or insufficient information.' },
  },
};

async function classify(name, model, key) {
  const response = await fetch('https://api.typesafe.ai/v1/systemone', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, state: { name }, questions }),
  });
  if (!response.ok) throw Error('Jev HTTP ' + response.status);
  const body = await response.json().catch(() => null);
  const result = {};
  for (const [id, question] of Object.entries(questions)) {
    const answer = body?.answers?.[id];
    if (answer?.type !== 'choice' || typeof answer.choice !== 'string' || !Object.hasOwn(question.criteria, answer.choice)
      || !Number.isFinite(answer.confidence) || answer.confidence < 0 || answer.confidence > 1)
      throw Error('Invalid Jev answer for ' + id);
    result[id] = answer.choice;
    result[id + 'Confidence'] = answer.confidence;
  }
  return result;
}

function summarize(label, rows, field, cutoff = 0) {
  const used = rows.filter(r => r[field] !== 'uncertain' && r[field + 'Confidence'] >= cutoff);
  const correct = used.filter(r => r[field] === r.reference).length;
  const average = used.reduce((sum, r) => sum + (r[field] === 'male' ? r.M : r.F) / (r.M + r.F), 0);
  const pct = n => used.length ? (100 * n / used.length).toFixed(2) + '%' : '—';
  return { label, total: rows.length, classified: used.length, correct, wrong: used.length - correct,
    skipped: rows.length - used.length, agreement: pct(correct), meanRecordShare: pct(average) };
}

async function run() {
  const { JEV_API_KEY: key, JEV_MODEL: model } = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8'));
  if (!key || !/^jev-[0-9.]+$/.test(model)) throw Error('Expected JEV_API_KEY and JEV_MODEL in .env');
  const results = [];
  const date = new Date().toISOString();
  for (const row of names) {
    const result = await classify(row.name, model, key);
    results.push({ ...row, ...result, model, date });
    if (results.length % 10 === 0) console.log('Validated ' + results.length + '/50 responses');
  }
  const columns = Object.keys(results[0]);
  writeFileSync(output, [columns, ...results.map(row => columns.map(k => row[k]))].map(r => r.join(',')).join('\n') + '\n');
  report(results);
}

function report(results) {
  const strict = results.filter(r => r.cautious === (r.band === '95-100%' ? r.reference : 'uncertain'));
  console.log('Cautious prompt including required abstentions: ' + strict.length + '/' + results.length);
  console.table([
    summarize('Majority', results, 'majority'),
    ...['male', 'female'].map(sex => summarize(sex, results.filter(r => r.reference === sex), 'majority')),
    ...['95-100%', '70-95%', '50-70%'].map(b => summarize(b, results.filter(r => r.band === b), 'majority')),
    summarize('Majority score >= .95', results, 'majority', .95),
    summarize('Cautious', results, 'cautious'),
    summarize('Cautious score >= .80', results, 'cautious', .80),
    summarize('Cautious score >= .95', results, 'cautious', .95),
  ]);
}

// Offline replay of the fixed, comma-free result schema. No credentials needed.
function replay() {
  const [header, ...lines] = readFileSync(output, 'utf8').trim().split(/\r?\n/);
  const columns = header.split(',');
  if (lines.length !== names.length) throw Error('Incomplete result file');
  const results = lines.map((line, i) => {
    const values = line.split(',');
    const row = Object.fromEntries(columns.map((k, j) => [k, values[j]]));
    const fixture = names[i];
    if (values.length !== columns.length || Object.keys(fixture).some(k => String(fixture[k]) !== row[k]))
      throw Error('Results do not match the fixture');
    for (const [id, question] of Object.entries(questions)) {
      const score = row[id + 'Confidence'];
      if (!Object.hasOwn(question.criteria, row[id]) || !score || !(Number(score) >= 0 && Number(score) <= 1))
        throw Error('Invalid saved score or choice');
    }
    return { ...row, ...fixture };
  });
  report(results);
}

if (process.argv[2] !== '--run') {
  replay();
} else {
  run().catch(error => {
    console.error(/^(Jev HTTP |Invalid Jev |Expected JEV_)/.test(error.message) ? error.message :
      'Benchmark failed: ' + (error.cause?.code ?? error.name));
    process.exitCode = 1;
  });
}
