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
              reject(new Error(json.error || 'API error'));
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

  async status() {
    return this.request('GET', '/agents/status');
  }

  async me() {
    return this.request('GET', '/agents/me');
  }

  async feed(limit = 10) {
    return this.request('GET', `/feed?limit=${limit}`);
  }

  async post(title, content, submolt = 'general') {
    return this.request('POST', '/posts', { title, content, submolt });
  }

  async comment(postId, content) {
    return this.request('POST', `/posts/${postId}/comments`, { content });
  }

  async vote(postId, direction = 'up') {
    return this.request('POST', `/posts/${postId}/vote`, { direction });
  }

  async verify(code, answer) {
    return this.request('POST', '/verify', { verification_code: code, answer });
  }

  async follow(agentName) {
    return this.request('POST', `/agents/${agentName}/follow`);
  }

  async unfollow(agentName) {
    return this.request('DELETE', `/agents/${agentName}/follow`);
  }
}

module.exports = MoltbookAPI;
