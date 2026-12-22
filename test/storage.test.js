import test from 'node:test'
import assert from 'node:assert/strict'
import { writeTag } from '../server/store.js'

test('Blob writes use the matching strong tag for weak private download ETags', async () => {
  const metadata = async (key) => {
    assert.equal(key, 'example.json')
    return { etag: '"revision-a"' }
  }
  assert.equal(await writeTag('example.json', 'W/"revision-a"', metadata), '"revision-a"')
  const unexpected = async () => assert.fail('Unnecessary metadata request')
  assert.equal(await writeTag('example.json', '"revision-a"', unexpected), '"revision-a"')
  assert.equal(await writeTag('example.json', undefined, unexpected), undefined)
})

test('a changed or missing storage revision blocks the write', async () => {
  for (const etag of ['"revision-b"', '', undefined]) {
    await assert.rejects(
      writeTag('example.json', 'W/"revision-a"', async () => ({ etag })),
      { status: 409 },
    )
  }
})
