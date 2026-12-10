/* eslint-disable @typescript-eslint/no-require-imports -- Build verification with a local, read-only catalogue fixture. */
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const server = http.createServer((request, response) => {
  if (request.method !== 'GET' || !request.url.startsWith('/rest/v1/')) {
    response.writeHead(405); response.end(); return;
  }
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end('[]');
});
server.listen(0, '127.0.0.1', () => {
  const child = spawn(process.execPath, [path.resolve('node_modules/next/dist/bin/next'), 'build'], {
    stdio: 'inherit', windowsHide: true,
    env: { ...process.env, NEXT_BUILD_DIR: '.next-membership-build', NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${server.address().port}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key', SUPABASE_SERVICE_ROLE_KEY: 'test-service-key', PAYPAL_CLIENT_SECRET: '', PAYPAL_WEBHOOK_ID: '' },
  });
  child.on('error', error => { console.error(error); server.close(); process.exitCode = 1; });
  child.on('exit', code => { server.close(); process.exitCode = code ?? 1; });
});
