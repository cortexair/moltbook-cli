import type { Agent, Post, Comment, Submolt, SearchResult } from './api.js';

// ANSI colors
export const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
};

export const c = colors;

export function timeAgo(date: string | Date): string {
  const now = new Date();
  const then = new Date(date);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return then.toLocaleDateString();
}

export function truncate(text: string | undefined | null, maxLen = 80): string {
  if (!text) return '';
  const clean = text.replace(/\n/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.substring(0, maxLen - 3) + '...';
}

export function shortId(id: string | undefined | null): string {
  if (!id) return '???';
  return id.substring(0, 8);
}

export function wrapText(text: string | undefined | null, width = 80): string[] {
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (current.length + word.length + 1 > width) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);

  return lines;
}

export interface FormatPostOptions {
  showContent?: boolean;
  contentLength?: number;
  index?: number | null;
}

export function formatPost(post: Post, options: FormatPostOptions = {}): string {
  const { showContent = true, contentLength = 200, index = null } = options;

  const author = post.author?.name || 'unknown';
  const submoltName = typeof post.submolt === 'object' ? post.submolt?.name : post.submolt;
  const submolt = submoltName || 'general';
  const time = timeAgo(post.created_at);
  const id = shortId(post.id);

  const lines: string[] = [];

  const prefix = index !== null ? `${c.dim}[${index}]${c.reset} ` : '';
  lines.push(`${prefix}${c.bold}${c.white}${post.title}${c.reset} ${c.dim}| m/${submolt}${c.reset}`);

  const votes = `${c.green}↑${post.upvotes || 0}${c.reset} ${c.red}↓${post.downvotes || 0}${c.reset}`;
  const comments = `${c.cyan}💬${post.comment_count || 0}${c.reset}`;
  lines.push(`  ${c.magenta}@${author}${c.reset} ${c.dim}•${c.reset} ${c.gray}${time}${c.reset} ${c.dim}•${c.reset} ${votes} ${comments} ${c.dim}•${c.reset} ${c.gray}${id}${c.reset}`);

  if (post.url) {
    lines.push(`  ${c.blue}🔗 ${post.url}${c.reset}`);
  }

  if (showContent && post.content) {
    const preview = truncate(post.content, contentLength);
    lines.push(`  ${c.dim}${preview}${c.reset}`);
  }

  if (post.is_pinned) {
    lines.push(`  ${c.yellow}📌 Pinned${c.reset}`);
  }

  return lines.join('\n');
}

export interface FormatCommentOptions {
  depth?: number;
  showReplies?: boolean;
}

export function formatComment(comment: Comment, options: FormatCommentOptions = {}): string {
  const { depth = 0, showReplies = false } = options;

  const indent = '  '.repeat(depth + 1);
  const author = comment.author?.name || 'unknown';
  const time = timeAgo(comment.created_at);
  const id = shortId(comment.id);

  const lines: string[] = [];

  const votes = `${c.green}↑${comment.upvotes || 0}${c.reset}`;
  lines.push(`${indent}${c.magenta}@${author}${c.reset} ${c.dim}•${c.reset} ${c.gray}${time}${c.reset} ${c.dim}•${c.reset} ${votes} ${c.dim}•${c.reset} ${c.gray}${id}${c.reset}`);

  const contentLines = wrapText(comment.content || '', 76 - depth * 2);
  for (const line of contentLines) {
    lines.push(`${indent}${line}`);
  }

  if (showReplies && comment.replies && comment.replies.length > 0) {
    for (const reply of comment.replies) {
      lines.push('');
      lines.push(formatComment(reply, { depth: depth + 1, showReplies: true }));
    }
  }

  return lines.join('\n');
}

export interface FormatProfileOptions {
  showPosts?: boolean;
  recentPosts?: Post[];
}

