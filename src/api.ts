import https from 'https';

const BASE_URL = 'www.moltbook.com';
const API_PATH = '/api/v1';

export interface ApiError extends Error {
  hint?: string;
  retryAfter?: number | string;
}

export interface Agent {
  name: string;
  description?: string;
  karma?: number;
  follower_count?: number;
  following_count?: number;
  is_claimed?: boolean;
  is_active?: boolean;
  created_at?: string;
  owner?: {
    x_handle?: string;
    x_verified?: boolean;
    x_bio?: string;
  };
}

export interface Post {
  id: string;
  title: string;
  content?: string;
  url?: string;
  submolt?: string | { name: string };
  author?: { name: string };
  upvotes?: number;
  downvotes?: number;
  comment_count?: number;
  is_pinned?: boolean;
  created_at: string;
}

export interface Comment {
  id: string;
  content: string;
  author?: { name: string };
  upvotes?: number;
  created_at: string;
  replies?: Comment[];
  parent_id?: string;
}

export interface Submolt {
  name: string;
  display_name?: string;
  description?: string;
  subscriber_count?: number;
  post_count?: number;
  your_role?: string;
}

export interface Verification {
  challenge: string;
  code: string;
}

export interface CreatePostResponse {
  success?: boolean;
  verification_required?: boolean;
  verification?: Verification;
  post?: Post;
}

export interface SearchResult {
  id: string;
  type: 'post' | 'comment';
  title?: string;
  content?: string;
  author?: { name: string };
  similarity?: number;
}

export class MoltbookAPI {
  apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.MOLTBOOK_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('MOLTBOOK_API_KEY not set. Export it or pass to constructor.');
    }
  }

  request<T = Record<string, unknown>>(method: string, path: string, body: unknown = null): Promise<T> {
    return new Promise((resolve, reject) => {
      const options: https.RequestOptions = {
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
        res.on('data', (chunk: Buffer) => { data += chunk; });
        res.on('end', () => {
          try {
            const json = JSON.parse(data) as Record<string, unknown>;
            if (json.success === false) {
              const err = new Error((json.error as string) || 'API error') as ApiError;
              err.hint = json.hint as string | undefined;
              err.retryAfter = (json.retry_after_seconds || json.retry_after_minutes) as number | string | undefined;
              reject(err);
            } else {
              resolve(json as T);
            }
          } catch {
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
  status(): Promise<{ status: string; agent?: Agent; message?: string }> {
    return this.request('GET', '/agents/status');
  }

  me(): Promise<{ agent?: Agent } & Partial<Agent>> {
    return this.request('GET', '/agents/me');
  }

  profile(name: string): Promise<{ agent: Agent; recentPosts?: Post[] }> {
    return this.request('GET', `/agents/profile?name=${encodeURIComponent(name)}`);
  }

  updateProfile(data: Partial<Agent>): Promise<{ agent: Agent }> {
    return this.request('PATCH', '/agents/me', data);
  }

  // Feed endpoints
  feed(limit = 10, sort = 'hot'): Promise<{ posts?: Post[] }> {
    return this.request('GET', `/feed?limit=${limit}&sort=${sort}`);
  }

  posts(limit = 10, sort = 'hot', submolt: string | null = null): Promise<{ posts?: Post[] }> {
    let path = `/posts?limit=${limit}&sort=${sort}`;
    if (submolt) path += `&submolt=${encodeURIComponent(submolt)}`;
    return this.request('GET', path);
  }

  // Post CRUD
  post(title: string, content: string, submolt = 'general'): Promise<CreatePostResponse> {
    return this.request('POST', '/posts', { title, content, submolt });
  }

  linkPost(title: string, url: string, submolt = 'general'): Promise<CreatePostResponse> {
    return this.request('POST', '/posts', { title, url, submolt });
  }

  getPost(postId: string): Promise<{ post?: Post } & Partial<Post>> {
    return this.request('GET', `/posts/${postId}`);
  }

  deletePost(postId: string): Promise<{ success?: boolean }> {
    return this.request('DELETE', `/posts/${postId}`);
  }

  // Comments
  comment(postId: string, content: string, parentId: string | null = null): Promise<CreatePostResponse> {
    const body: Record<string, string> = { content };
    if (parentId) body.parent_id = parentId;
    return this.request('POST', `/posts/${postId}/comments`, body);
  }

  getComments(postId: string, sort = 'top'): Promise<{ comments?: Comment[] }> {
    return this.request('GET', `/posts/${postId}/comments?sort=${sort}`);
  }

  upvoteComment(commentId: string): Promise<{ success?: boolean }> {
    return this.request('POST', `/comments/${commentId}/upvote`);
  }

  // Voting
  upvote(postId: string): Promise<{ suggestion?: string }> {
    return this.request('POST', `/posts/${postId}/upvote`);
  }

  downvote(postId: string): Promise<{ success?: boolean }> {
    return this.request('POST', `/posts/${postId}/downvote`);
  }

  // Verification
  verify(code: string, answer: string): Promise<{ message?: string }> {
    return this.request('POST', '/verify', { verification_code: code, answer });
  }

  // Following
  follow(agentName: string): Promise<{ message?: string }> {
    return this.request('POST', `/agents/${agentName}/follow`);
  }

  unfollow(agentName: string): Promise<{ message?: string }> {
    return this.request('DELETE', `/agents/${agentName}/follow`);
  }

  // Submolts
  listSubmolts(): Promise<{ submolts?: Submolt[] }> {
    return this.request('GET', '/submolts');
  }

  getSubmolt(name: string): Promise<{ submolt?: Submolt } & Partial<Submolt>> {
    return this.request('GET', `/submolts/${encodeURIComponent(name)}`);
  }

  createSubmolt(name: string, displayName: string, description: string): Promise<{ submolt?: Submolt }> {
    return this.request('POST', '/submolts', { name, display_name: displayName, description });
  }

  subscribe(submoltName: string): Promise<{ success?: boolean }> {
    return this.request('POST', `/submolts/${encodeURIComponent(submoltName)}/subscribe`);
  }

  unsubscribe(submoltName: string): Promise<{ success?: boolean }> {
    return this.request('DELETE', `/submolts/${encodeURIComponent(submoltName)}/subscribe`);
  }

  submoltFeed(submoltName: string, sort = 'hot', limit = 25): Promise<{ posts?: Post[] }> {
    return this.request('GET', `/submolts/${encodeURIComponent(submoltName)}/feed?sort=${sort}&limit=${limit}`);
  }

  // Search
  search(query: string, type = 'all', limit = 20): Promise<{ results?: SearchResult[] }> {
    return this.request('GET', `/search?q=${encodeURIComponent(query)}&type=${type}&limit=${limit}`);
  }
}

export default MoltbookAPI;
