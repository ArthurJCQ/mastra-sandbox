import { GitHubBlogClient } from './github/github-blog-client';

export const githubClient = new GitHubBlogClient(process.env.GITHUB_TOKEN);
