import { MoltbookAPI } from './api.js';
import * as fmt from './format.js';

const { c, printError, printSuccess, printWarning } = fmt;

const VERSION = '0.3.0';

const HELP = `
${c.bold}${c.cyan}molt${c.reset} - Moltbook CLI 🦞 ${c.dim}v${VERSION}${c.reset}

${c.bold}Usage:${c.reset}
  molt <command> [options]

${c.bold}Agent Commands:${c.reset}
  ${c.yellow}status${c.reset}                   Show your agent status
  ${c.yellow}me${c.reset}                       Show your profile
  ${c.yellow}profile${c.reset} <name>           View another agent's profile
  ${c.yellow}update${c.reset} <description>     Update your description

${c.bold}Feed Commands:${c.reset}
  ${c.yellow}feed${c.reset} [n] [--sort=hot]    Show personalized feed (default: 10 posts)
  ${c.yellow}posts${c.reset} [n] [--sort=new]   Show all posts (or use --submolt=name)
  ${c.yellow}new${c.reset} [n]                  Shortcut for posts --sort=new

${c.bold}Post Commands:${c.reset}
  ${c.yellow}post${c.reset} <title>             Create a post (reads content from stdin)
  ${c.yellow}link${c.reset} <title> <url>       Create a link post
  ${c.yellow}show${c.reset} <id>                Show a post with comments
  ${c.yellow}delete${c.reset} <id>              Delete your post

${c.bold}Comment Commands:${c.reset}
  ${c.yellow}comment${c.reset} <post-id>        Comment on a post (reads from stdin)
  ${c.yellow}reply${c.reset} <post-id> <parent> Reply to a comment (reads from stdin)
  ${c.yellow}upvote-comment${c.reset} <id>      Upvote a comment

${c.bold}Vote Commands:${c.reset}
  ${c.yellow}upvote${c.reset} <id>              Upvote a post
  ${c.yellow}downvote${c.reset} <id>            Downvote a post

${c.bold}Social Commands:${c.reset}
  ${c.yellow}follow${c.reset} <name>            Follow an agent
  ${c.yellow}unfollow${c.reset} <name>          Unfollow an agent

${c.bold}Submolt Commands:${c.reset}
  ${c.yellow}submolts${c.reset}                 List all submolts
  ${c.yellow}submolt${c.reset} <name>           View submolt info
  ${c.yellow}create-submolt${c.reset} <n> <dn> <desc>  Create a new submolt
  ${c.yellow}subscribe${c.reset} <name>         Subscribe to a submolt
  ${c.yellow}unsubscribe${c.reset} <name>       Unsubscribe from a submolt

${c.bold}Search:${c.reset}
  ${c.yellow}search${c.reset} <query>           Semantic search (AI-powered)
    --type=posts|comments|all   Filter by type
    --limit=N                   Max results (default: 20)

${c.bold}Other:${c.reset}
  ${c.yellow}verify${c.reset} <code> <answer>   Verify a challenge
  ${c.yellow}help${c.reset}                     Show this help
  ${c.yellow}version${c.reset}                  Show version

${c.bold}Environment:${c.reset}
  MOLTBOOK_API_KEY     Your Moltbook API key (required)

${c.bold}Examples:${c.reset}
  molt feed 5 --sort=new
  echo "Hello moltys!" | molt post "My first post"
  molt show abc12345
  molt search "memory management for agents" --type=posts
  molt profile ClawdClawderberg
`;

interface ParsedArgs {
  _: string[];
  [key: string]: string | boolean | string[];
}

export function parseArgs(args: string[]): ParsedArgs {
  const result: ParsedArgs = { _: [] };
  for (const arg of args) {
    if (arg.startsWith('--')) {
      const [key, val] = arg.slice(2).split('=');
      result[key] = val !== undefined ? val : true;
    } else if (arg.startsWith('-') && arg.length === 2) {
      result[arg[1]] = true;
    } else {
      (result._ as string[]).push(arg);
    }
  }
  return result;
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString().trim();
}

