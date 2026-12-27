// Stands in for Cloudflare's check, so the browser tests need no internet and can make it fail.
// Like the real one, it accepts each token once. Tokens come from the stub in support.ts.
import { createServer } from 'node:http'

const used = new Set()
createServer(async (request, response) => {
  let body = ''
  for await (const part of request) body += part
  const token = new URLSearchParams(body).get('response') ?? ''
  const success = token.startsWith('ok-') && !used.has(token)
  used.add(token)
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify({ success }))
}).listen(Number(process.argv[2]), '127.0.0.1')
