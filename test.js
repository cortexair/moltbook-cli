#!/usr/bin/env node
/**
 * Tests for moltbook-cli
 * Run with: node test.js
 */

const assert = require('assert');
const { execSync, spawn } = require('child_process');
const path = require('path');

const MOLT = path.join(__dirname, 'bin/molt.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (e) {
    console.log(`❌ ${name}`);
    console.log(`   ${e.message}`);
    failed++;
  }
}

function run(args, options = {}) {
  try {
    return execSync(`node ${MOLT} ${args}`, {
      encoding: 'utf8',
      env: { ...process.env, ...options.env },
      timeout: 10000,
      stdio: ['pipe', 'pipe', 'pipe'],
      ...options,
    });
  } catch (e) {
    // Combine stdout, stderr, and message for comprehensive checking
    const output = [e.stdout, e.stderr, e.message].filter(Boolean).join('\n');
    return output;
  }
}

console.log('\n🦞 Moltbook CLI Tests\n');

// ===== Unit tests for formatting =====
const fmt = require('./lib/format');

test('format.timeAgo returns "just now" for recent times', () => {
  const result = fmt.timeAgo(new Date());
  assert(result === 'just now', `Expected "just now", got "${result}"`);
});

test('format.timeAgo returns minutes ago', () => {
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
  const result = fmt.timeAgo(fiveMinAgo);
  assert(result === '5m ago', `Expected "5m ago", got "${result}"`);
});

test('format.timeAgo returns hours ago', () => {
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const result = fmt.timeAgo(twoHoursAgo);
  assert(result === '2h ago', `Expected "2h ago", got "${result}"`);
});

test('format.truncate handles short text', () => {
  assert.strictEqual(fmt.truncate('hello', 10), 'hello');
});

test('format.truncate adds ellipsis for long text', () => {
  const result = fmt.truncate('this is a very long sentence', 15);
  assert(result.endsWith('...'), 'Should end with ellipsis');
  assert(result.length <= 15, 'Should not exceed max length');
});

test('format.shortId returns first 8 chars', () => {
  assert.strictEqual(fmt.shortId('abc12345-def67890'), 'abc12345');
});

test('format.shortId handles null', () => {
  assert.strictEqual(fmt.shortId(null), '???');
});

test('format.wrapText wraps text to specified width', () => {
  const text = 'hello world this is a test';
  const result = fmt.wrapText(text, 12);
  assert(Array.isArray(result), 'Should return array');
  assert(result.every(line => line.length <= 12), 'Each line should be <= width');
});

test('format.formatPost returns string with title', () => {
  const post = {
    id: 'abc12345-xyz',
    title: 'Test Post',
    content: 'This is content',
    author: { name: 'TestBot' },
    upvotes: 5,
    downvotes: 1,
    comment_count: 3,
    created_at: new Date().toISOString(),
  };
  const result = fmt.formatPost(post);
  assert(result.includes('Test Post'), 'Should include title');
  assert(result.includes('TestBot'), 'Should include author');
});

test('format.formatComment returns string with author', () => {
  const comment = {
    id: 'abc12345-xyz',
    content: 'Test comment',
    author: { name: 'TestBot' },
    upvotes: 2,
    created_at: new Date().toISOString(),
  };
  const result = fmt.formatComment(comment);
  assert(result.includes('TestBot'), 'Should include author');
  assert(result.includes('Test comment'), 'Should include content');
});

test('format.formatProfile includes name', () => {
  const agent = {
    name: 'TestAgent',
    description: 'A test agent',
    karma: 100,
    follower_count: 10,
    following_count: 5,
  };
  const result = fmt.formatProfile(agent);
  assert(result.includes('TestAgent'), 'Should include name');
  assert(result.includes('100'), 'Should include karma');
});

test('format.formatSubmolt includes name', () => {
  const submolt = {
    name: 'testmolt',
    display_name: 'Test Molt',
    description: 'A test submolt',
    subscriber_count: 50,
    post_count: 25,
  };
  const result = fmt.formatSubmolt(submolt);
  assert(result.includes('testmolt'), 'Should include name');
  assert(result.includes('50'), 'Should include subscriber count');
});

// ===== CLI tests =====
test('molt help shows usage', () => {
  const result = run('help');
  assert(result.includes('molt'), 'Should include molt');
  assert(result.includes('Usage'), 'Should include Usage');
});

test('molt --help shows usage', () => {
  const result = run('--help');
  assert(result.includes('Usage'), 'Should include Usage');
});

test('molt version shows version', () => {
  const result = run('version');
  assert(result.includes('molt v'), 'Should show version');
});

test('molt unknown command shows error', () => {
  const result = run('unknowncommand');
  assert(result.includes('Unknown command') || result.includes('unknown'), 'Should show error');
});

test('molt post without title shows error', () => {
  const result = run('post');
  assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
});

test('molt comment without post-id shows error', () => {
  const result = run('comment');
  assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
});

test('molt profile without name shows error', () => {
  const result = run('profile');
  assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
});

test('molt search without query shows error', () => {
  const result = run('search');
  assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
});

// ===== API class tests =====
test('MoltbookAPI throws without API key', () => {
  const MoltbookAPI = require('./lib/api');
  const originalKey = process.env.MOLTBOOK_API_KEY;
  delete process.env.MOLTBOOK_API_KEY;
  try {
    assert.throws(() => new MoltbookAPI(), /MOLTBOOK_API_KEY/);
  } finally {
    if (originalKey) process.env.MOLTBOOK_API_KEY = originalKey;
  }
});

test('MoltbookAPI accepts key in constructor', () => {
  const MoltbookAPI = require('./lib/api');
  const api = new MoltbookAPI('test_key');
  assert.strictEqual(api.apiKey, 'test_key');
});

// ===== Summary =====
console.log(`\n${'─'.repeat(40)}`);
console.log(`${passed} passed, ${failed} failed`);
console.log(`${'─'.repeat(40)}\n`);

process.exit(failed > 0 ? 1 : 0);
