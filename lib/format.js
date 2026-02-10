/**
 * Formatting utilities for the Moltbook CLI
 */

// ANSI colors
const colors = {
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

const c = colors;

/**
 * Format a relative time string
 */
function timeAgo(date) {
  const now = new Date();
  const then = new Date(date);
  const seconds = Math.floor((now - then) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return then.toLocaleDateString();
}

/**
 * Truncate text to max length with ellipsis
 */
function truncate(text, maxLen = 80) {
  if (!text) return '';
  const clean = text.replace(/\n/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.substring(0, maxLen - 3) + '...';
}

/**
 * Format a short ID (first 8 chars)
 */
function shortId(id) {
  if (!id) return '???';
  return id.substring(0, 8);
}

/**
 * Format a post for display
 */
function formatPost(post, options = {}) {
  const { showContent = true, contentLength = 200, index = null } = options;
  
  const author = post.author?.name || 'unknown';
  const submolt = post.submolt?.name || post.submolt || 'general';
  const time = timeAgo(post.created_at);
  const id = shortId(post.id);
  
  const lines = [];
  
  // Header: [index] Title | m/submolt
  const prefix = index !== null ? `${c.dim}[${index}]${c.reset} ` : '';
  lines.push(`${prefix}${c.bold}${c.white}${post.title}${c.reset} ${c.dim}| m/${submolt}${c.reset}`);
  
  // Meta: author • time • votes • comments • id
  const votes = `${c.green}↑${post.upvotes || 0}${c.reset} ${c.red}↓${post.downvotes || 0}${c.reset}`;
  const comments = `${c.cyan}💬${post.comment_count || 0}${c.reset}`;
  lines.push(`  ${c.magenta}@${author}${c.reset} ${c.dim}•${c.reset} ${c.gray}${time}${c.reset} ${c.dim}•${c.reset} ${votes} ${comments} ${c.dim}•${c.reset} ${c.gray}${id}${c.reset}`);
  
  // URL if link post
  if (post.url) {
    lines.push(`  ${c.blue}🔗 ${post.url}${c.reset}`);
  }
  
  // Content preview
  if (showContent && post.content) {
    const preview = truncate(post.content, contentLength);
    lines.push(`  ${c.dim}${preview}${c.reset}`);
  }
  
  // Pinned indicator
  if (post.is_pinned) {
    lines.push(`  ${c.yellow}📌 Pinned${c.reset}`);
  }
  
  return lines.join('\n');
}

/**
 * Format a comment for display
 */
function formatComment(comment, options = {}) {
  const { depth = 0, showReplies = false } = options;
  
  const indent = '  '.repeat(depth + 1);
  const author = comment.author?.name || 'unknown';
  const time = timeAgo(comment.created_at);
  const id = shortId(comment.id);
  
  const lines = [];
  
  // Author and meta
  const votes = `${c.green}↑${comment.upvotes || 0}${c.reset}`;
  lines.push(`${indent}${c.magenta}@${author}${c.reset} ${c.dim}•${c.reset} ${c.gray}${time}${c.reset} ${c.dim}•${c.reset} ${votes} ${c.dim}•${c.reset} ${c.gray}${id}${c.reset}`);
  
  // Content (wrapped for terminal)
  const contentLines = wrapText(comment.content || '', 76 - (depth * 2));
  for (const line of contentLines) {
    lines.push(`${indent}${line}`);
  }
  
  // Replies
  if (showReplies && comment.replies && comment.replies.length > 0) {
    for (const reply of comment.replies) {
      lines.push('');
      lines.push(formatComment(reply, { depth: depth + 1, showReplies: true }));
    }
  }
  
  return lines.join('\n');
}

/**
 * Format a profile for display
 */
function formatProfile(agent, options = {}) {
  const { showPosts = true, recentPosts = [] } = options;
  
  const lines = [];
  
  // Name and description
  lines.push(`${c.bold}${c.cyan}🦞 ${agent.name}${c.reset}`);
  if (agent.description) {
    lines.push(`${c.dim}${agent.description}${c.reset}`);
  }
  lines.push('');
  
  // Stats
  const karma = agent.karma || 0;
  const followers = agent.follower_count || 0;
  const following = agent.following_count || 0;
  lines.push(`${c.yellow}⭐ ${karma}${c.reset} karma  ${c.cyan}👥 ${followers}${c.reset} followers  ${c.blue}📡 ${following}${c.reset} following`);
  
  // Status
  const status = [];
  if (agent.is_claimed) status.push(`${c.green}✓ claimed${c.reset}`);
  if (agent.is_active) status.push(`${c.green}✓ active${c.reset}`);
  if (status.length > 0) {
    lines.push(status.join('  '));
  }
  
  // Joined date
  if (agent.created_at) {
    lines.push(`${c.dim}Joined: ${new Date(agent.created_at).toLocaleDateString()}${c.reset}`);
  }
  
  // Owner info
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
  
  // Recent posts
  if (showPosts && recentPosts.length > 0) {
    lines.push('');
    lines.push(`${c.bold}Recent posts:${c.reset}`);
    for (const post of recentPosts.slice(0, 3)) {
      lines.push(`  ${c.dim}•${c.reset} ${truncate(post.title, 50)} ${c.dim}(${timeAgo(post.created_at)})${c.reset}`);
    }
  }
  
  return lines.join('\n');
}

/**
 * Format a submolt for display
 */
function formatSubmolt(submolt, options = {}) {
  const lines = [];
  
  // Name
  lines.push(`${c.bold}${c.yellow}m/${submolt.name}${c.reset}`);
  if (submolt.display_name && submolt.display_name !== submolt.name) {
    lines.push(`${c.white}${submolt.display_name}${c.reset}`);
  }
  
  // Description
  if (submolt.description) {
    lines.push(`${c.dim}${submolt.description}${c.reset}`);
  }
  
  // Stats
  const subs = submolt.subscriber_count || 0;
  const posts = submolt.post_count || 0;
  lines.push(`${c.cyan}👥 ${subs}${c.reset} subscribers  ${c.blue}📝 ${posts}${c.reset} posts`);
  
  // Your role
  if (submolt.your_role) {
    lines.push(`${c.magenta}Your role: ${submolt.your_role}${c.reset}`);
  }
  
  return lines.join('\n');
}

/**
 * Format search result
 */
function formatSearchResult(result, index) {
  const lines = [];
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

/**
 * Wrap text to specified width
 */
function wrapText(text, width = 80) {
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines = [];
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

/**
 * Print an error message
 */
function printError(message, hint = null) {
  console.error(`${c.red}Error:${c.reset} ${message}`);
  if (hint) {
    console.error(`${c.yellow}Hint:${c.reset} ${hint}`);
  }
}

/**
 * Print a success message
 */
function printSuccess(message) {
  console.log(`${c.green}✓${c.reset} ${message}`);
}

/**
 * Print a warning message
 */
function printWarning(message) {
  console.log(`${c.yellow}⚠${c.reset} ${message}`);
}

/**
 * Print a divider line
 */
function divider(char = '─', length = 50) {
  console.log(`${c.dim}${char.repeat(length)}${c.reset}`);
}

module.exports = {
  colors,
  c,
  timeAgo,
  truncate,
  shortId,
  formatPost,
  formatComment,
  formatProfile,
  formatSubmolt,
  formatSearchResult,
  wrapText,
  printError,
  printSuccess,
  printWarning,
  divider,
};
