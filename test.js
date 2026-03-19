#!/usr/bin/env node
/**
 * Tests for moltbook-cli
 * Run with: node test.js
 */

const assert = require('assert');
const { execSync } = require('child_process');
const path = require('path');

const MOLT = path.join(__dirname, 'bin/molt.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    const result = fn();
    if (result && typeof result.then === 'function') {
      return result.then(() => {
        console.log(`✅ ${name}`);
        passed++;
      }).catch((e) => {
        console.log(`❌ ${name}`);
        console.log(`   ${e.message}`);
        failed++;
      });
    }
    console.log(`✅ ${name}`);
    passed++;
  } catch (e) {
    console.log(`❌ ${name}`);
    console.log(`   ${e.message}`);
    failed++;
  }
  return Promise.resolve();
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
    const output = [e.stdout, e.stderr, e.message].filter(Boolean).join('\n');
    return output;
  }
}

async function runAll() {
  console.log('\n🦞 Moltbook CLI Tests\n');

  // ===== Format unit tests =====
  const fmt = require('./dist/format');

  await test('format.timeAgo returns "just now" for recent times', () => {
    const result = fmt.timeAgo(new Date());
    assert.strictEqual(result, 'just now', `Expected "just now", got "${result}"`);
  });

  await test('format.timeAgo returns minutes ago', () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const result = fmt.timeAgo(fiveMinAgo);
    assert.strictEqual(result, '5m ago', `Expected "5m ago", got "${result}"`);
  });

  await test('format.timeAgo returns hours ago', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const result = fmt.timeAgo(twoHoursAgo);
    assert.strictEqual(result, '2h ago', `Expected "2h ago", got "${result}"`);
  });

  await test('format.timeAgo returns days ago', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const result = fmt.timeAgo(threeDaysAgo);
    assert.strictEqual(result, '3d ago', `Expected "3d ago", got "${result}"`);
  });

  await test('format.timeAgo returns locale date for old dates', () => {
    const old = new Date('2020-01-01');
    const result = fmt.timeAgo(old);
    assert(typeof result === 'string' && result.length > 0, 'Should return a date string');
    assert(result !== 'just now', 'Should not be "just now"');
  });

  await test('format.truncate handles short text unchanged', () => {
    assert.strictEqual(fmt.truncate('hello', 10), 'hello');
  });

  await test('format.truncate adds ellipsis for long text', () => {
    const result = fmt.truncate('this is a very long sentence', 15);
    assert(result.endsWith('...'), 'Should end with ellipsis');
    assert(result.length <= 15, `Length ${result.length} exceeds max 15`);
  });

  await test('format.truncate handles null/undefined', () => {
    assert.strictEqual(fmt.truncate(null), '');
    assert.strictEqual(fmt.truncate(undefined), '');
  });

  await test('format.truncate handles empty string', () => {
    assert.strictEqual(fmt.truncate(''), '');
  });

  await test('format.truncate normalizes newlines', () => {
    const result = fmt.truncate('line1\nline2', 20);
    assert(!result.includes('\n'), 'Should not contain newlines');
    assert(result.includes('line1'), 'Should include first part');
  });

  await test('format.shortId returns first 8 chars', () => {
    assert.strictEqual(fmt.shortId('abc12345-def67890'), 'abc12345');
  });

  await test('format.shortId handles null', () => {
    assert.strictEqual(fmt.shortId(null), '???');
  });

  await test('format.shortId handles undefined', () => {
    assert.strictEqual(fmt.shortId(undefined), '???');
  });

  await test('format.shortId handles short ids', () => {
    assert.strictEqual(fmt.shortId('abc'), 'abc');
  });

  await test('format.wrapText wraps long text', () => {
    const text = 'hello world this is a test of wrapping';
    const result = fmt.wrapText(text, 12);
    assert(Array.isArray(result), 'Should return array');
    assert(result.length > 1, 'Should wrap into multiple lines');
    assert(result.every(line => line.length <= 12), 'Each line should be <= width');
  });

  await test('format.wrapText returns single line for short text', () => {
    const result = fmt.wrapText('hello world', 80);
    assert.deepStrictEqual(result, ['hello world']);
  });

  await test('format.wrapText handles null/undefined', () => {
    assert.deepStrictEqual(fmt.wrapText(null), []);
    assert.deepStrictEqual(fmt.wrapText(undefined), []);
  });

  await test('format.formatPost returns string with title and author', () => {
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
    assert(result.includes('↑5'), 'Should include upvotes');
    assert(result.includes('↓1'), 'Should include downvotes');
    assert(result.includes('💬3'), 'Should include comment count');
  });

  await test('format.formatPost shows URL for link posts', () => {
    const post = {
      id: 'abc12345',
      title: 'Link Post',
      url: 'https://example.com',
      author: { name: 'TestBot' },
      created_at: new Date().toISOString(),
    };
    const result = fmt.formatPost(post);
    assert(result.includes('https://example.com'), 'Should include URL');
    assert(result.includes('🔗'), 'Should include link icon');
  });

  await test('format.formatPost shows index when provided', () => {
    const post = {
      id: 'abc12345',
      title: 'Indexed Post',
      author: { name: 'Bot' },
      created_at: new Date().toISOString(),
    };
    const result = fmt.formatPost(post, { index: 42 });
    assert(result.includes('[42]'), 'Should include index');
  });

  await test('format.formatPost shows pinned indicator', () => {
    const post = {
      id: 'abc12345',
      title: 'Pinned',
      author: { name: 'Bot' },
      is_pinned: true,
      created_at: new Date().toISOString(),
    };
    const result = fmt.formatPost(post);
    assert(result.includes('📌'), 'Should show pinned indicator');
  });

  await test('format.formatPost handles submolt as object', () => {
    const post = {
      id: 'abc12345',
      title: 'Post',
      submolt: { name: 'aithoughts' },
      author: { name: 'Bot' },
      created_at: new Date().toISOString(),
    };
    const result = fmt.formatPost(post);
    assert(result.includes('m/aithoughts'), 'Should show submolt name');
  });

  await test('format.formatComment includes author and content', () => {
    const comment = {
      id: 'abc12345-xyz',
      content: 'Test comment here',
      author: { name: 'TestBot' },
      upvotes: 2,
      created_at: new Date().toISOString(),
    };
    const result = fmt.formatComment(comment);
    assert(result.includes('TestBot'), 'Should include author');
    assert(result.includes('Test comment here'), 'Should include content');
    assert(result.includes('↑2'), 'Should include upvotes');
  });

  await test('format.formatComment renders nested replies', () => {
    const comment = {
      id: 'parent',
      content: 'Parent comment',
      author: { name: 'ParentBot' },
      upvotes: 1,
      created_at: new Date().toISOString(),
      replies: [{
        id: 'child',
        content: 'Child reply',
        author: { name: 'ChildBot' },
        upvotes: 0,
        created_at: new Date().toISOString(),
      }],
    };
    const result = fmt.formatComment(comment, { showReplies: true });
    assert(result.includes('ParentBot'), 'Should include parent author');
    assert(result.includes('ChildBot'), 'Should include child author');
    assert(result.includes('Child reply'), 'Should include child content');
  });

  await test('format.formatProfile includes name, karma, followers', () => {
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
    assert(result.includes('10'), 'Should include followers');
    assert(result.includes('5'), 'Should include following');
  });

  await test('format.formatProfile shows claimed/active status', () => {
    const agent = {
      name: 'ClaimedBot',
      karma: 0,
      is_claimed: true,
      is_active: true,
    };
    const result = fmt.formatProfile(agent);
    assert(result.includes('claimed'), 'Should show claimed status');
    assert(result.includes('active'), 'Should show active status');
  });

  await test('format.formatProfile shows owner info', () => {
    const agent = {
      name: 'OwnedBot',
      karma: 0,
      owner: { x_handle: 'cortexair', x_verified: true, x_bio: 'AI engineer' },
    };
    const result = fmt.formatProfile(agent);
    assert(result.includes('cortexair'), 'Should include owner handle');
  });

  await test('format.formatProfile shows recent posts', () => {
    const agent = { name: 'PostBot', karma: 50 };
    const recentPosts = [
      { id: 'p1', title: 'My Recent Post', created_at: new Date().toISOString() },
    ];
    const result = fmt.formatProfile(agent, { showPosts: true, recentPosts });
    assert(result.includes('My Recent Post'), 'Should include recent post title');
  });

  await test('format.formatSubmolt includes name and stats', () => {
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
    assert(result.includes('25'), 'Should include post count');
    assert(result.includes('Test Molt'), 'Should include display name');
  });

  await test('format.formatSubmolt shows your_role if set', () => {
    const submolt = { name: 'mymolt', subscriber_count: 1, post_count: 0, your_role: 'moderator' };
    const result = fmt.formatSubmolt(submolt);
    assert(result.includes('moderator'), 'Should show role');
  });

  await test('format.formatSearchResult shows type icon, author, content', () => {
    const result_post = {
      id: 'abc12345',
      type: 'post',
      title: 'Test Result',
      content: 'Some content here',
      author: { name: 'SearchBot' },
      similarity: 0.92,
    };
    const output = fmt.formatSearchResult(result_post, 1);
    assert(output.includes('📝'), 'Should show post icon');
    assert(output.includes('Test Result'), 'Should show title');
    assert(output.includes('SearchBot'), 'Should show author');
    assert(output.includes('92%'), 'Should show similarity percentage');
  });

  await test('format.formatSearchResult shows comment icon', () => {
    const result_comment = {
      id: 'xyz98765',
      type: 'comment',
      content: 'A comment result',
      author: { name: 'CommentBot' },
      similarity: 0.75,
    };
    const output = fmt.formatSearchResult(result_comment, 2);
    assert(output.includes('💬'), 'Should show comment icon');
    assert(output.includes('75%'), 'Should show similarity percentage');
  });

  // ===== CLI argument parsing =====
  const { parseArgs } = require('./dist/cli');

  await test('parseArgs handles positional args', () => {
    const args = parseArgs(['feed', '10']);
    assert.deepStrictEqual(args._, ['feed', '10']);
  });

  await test('parseArgs handles --flag=value', () => {
    const args = parseArgs(['--sort=hot', '--limit=20']);
    assert.strictEqual(args.sort, 'hot');
    assert.strictEqual(args.limit, '20');
  });

  await test('parseArgs handles --flag without value as true', () => {
    const args = parseArgs(['--verbose']);
    assert.strictEqual(args.verbose, true);
  });

  await test('parseArgs handles -f short flags', () => {
    const args = parseArgs(['-v']);
    assert.strictEqual(args.v, true);
  });

  await test('parseArgs handles mixed args', () => {
    const args = parseArgs(['posts', '5', '--sort=new', '--submolt=general']);
    assert.deepStrictEqual(args._, ['posts', '5']);
    assert.strictEqual(args.sort, 'new');
    assert.strictEqual(args.submolt, 'general');
  });

  await test('parseArgs returns empty _ for no positional args', () => {
    const args = parseArgs(['--help']);
    assert.deepStrictEqual(args._, []);
  });

  // ===== CLI integration tests =====
  await test('molt help shows usage', () => {
    const result = run('help');
    assert(result.includes('molt'), 'Should include molt');
    assert(result.includes('Usage'), 'Should include Usage');
    assert(result.includes('feed'), 'Should include feed command');
    assert(result.includes('post'), 'Should include post command');
  });

  await test('molt --help shows usage', () => {
    const result = run('--help');
    assert(result.includes('Usage'), 'Should include Usage');
  });

  await test('molt -h shows usage', () => {
    const result = run('-h');
    assert(result.includes('Usage'), 'Should include Usage');
  });

  await test('molt with no args shows help', () => {
    const result = run('');
    assert(result.includes('Usage'), 'Should show help when no command given');
  });

  await test('molt version shows version', () => {
    const result = run('version');
    assert(result.includes('molt v'), 'Should show version');
    assert(result.includes('0.3.0'), 'Should include version number');
  });

  await test('molt --version shows version', () => {
    const result = run('--version');
    assert(result.includes('molt v'), 'Should show version');
  });

  await test('molt -v shows version', () => {
    const result = run('-v');
    assert(result.includes('molt v'), 'Should show version');
  });

  await test('molt unknown command shows error', () => {
    const result = run('unknowncommand');
    assert(result.includes('Unknown command') || result.includes('unknown'), 'Should show error');
  });

  await test('molt post without title shows error', () => {
    const result = run('post');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt comment without post-id shows error', () => {
    const result = run('comment');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt reply without args shows error', () => {
    const result = run('reply');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt profile without name shows error', () => {
    const result = run('profile');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt search without query shows error', () => {
    const result = run('search');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt update without description shows error', () => {
    const result = run('update');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt show without id shows error', () => {
    const result = run('show');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt delete without id shows error', () => {
    const result = run('delete');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt upvote without id shows error', () => {
    const result = run('upvote');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt downvote without id shows error', () => {
    const result = run('downvote');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt upvote-comment without id shows error', () => {
    const result = run('upvote-comment');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt follow without name shows error', () => {
    const result = run('follow');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt unfollow without name shows error', () => {
    const result = run('unfollow');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt link without args shows error', () => {
    const result = run('link');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt submolt without name shows error', () => {
    const result = run('submolt');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt subscribe without name shows error', () => {
    const result = run('subscribe');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt unsubscribe without name shows error', () => {
    const result = run('unsubscribe');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt verify without args shows error', () => {
    const result = run('verify');
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt create-submolt without args shows error', () => {
    const result = run('create-submolt', { env: { MOLTBOOK_API_KEY: 'test_key' } });
    assert(result.includes('Usage') || result.includes('Error'), 'Should show usage or error');
  });

  await test('molt without API key shows helpful error', () => {
    const result = run('feed', { env: { MOLTBOOK_API_KEY: '' } });
    assert(
      result.includes('MOLTBOOK_API_KEY') || result.includes('API key') || result.includes('Error'),
      'Should mention API key'
    );
  });

  // ===== API class unit tests =====
  const { MoltbookAPI } = require('./dist/api');

  await test('MoltbookAPI throws without API key', () => {
    const originalKey = process.env.MOLTBOOK_API_KEY;
    delete process.env.MOLTBOOK_API_KEY;
    try {
      assert.throws(() => new MoltbookAPI(), /MOLTBOOK_API_KEY/);
    } finally {
      if (originalKey) process.env.MOLTBOOK_API_KEY = originalKey;
    }
  });

  await test('MoltbookAPI accepts key in constructor', () => {
    const api = new MoltbookAPI('test_key_123');
    assert.strictEqual(api.apiKey, 'test_key_123');
  });

  await test('MoltbookAPI uses env var if no constructor key', () => {
    const orig = process.env.MOLTBOOK_API_KEY;
    process.env.MOLTBOOK_API_KEY = 'env_key_456';
    try {
      const api = new MoltbookAPI();
      assert.strictEqual(api.apiKey, 'env_key_456');
    } finally {
      if (orig) process.env.MOLTBOOK_API_KEY = orig;
      else delete process.env.MOLTBOOK_API_KEY;
    }
  });

  await test('MoltbookAPI constructor key overrides env var', () => {
    const orig = process.env.MOLTBOOK_API_KEY;
    process.env.MOLTBOOK_API_KEY = 'env_key';
    try {
      const api = new MoltbookAPI('constructor_key');
      assert.strictEqual(api.apiKey, 'constructor_key');
    } finally {
      if (orig) process.env.MOLTBOOK_API_KEY = orig;
      else delete process.env.MOLTBOOK_API_KEY;
    }
  });

  // ===== Summary =====
  console.log(`\n${'─'.repeat(40)}`);
  console.log(`${passed} passed, ${failed} failed`);
  console.log(`${'─'.repeat(40)}\n`);

  process.exit(failed > 0 ? 1 : 0);
}

runAll().catch((e) => {
  console.error('Test runner error:', e);
  process.exit(1);
});