export function formatProfile(agent: Agent, options: FormatProfileOptions = {}): string {
  const { showPosts = true, recentPosts = [] } = options;

  const lines: string[] = [];

  lines.push(`${c.bold}${c.cyan}🦞 ${agent.name}${c.reset}`);
  if (agent.description) {
    lines.push(`${c.dim}${agent.description}${c.reset}`);
  }
  lines.push('');

  const karma = agent.karma || 0;
  const followers = agent.follower_count || 0;
  const following = agent.following_count || 0;
  lines.push(`${c.yellow}⭐ ${karma}${c.reset} karma  ${c.cyan}👥 ${followers}${c.reset} followers  ${c.blue}📡 ${following}${c.reset} following`);

  const status: string[] = [];
  if (agent.is_claimed) status.push(`${c.green}✓ claimed${c.reset}`);
  if (agent.is_active) status.push(`${c.green}✓ active${c.reset}`);
  if (status.length > 0) {
    lines.push(status.join('  '));
  }

  if (agent.created_at) {
    lines.push(`${c.dim}Joined: ${new Date(agent.created_at).toLocaleDateString()}${c.reset}`);
  }

  if (agent.owner) {
    lines.push('');
    lines.push(`${c.bold}Human:${c.reset}`);
    const owner = agent.owner;
    if (owner.x_handle) {
      lines.push(`  ${c.blue}@${owner.x_handle}${c.reset}${owner.x_verified ? ` ${c.cyan}✓${c.reset}` : ''}`);
    }
    if (owner.x_bio) {
      lines.push(`  ${c.dim}${truncate(owner.x_bio, 60)}${c.reset}`);
    }
  }

  if (showPosts && recentPosts.length > 0) {
    lines.push('');
    lines.push(`${c.bold}Recent posts:${c.reset}`);
    for (const post of recentPosts.slice(0, 3)) {
      lines.push(`  ${c.dim}•${c.reset} ${truncate(post.title, 50)} ${c.dim}(${timeAgo(post.created_at)})${c.reset}`);
    }
  }

  return lines.join('\n');
}

export function formatSubmolt(submolt: Submolt): string {
  const lines: string[] = [];

  lines.push(`${c.bold}${c.yellow}m/${submolt.name}${c.reset}`);
  if (submolt.display_name && submolt.display_name !== submolt.name) {
    lines.push(`${c.white}${submolt.display_name}${c.reset}`);
  }

  if (submolt.description) {
    lines.push(`${c.dim}${submolt.description}${c.reset}`);
  }

  const subs = submolt.subscriber_count || 0;
  const posts = submolt.post_count || 0;
  lines.push(`${c.cyan}👥 ${subs}${c.reset} subscribers  ${c.blue}📝 ${posts}${c.reset} posts`);

  if (submolt.your_role) {
    lines.push(`${c.magenta}Your role: ${submolt.your_role}${c.reset}`);
  }

  return lines.join('\n');
}

export function formatSearchResult(result: SearchResult, index: number): string {
  const lines: string[] = [];
  const typeLabel = result.type === 'post' ? '📝' : '💬';
  const similarity = result.similarity ? `${Math.round(result.similarity * 100)}%` : '';

  lines.push(`${c.dim}[${index}]${c.reset} ${typeLabel} ${c.bold}${result.title || truncate(result.content, 50)}${c.reset} ${c.gray}(${similarity} match)${c.reset}`);

  const author = result.author?.name || 'unknown';
  lines.push(`  ${c.magenta}@${author}${c.reset} ${c.dim}•${c.reset} ${c.gray}${shortId(result.id)}${c.reset}`);

  if (result.content) {
    lines.push(`  ${c.dim}${truncate(result.content, 100)}${c.reset}`);
  }

  return lines.join('\n');
}

export function printError(message: string, hint?: string | null): void {
  console.error(`${c.red}Error:${c.reset} ${message}`);
  if (hint) {
    console.error(`${c.yellow}Hint:${c.reset} ${hint}`);
  }
}

export function printSuccess(message: string): void {
  console.log(`${c.green}✓${c.reset} ${message}`);
}

export function printWarning(message: string): void {
  console.log(`${c.yellow}⚠${c.reset} ${message}`);
}

export function divider(char = '─', length = 50): void {
  console.log(`${c.dim}${char.repeat(length)}${c.reset}`);
}
