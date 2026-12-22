import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
const client = new Client({ name: 'public-check', version: '1' })
try {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--use-system-ca', '--use-env-proxy', 'board.mjs'],
      env: { ...process.env, SRU_MODE: 'read' },
    }),
  )
  const r = await client.callTool({ name: 'list_board', arguments: {} })
  const d = JSON.parse(r.content[0].text)
  if (r.isError) throw Error(d.error)
  console.log(d.mode, d.courses.length, 'courses,', d.items.length, 'work and notice records')
} finally {
  await client.close()
}