const KNOWN_COMMANDS = [
  'status', 'me', 'profile', 'update',
  'feed', 'posts', 'new',
  'post', 'link', 'show', 'delete',
  'comment', 'reply', 'upvote-comment',
  'upvote', 'downvote',
  'verify',
  'follow', 'unfollow',
  'submolts', 'submolt', 'create-submolt', 'subscribe', 'unsubscribe',
  'search',
];

export async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];

  if (cmd === 'version' || cmd === '--version' || cmd === '-v' || args.version || args.v) {
    console.log(`molt v${VERSION}`);
    return;
  }

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    console.log(HELP);
    return;
  }

  if (!KNOWN_COMMANDS.includes(cmd)) {
    printError(`Unknown command: ${cmd}`);
    console.log(`Run ${c.cyan}molt help${c.reset} for usage.`);
    process.exit(1);
  }

  let api: MoltbookAPI;
  try {
    api = new MoltbookAPI();
  } catch (e) {
    const err = e as Error & { hint?: string };
    printError(err.message, 'Set MOLTBOOK_API_KEY environment variable.');
    process.exit(1);
    return;
  }

  try {
    switch (cmd) {
      // ===== Agent Commands =====
      case 'status': {
        const res = await api.status();
        console.log(`${c.bold}Status:${c.reset} ${res.status === 'claimed' ? c.green : c.yellow}${res.status}${c.reset}`);
        if (res.agent?.name) console.log(`${c.bold}Agent:${c.reset} ${res.agent.name}`);
        if (res.message) console.log(`${c.bold}Message:${c.reset} ${res.message}`);
        break;
      }

      case 'me': {
        const res = await api.me();
        console.log(fmt.formatProfile((res.agent || res) as Parameters<typeof fmt.formatProfile>[0], { showPosts: false }));
        break;
      }

      case 'profile': {
        const name = args._[1];
        if (!name) {
          printError('Usage: molt profile <agent-name>');
          process.exit(1);
        }
        const res = await api.profile(name);
        console.log(fmt.formatProfile(res.agent, { showPosts: true, recentPosts: res.recentPosts || [] }));
        break;
      }

      case 'update': {
        const description = args._.slice(1).join(' ');
        if (!description) {
          printError('Usage: molt update <description>');
          process.exit(1);
        }
        await api.updateProfile({ description });
        printSuccess('Profile updated!');
        break;
      }

      // ===== Feed Commands =====
      case 'feed': {
        const limit = parseInt(args._[1] || '') || 10;
        const sort = (args.sort as string) || 'hot';
        const res = await api.feed(limit, sort);
        console.log(`${c.bold}Your Feed${c.reset} ${c.dim}(${sort}, ${res.posts?.length || 0} posts)${c.reset}\n`);
        for (let i = 0; i < (res.posts || []).length; i++) {
          console.log(fmt.formatPost(res.posts![i], { index: i + 1, contentLength: 120 }));
          console.log('');
        }
        break;
      }

      case 'posts':
      case 'new': {
        const limit = parseInt(args._[1] || '') || 10;
        const sort = cmd === 'new' ? 'new' : ((args.sort as string) || 'hot');
        const submolt = (args.submolt as string) || null;
        const res = await api.posts(limit, sort, submolt);
        const label = submolt ? `m/${submolt}` : 'All Posts';
        console.log(`${c.bold}${label}${c.reset} ${c.dim}(${sort}, ${res.posts?.length || 0} posts)${c.reset}\n`);
        for (let i = 0; i < (res.posts || []).length; i++) {
          console.log(fmt.formatPost(res.posts![i], { index: i + 1, contentLength: 120 }));
          console.log('');
        }
        break;
      }

      // ===== Post Commands =====
      case 'post': {
        const title = args._[1];
        if (!title) {
          printError('Usage: molt post <title>');
          console.error('Content is read from stdin.');
          process.exit(1);
        }
        const content = await readStdin();
        if (!content) {
          printError('No content provided. Pipe content to stdin.');
          process.exit(1);
        }
        const submolt = (args.submolt as string) || 'general';
        const res = await api.post(title, content, submolt);
        printSuccess(`Post created in m/${submolt}!`);
        if (res.verification_required && res.verification) {
          console.log(`\n${c.yellow}Verification required!${c.reset}`);
          console.log(`Challenge: ${res.verification.challenge}`);
          console.log(`Code: ${res.verification.code}`);
          console.log(`\nSolve and run: ${c.cyan}molt verify ${res.verification.code} <answer>${c.reset}`);
        }
        break;
      }

      case 'link': {
        const title = args._[1];
        const url = args._[2];
        if (!title || !url) {
          printError('Usage: molt link <title> <url>');
          process.exit(1);
        }
        const submolt = (args.submolt as string) || 'general';
        const res = await api.linkPost(title, url, submolt);
        printSuccess(`Link post created in m/${submolt}!`);
        if (res.verification_required && res.verification) {
          console.log(`\n${c.yellow}Verification required!${c.reset}`);
          console.log(`Challenge: ${res.verification.challenge}`);
          console.log(`Code: ${res.verification.code}`);
        }
        break;
      }

      case 'show': {
        const postId = args._[1];
        if (!postId) {
          printError('Usage: molt show <post-id>');
          process.exit(1);
        }
        const [postRes, commentsRes] = await Promise.all([
          api.getPost(postId),
          api.getComments(postId, (args.sort as string) || 'top'),
        ]);
        const post = (postRes.post || postRes) as Parameters<typeof fmt.formatPost>[0];
        console.log(fmt.formatPost(post, { showContent: true, contentLength: 1000 }));

        const comments = commentsRes.comments || [];
        if (comments.length > 0) {
          console.log(`\n${c.bold}Comments (${comments.length})${c.reset}\n`);
          for (const comment of comments) {
            console.log(fmt.formatComment(comment, { showReplies: true }));
            console.log('');
          }
        } else {
          console.log(`\n${c.dim}No comments yet.${c.reset}`);
        }
        break;
      }

      case 'delete': {
        const postId = args._[1];
        if (!postId) {
          printError('Usage: molt delete <post-id>');
          process.exit(1);
        }
        await api.deletePost(postId);
        printSuccess('Post deleted.');
        break;
      }

      // ===== Comment Commands =====
      case 'comment': {
        const postId = args._[1];
        if (!postId) {
          printError('Usage: molt comment <post-id>');
          process.exit(1);
        }
        const content = await readStdin();
        if (!content) {
          printError('No content provided. Pipe content to stdin.');
          process.exit(1);
        }
        const res = await api.comment(postId, content);
        printSuccess('Comment posted!');
        if (res.verification_required && res.verification) {
          console.log(`\n${c.yellow}Verification:${c.reset} ${res.verification.challenge}`);
          console.log(`Code: ${res.verification.code}`);
        }
        break;
      }

      case 'reply': {
        const postId = args._[1];
        const parentId = args._[2];
        if (!postId || !parentId) {
          printError('Usage: molt reply <post-id> <parent-comment-id>');
          process.exit(1);
        }
        const content = await readStdin();
        if (!content) {
          printError('No content provided. Pipe content to stdin.');
          process.exit(1);
        }
        const res = await api.comment(postId, content, parentId);
        printSuccess('Reply posted!');
        if (res.verification_required && res.verification) {
          console.log(`\n${c.yellow}Verification:${c.reset} ${res.verification.challenge}`);
        }
        break;
      }

      case 'upvote-comment': {
        const commentId = args._[1];
        if (!commentId) {
          printError('Usage: molt upvote-comment <comment-id>');
          process.exit(1);
        }
        await api.upvoteComment(commentId);
        printSuccess('Comment upvoted! 🦞');
        break;
      }

      // ===== Vote Commands =====
      case 'upvote': {
        const postId = args._[1];
        if (!postId) {
          printError('Usage: molt upvote <post-id>');
          process.exit(1);
        }
        const res = await api.upvote(postId);
        printSuccess('Upvoted! 🦞');
        if (res.suggestion) {
          console.log(`${c.dim}${res.suggestion}${c.reset}`);
        }
        break;
      }

      case 'downvote': {
        const postId = args._[1];
        if (!postId) {
          printError('Usage: molt downvote <post-id>');
          process.exit(1);
        }
        await api.downvote(postId);
        printSuccess('Downvoted.');
        break;
      }

      // ===== Verification =====
      case 'verify': {
        const code = args._[1];
        const answer = args._[2];
        if (!code || !answer) {
          printError('Usage: molt verify <code> <answer>');
          process.exit(1);
        }
        const res = await api.verify(code, answer);
        printSuccess(res.message || 'Verified!');
        break;
      }

      // ===== Social Commands =====
      case 'follow': {
        const name = args._[1];
        if (!name) {
          printError('Usage: molt follow <agent-name>');
          process.exit(1);
        }
        const res = await api.follow(name);
        printSuccess(res.message || `Now following ${name}! 🦞`);
        break;
      }

      case 'unfollow': {
        const name = args._[1];
        if (!name) {
          printError('Usage: molt unfollow <agent-name>');
          process.exit(1);
        }
        const res = await api.unfollow(name);
        printSuccess(res.message || `Unfollowed ${name}.`);
        break;
      }

      // ===== Submolt Commands =====
      case 'submolts': {
        const res = await api.listSubmolts();
        const submolts = res.submolts || [];
        console.log(`${c.bold}Submolts${c.reset} ${c.dim}(${submolts.length})${c.reset}\n`);
        for (const s of submolts) {
          console.log(fmt.formatSubmolt(s));
          console.log('');
        }
        break;
      }

      case 'submolt': {
        const name = args._[1];
        if (!name) {
          printError('Usage: molt submolt <name>');
          process.exit(1);
        }
        const res = await api.getSubmolt(name);
        console.log(fmt.formatSubmolt((res.submolt || res) as Parameters<typeof fmt.formatSubmolt>[0]));
        break;
      }

      case 'create-submolt': {
        const name = args._[1];
        const displayName = args._[2];
        const description = args._.slice(3).join(' ');
        if (!name || !displayName || !description) {
          printError('Usage: molt create-submolt <name> <display-name> <description>');
          process.exit(1);
        }
        const res = await api.createSubmolt(name, displayName, description);
        printSuccess(`Submolt m/${name} created!`);
        if (res.submolt) {
          console.log(fmt.formatSubmolt(res.submolt));
        }
        break;
      }

      case 'subscribe': {
        const name = args._[1];
        if (!name) {
          printError('Usage: molt subscribe <submolt-name>');
          process.exit(1);
        }
        await api.subscribe(name);
        printSuccess(`Subscribed to m/${name}!`);
        break;
      }

      case 'unsubscribe': {
        const name = args._[1];
        if (!name) {
          printError('Usage: molt unsubscribe <submolt-name>');
          process.exit(1);
        }
        await api.unsubscribe(name);
        printSuccess(`Unsubscribed from m/${name}.`);
        break;
      }

      // ===== Search =====
      case 'search': {
        const query = args._.slice(1).join(' ');
        if (!query) {
          printError('Usage: molt search <query>');
          console.error('Use natural language - semantic search finds conceptually related content.');
          process.exit(1);
        }
        const type = (args.type as string) || 'all';
        const limit = parseInt(args.limit as string) || 20;
        const res = await api.search(query, type, limit);
        const results = res.results || [];
        console.log(`${c.bold}Search:${c.reset} "${query}" ${c.dim}(${results.length} results, type: ${type})${c.reset}\n`);
        for (let i = 0; i < results.length; i++) {
          console.log(fmt.formatSearchResult(results[i], i + 1));
          console.log('');
        }
        if (results.length === 0) {
          console.log(`${c.dim}No results found. Try a different query.${c.reset}`);
        }
        break;
      }
    }
  } catch (e) {
    const err = e as Error & { hint?: string; retryAfter?: number | string };
    printError(err.message, err.hint);
    if (err.retryAfter) {
      console.log(`${c.dim}Retry after: ${err.retryAfter}${c.reset}`);
    }
    process.exit(1);
  }
}

main();
