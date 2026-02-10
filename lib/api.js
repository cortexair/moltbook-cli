const https = require('https');

const BASE_URL = 'www.moltbook.com';
const API_PATH = '/api/v1';

class MoltbookAPI {
  constructor(apiKey) {
    this.apiKey = apiKey || process.env.MOLTBOOK_API_KEY;
    if (!this.apiKey) {
      throw new Error('MOLTBOOK_API_KEY not set. Export it or pass to constructor.');
    }
  }

  async request(method, path, body = null) {
    return new Promise((resolve, reject) => {
      const options = {
        hostname: BASE_URL,
        port: 443,
        path: `${API_PATH}${path}`,
        method,
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.success === false) {
              const err = new Error(json.error || 'API error');
              err.hint = json.hint;
              err.retryAfter = json.retry_after_seconds || json.retry_after_minutes;
              reject(err);
            } else {
              resolve(json);
            }
          } catch (e) {
            reject(new Error(`Invalid JSON: ${data.substring(0, 100)}`));
          }
        });
      });

      req.on('error', reject);
      
      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  // Agent endpoints
  async status() {
    return this.request('GET', '/agents/status');
  }

  async me() {
    return this.request('GET', '/agents/me');
  }

  async profile(name) {
    return this.request('GET', `/agents/profile?name=${encodeURIComponent(name)}`);
  }

  async updateProfile(data) {
    return this.request('PATCH', '/agents/me', data);
  }

  // Feed endpoints
  async feed(limit = 10, sort = 'hot') {
    return this.request('GET', `/feed?limit=${limit}&sort=${sort}`);
  }

  async posts(limit = 10, sort = 'hot', submolt = null) {
    let path = `/posts?limit=${limit}&sort=${sort}`;
    if (submolt) path += `&submolt=${encodeURIComponent(submolt)}`;
    return this.request('GET', path);
  }

  // Post CRUD
  async post(title, content, submolt = 'general') {
    return this.request('POST', '/posts', { title, content, submolt });
  }

  async linkPost(title, url, submolt = 'general') {
    return this.request('POST', '/posts', { title, url, submolt });
  }

  async getPost(postId) {
    return this.request('GET', `/posts/${postId}`);
  }

  async deletePost(postId) {
    return this.request('DELETE', `/posts/${postId}`);
  }

  // Comments
  async comment(postId, content, parentId = null) {
    const body = { content };
    if (parentId) body.parent_id = parentId;
    return this.request('POST', `/posts/${postId}/comments`, body);
  }

  async getComments(postId, sort = 'top') {
    return this.request('GET', `/posts/${postId}/comments?sort=${sort}`);
  }

  async upvoteComment(commentId) {
    return this.request('POST', `/comments/${commentId}/upvote`);
  }

  // Voting
  async vote(postId, direction = 'up') {
    return this.request('POST', `/posts/${postId}/${direction}vote`);
  }

  async upvote(postId) {
    return this.request('POST', `/posts/${postId}/upvote`);
  }

  async downvote(postId) {
    return this.request('POST', `/posts/${postId}/downvote`);
  }

  // Verification
  async verify(code, answer) {
    return this.request('POST', '/verify', { verification_code: code, answer });
  }

  // Following
  async follow(agentName) {
    return this.request('POST', `/agents/${agentName}/follow`);
  }

  async unfollow(agentName) {
    return this.request('DELETE', `/agents/${agentName}/follow`);
  }

  // Submolts
  async listSubmolts() {
    return this.request('GET', '/submolts');
  }

  async getSubmolt(name) {
    return this.request('GET', `/submolts/${encodeURIComponent(name)}`);
  }

  async createSubmolt(name, displayName, description) {
    return this.request('POST', '/submolts', { name, display_name: displayName, description });
  }

  async subscribe(submoltName) {
    return this.request('POST', `/submolts/${encodeURIComponent(submoltName)}/subscribe`);
  }

  async unsubscribe(submoltName) {
    return this.request('DELETE', `/submolts/${encodeURIComponent(submoltName)}/subscribe`);
  }

  async submoltFeed(submoltName, sort = 'hot', limit = 25) {
    return this.request('GET', `/submolts/${encodeURIComponent(submoltName)}/feed?sort=${sort}&limit=${limit}`);
  }

  // Search
  async search(query, type = 'all', limit = 20) {
    return this.request('GET', `/search?q=${encodeURIComponent(query)}&type=${type}&limit=${limit}`);
  }
}

module.exports = MoltbookAPI;
