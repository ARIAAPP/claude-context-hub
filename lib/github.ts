const GITHUB_API = "https://api.github.com";

interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  private: boolean;
  updated_at: string;
}

interface GitHubFile {
  name: string;
  path: string;
  type: "file" | "dir";
  size: number;
  sha: string;
  html_url: string;
}

async function githubFetch(endpoint: string, token: string, options?: RequestInit) {
  const response = await fetch(`${GITHUB_API}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`GitHub API error ${response.status}: ${error}`);
  }

  return response.json();
}

export async function listRepos(token: string): Promise<GitHubRepo[]> {
  return githubFetch("/user/repos?sort=updated&per_page=50", token);
}

export async function getRepo(
  token: string,
  owner: string,
  repo: string
): Promise<GitHubRepo> {
  return githubFetch(`/repos/${owner}/${repo}`, token);
}

export async function listFiles(
  token: string,
  owner: string,
  repo: string,
  path: string = ""
): Promise<GitHubFile[]> {
  return githubFetch(`/repos/${owner}/${repo}/contents/${path}`, token);
}

export async function getFileContent(
  token: string,
  owner: string,
  repo: string,
  path: string
): Promise<string> {
  const data = await githubFetch(`/repos/${owner}/${repo}/contents/${path}`, token);
  return Buffer.from(data.content, "base64").toString("utf-8");
}

export async function createOrUpdateFile(
  token: string,
  owner: string,
  repo: string,
  path: string,
  content: string,
  message: string,
  sha?: string
): Promise<unknown> {
  return githubFetch(`/repos/${owner}/${repo}/contents/${path}`, token, {
    method: "PUT",
    body: JSON.stringify({
      message,
      content: Buffer.from(content).toString("base64"),
      sha,
    }),
  });
}

export async function triggerWorkflow(
  token: string,
  owner: string,
  repo: string,
  workflowId: string,
  ref: string = "main"
): Promise<void> {
  await githubFetch(
    `/repos/${owner}/${repo}/actions/workflows/${workflowId}/dispatches`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ ref }),
    }
  );
}

export async function listWorkflows(
  token: string,
  owner: string,
  repo: string
): Promise<{ workflows: { id: number; name: string; state: string }[] }> {
  return githubFetch(`/repos/${owner}/${repo}/actions/workflows`, token);
}

export function getGitHubOAuthUrl(clientId: string, redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "repo workflow",
    state: crypto.randomUUID(),
  });
  return `https://github.com/login/oauth/authorize?${params}`;
}

export async function exchangeCodeForToken(
  code: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
    }),
  });

  const data = await response.json();
  if (data.error) throw new Error(data.error_description || data.error);
  return data.access_token;
}
