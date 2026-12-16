const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('node:https');
const { EventEmitter } = require('node:events');
const { GitHubClient } = require('../dist/github');

function transport(t, responses) {
  const original = https.request;
  const calls = [];
  https.request = (options, callback) => {
    const reply = responses.shift();
    assert(reply, 'Unexpected HTTP request');
    const request = new EventEmitter();
    const call = { options, payload: '' };
    calls.push(call);
    request.write = data => { call.payload += data; };
    request.setTimeout = milliseconds => { call.timeout = milliseconds; };
    request.end = () => queueMicrotask(() => {
      const response = new EventEmitter();
      response.statusCode = reply.statusCode;
      response.headers = reply.headers || {};
      callback(response);
      const body = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body ?? {});
      const bytes = Buffer.from(body, 'utf8');
      response.emit('data', bytes.subarray(0, 7));
      response.emit('data', bytes.subarray(7));
      response.emit('end');
    });
    return request;
  };
  t.after(() => { https.request = original; });
  return calls;
}

test('GitHub creation normalizes pasted description whitespace without changing the local project specification', async t => {
  const calls = transport(t, [
    { statusCode: 200, body: { login: 'example' } },
    { statusCode: 404 },
    { statusCode: 201, body: { html_url: 'https://github.com/example/sample', clone_url: 'https://github.com/example/sample.git', full_name: 'example/sample' } }
  ]);
  const client = new GitHubClient('test-token');
  const user = await client.getCurrentUser();
  await client.assertRepositoryAvailable(user.login, 'sample');
  const spec = { name: 'sample', description: '  Curate café presets, editing\r\n\npresets\tand\x1b audio.\u2028  ', isPrivate: false };
  const original = { ...spec };
  const created = await client.createRepository(spec);
  assert.equal(created.cloneUrl, 'https://github.com/example/sample.git');
  assert.deepEqual(spec, original);
  const creation = calls.at(-1);
  assert.equal(creation.options.method, 'POST');
  assert.equal(creation.options.path, '/user/repos');
  assert.deepEqual(JSON.parse(creation.payload), { name: 'sample', description: 'Curate café presets, editing presets and audio.', private: false, auto_init: false });
  assert.equal(creation.options.headers['Content-Length'], Buffer.byteLength(creation.payload));
  assert.equal(creation.timeout, 30000);
});

test('GitHub validation failures include HTTP status, endpoint, field details and request ID', async t => {
  transport(t, [{ statusCode: 422, headers: { 'x-github-request-id': 'request-422' }, body: {
    message: 'Repository creation failed.',
    errors: [{ resource: 'Repository', field: 'description', code: 'custom', message: 'description control characters are not allowed' }],
    documentation_url: 'https://docs.github.com/rest/repos/repos#create-a-repository-for-the-authenticated-user'
  } }]);
  await assert.rejects(new GitHubClient('test-token-do-not-log').createRepository({ name: 'sample', description: 'Example', isPrivate: true }), error => {
    assert.match(error.message, /POST \/user\/repos failed \(HTTP 422\)/);
    assert.match(error.message, /Repository\.description: description control characters are not allowed/);
    assert.match(error.message, /Request ID: request-422/);
    assert.match(error.message, /https:\/\/docs.github.com/);
    assert(!error.message.includes('test-token-do-not-log'));
    assert(!error.message.includes('Authorization'));
    return true;
  });
});

test('availability distinguishes existing repositories from permission failures and treats only 404 as available', async t => {
  transport(t, [
    { statusCode: 200, body: { name: 'sample' } },
    { statusCode: 403, body: { message: 'Resource not accessible by integration' } },
    { statusCode: 404 }
  ]);
  const client = new GitHubClient('test-token');
  await assert.rejects(client.assertRepositoryAvailable('example', 'sample'), /Repository already exists: example\/sample/);
  await assert.rejects(client.assertRepositoryAvailable('example', 'sample'), /GET \/repos\/example\/sample failed \(HTTP 403\).*Resource not accessible/);
  await client.assertRepositoryAvailable('example', 'sample');
});

test('GitHub errors preserve authentication and non-JSON diagnostics without requiring structured error fields', async t => {
  transport(t, [
    { statusCode: 401, body: { message: 'Bad credentials' } },
    { statusCode: 502, body: 'Bad gateway\nPlease try again', headers: { 'x-github-request-id': ['request-a', 'request-b'] } },
    { statusCode: 500, body: 'null' }
  ]);
  const client = new GitHubClient('test-token');
  await assert.rejects(client.getCurrentUser(), /HTTP 401.*Bad credentials/);
  await assert.rejects(client.getCurrentUser(), /HTTP 502.*Bad gateway Please try again.*request-a, request-b/);
  await assert.rejects(client.getCurrentUser(), /GET \/user failed \(HTTP 500\)/);
});

test('mixed GitHub validation error shapes remain readable and strip control characters from messages', async t => {
  transport(t, [{ statusCode: 422, body: { message: 'Validation failed', errors: [
    null, 123, 'Try a different name',
    { resource: 'Repository', field: 'name', code: 'already_exists' },
    { field: 'description', message: 'Use\na single line\x1b' }
  ] } }]);
  await assert.rejects(new GitHubClient('test-token').createRepository({ name: 'sample', description: 'Example', isPrivate: true }), error => {
    assert.match(error.message, /Try a different name/);
    assert.match(error.message, /Repository\.name: already_exists/);
    assert.match(error.message, /description: Use a single line/);
    assert.doesNotMatch(error.message, /[\x00-\x1f]/);
    return true;
  });
});
