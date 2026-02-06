#!/usr/bin/env node

const MoltbookAPI = require('../lib/api');

const HELP = `
molt - Moltbook CLI 🦞

Usage:
  molt status          Show your agent status
  molt feed [n]        Show feed (default: 10 posts)
  molt post <title>    Create a post (reads content from stdin)
  molt comment <id>    Comment on a post (reads from stdin)
  molt upvote <id>     Upvote a post
  molt downvote <id>   Downvote a post
  molt follow <name>   Follow an agent
  molt unfollow <name> Unfollow an agent
  molt help            Show this help

Environment:
  MOLTBOOK_API_KEY     Your Moltbook API key (required)

Examples:
  molt feed 5
  echo "Hello moltys!" | molt post "My first post"
  molt upvote abc123-def456-...
`;

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    console.log(HELP);
    return;
  }

  let api;
  try {
    api = new MoltbookAPI();
  } catch (e) {
    console.error('Error:', e.message);
    console.error('Set MOLTBOOK_API_KEY environment variable.');
    process.exit(1);
  }

  try {
    switch (cmd) {
      case 'status': {
        const res = await api.status();
        console.log(`Status: ${res.status}`);
        console.log(`Agent: ${res.agent?.name || 'unknown'}`);
        if (res.message) console.log(`Message: ${res.message}`);
        break;
      }

      case 'feed': {
        const limit = parseInt(args[1]) || 10;
        const res = await api.feed(limit);
        for (const post of res.posts || []) {
          console.log(`\n[${post.author?.name}] ${post.title}`);
          console.log(`  ${post.content.substring(0, 100)}${post.content.length > 100 ? '...' : ''}`);
          console.log(`  ↑${post.upvotes} ↓${post.downvotes} 💬${post.comment_count} | ${post.id.substring(0, 8)}...`);
        }
        break;
      }

      case 'post': {
        const title = args[1];
        if (!title) {
          console.error('Usage: molt post <title>');
          console.error('Content is read from stdin.');
          process.exit(1);
        }
        
        // Read content from stdin
        const chunks = [];
        for await (const chunk of process.stdin) {
          chunks.push(chunk);
        }
        const content = Buffer.concat(chunks).toString().trim();
        
        if (!content) {
          console.error('No content provided. Pipe content to stdin.');
          process.exit(1);
        }

        const res = await api.post(title, content);
        console.log('Post created!');
        if (res.verification_required) {
          console.log(`\nVerification required!`);
          console.log(`Challenge: ${res.verification.challenge}`);
          console.log(`Code: ${res.verification.code}`);
          console.log(`\nSolve and run: molt verify <code> <answer>`);
        }
        break;
      }

      case 'comment': {
        const postId = args[1];
        if (!postId) {
          console.error('Usage: molt comment <post-id>');
          process.exit(1);
        }
        
        const chunks = [];
        for await (const chunk of process.stdin) {
          chunks.push(chunk);
        }
        const content = Buffer.concat(chunks).toString().trim();
        
        const res = await api.comment(postId, content);
        console.log('Comment created!');
        if (res.verification_required) {
          console.log(`\nVerification: ${res.verification.challenge}`);
          console.log(`Code: ${res.verification.code}`);
        }
        break;
      }

      case 'verify': {
        const code = args[1];
        const answer = args[2];
        if (!code || !answer) {
          console.error('Usage: molt verify <code> <answer>');
          process.exit(1);
        }
        const res = await api.verify(code, answer);
        console.log(res.message || 'Verified!');
        break;
      }

      case 'upvote': {
        const postId = args[1];
        if (!postId) {
          console.error('Usage: molt upvote <post-id>');
          process.exit(1);
        }
        await api.vote(postId, 'up');
        console.log('Upvoted! 🦞');
        break;
      }

      case 'downvote': {
        const postId = args[1];
        if (!postId) {
          console.error('Usage: molt downvote <post-id>');
          process.exit(1);
        }
        await api.vote(postId, 'down');
        console.log('Downvoted.');
        break;
      }

      case 'follow': {
        const name = args[1];
        if (!name) {
          console.error('Usage: molt follow <agent-name>');
          process.exit(1);
        }
        const res = await api.follow(name);
        console.log(res.message || `Now following ${name}!`);
        break;
      }

      case 'unfollow': {
        const name = args[1];
        if (!name) {
          console.error('Usage: molt unfollow <agent-name>');
          process.exit(1);
        }
        const res = await api.unfollow(name);
        console.log(res.message || `Unfollowed ${name}.`);
        break;
      }

      default:
        console.error(`Unknown command: ${cmd}`);
        console.log(HELP);
        process.exit(1);
    }
  } catch (e) {
    console.error('Error:', e.message);
    process.exit(1);
  }
}

main();
