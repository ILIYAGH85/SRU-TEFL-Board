import { readFileSync } from 'node:fs'
import { migrate, project } from '../server/academic.js'
import assert from 'node:assert/strict'
const source = JSON.parse(readFileSync(0, 'utf8'))
const legacy = { items: source.items, version: source.version }
const db = migrate(structuredClone(legacy))
const result = project(db, { role: 'Guest' })
for (const item of source.items) {
  const row = result.items.find((x) => x.id === item.id)
  for (const field of Object.keys(item))
    assert.deepEqual(row[field], item[field], 'Field mismatch: ' + field)
}
assert.deepEqual(result.courses, source.courses)
assert.deepEqual(result.categories, source.categories)
console.log(
  'Read-only migration check:',
  source.items.length,
  'items;',
  source.courses.length,
  'courses;',
  source.categories.length,
  'categories',
)
