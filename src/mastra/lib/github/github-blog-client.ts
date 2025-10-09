import matter from 'gray-matter';
import { Octokit } from 'octokit';

import { CONTENT_LANGUAGES, CONTENT_TYPES } from './constants';
import {
  BlogContentMeta,
  BlogContentMetaExtended,
  BlogFrontMatter,
  blogFrontMatterSchema,
  ContentLanguage,
  ContentType,
} from './schemas';
import { buildQualifierPath, getMetaDataByFileOrDirectoryPath, isNotFoundError } from './utils';

type ListContentsBaseOptions = {
  language?: ContentLanguage;
  contentType?: ContentType;
  limit?: number;
};
type ListContentsWithContentOptions = ListContentsBaseOptions & { withContent: true };
type ListContentsWithoutContentOptions = ListContentsBaseOptions & { withContent?: false | undefined };
type BlogContentWithBody = { metaData: BlogContentMetaExtended; content: string };

export class GitHubBlogClient {
  private octokit: Octokit;
  private owner = 'eleven-labs';
  private repo = 'blog.eleven-labs.com';
  private branchHeadSha: string | undefined;
  private readonly rawContentCache: Map<
    string,
    {
      etag?: string;
      lastModified?: string;
      value: { frontMatter: BlogFrontMatter; content: string };
    }
  > = new Map();

  constructor(token?: string) {
    this.octokit = new Octokit({ auth: token });
  }

  private async getBranchHeadSha(branch: string = 'master'): Promise<string> {
    if (!this.branchHeadSha) {
      const { data } = await this.octokit.rest.repos.getBranch({ owner: this.owner, repo: this.repo, branch });
      this.branchHeadSha = data.commit.sha;
    }

    return this.branchHeadSha;
  }

  /**
   * Retrieves a markdown content file from GitHub using the raw endpoint (pinned to a ref or commit SHA),
   * then extracts and validates its frontmatter metadata.
   *
   * Characteristics:
   *  - Uses raw.githubusercontent.com (no REST Contents API quota).
   *  - Sends conditional headers (ETag + If-Modified-Since) to leverage 304 responses and CDN.
   *  - Caches decoded + parsed content in memory keyed by the raw URL.
   *
   * @param path - Repository-relative path to the markdown file (e.g. `_articles/fr/2024-05-12-my-post.md`).
   * @param options - Optional behavior flags.
   * @param options.bypassCache - If true, ignores local cache validators and forces revalidation. Default: false.
   *
   * @returns `{ metaData, content }`
   *
   * @throws {Error} If the fetch fails (non-2xx) or the frontmatter fails validation.
   */
  private async getContentFileWithMetaData(
    path: string,
    options?: { bypassCache?: boolean }
  ): Promise<{ frontMatter: BlogFrontMatter; content: string }> {
    try {
      const branchHeadSha = await this.getBranchHeadSha();
      const rawUrl = `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${branchHeadSha}/${path}`;

      const cached = options?.bypassCache ? undefined : this.rawContentCache.get(rawUrl);
      const headers: Record<string, string> = {};
      if (cached?.etag) headers['If-None-Match'] = cached.etag;
      if (cached?.lastModified) headers['If-Modified-Since'] = cached.lastModified;

      const response = await fetch(rawUrl, { headers });

      if (response.status === 304 && cached) {
        return cached.value;
      }

      if (!response.ok) {
        throw new Error(`Raw fetch failed with status ${response.status} for "${rawUrl}".`);
      }

      const markdown = await response.text();

      const { data, content } = matter(markdown);

      const frontMatter = blogFrontMatterSchema.parse(data);

      const etag = response.headers.get('etag') ?? undefined;
      const lastModified = response.headers.get('last-modified') ?? undefined;

      const value = { frontMatter, content };
      this.rawContentCache.set(rawUrl, { etag, lastModified, value });

      return value;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Unexpected error while retrieving content at path "${path}": ${errorMessage}`);
    }
  }

  /**
   * Retrieves the list of articles from the repository.
   *
   * By default, this method scans the `_articles/{lang}` directories for all supported languages
   * and extracts metadata for each article file. You can optionally restrict the search to a specific
   * language (`"fr"` or `"en"`).
   *
   * @param language - Optional language filter ("fr" or "en"). If not provided, articles from all languages are returned.
   * @returns A promise that resolves to an array of `BlogContentMeta` representing the matching articles.
   *
   * @throws {Error} If listing files or parsing metadata fails for any language.
   */
  private async listArticles(language?: ContentLanguage): Promise<BlogContentMeta[]> {
    const languages = language ? [language] : Object.values(CONTENT_LANGUAGES);

    const articlesByLanguage = await Promise.all(
      languages.map(async (lang) => {
        const files = await this.listFilesOrDirectories(`_articles/${lang}`, 'file');
        return files.map((file) => getMetaDataByFileOrDirectoryPath(file.path));
      })
    );

    return articlesByLanguage.flat();
  }

  /**
   * Lists files or directories at a given repository path.
   *
   * - For `type: "file"`:
   *   - Throws if the GitHub API does not return an array.
   *   - Throws if no files are found at the path.
   *   - Throws if the path does not exist.
   *
   * - For `type: "dir"`:
   *   - Returns an empty array if the path does not exist (e.g., language folder missing) or no directories are found.
   *   - Throws only on unexpected non-404 errors or if the API shape is invalid (non-array).
   *
   * @param path - The repository path to inspect.
   * @param type - Whether to list `"file"` or `"dir"`. Defaults to `"file"`.
   * @returns A promise resolving to an array of `{ name, path }`. May be empty for `type: "dir"`.
   *
   * @throws {Error} For `type: "file"`, when no files are found or the path is invalid.
   * @throws {Error} For both types, when the API response is invalid or on unexpected errors.
   */
  private async listFilesOrDirectories(
    path: string,
    type: 'file' | 'dir' = 'file'
  ): Promise<{ name: string; path: string }[]> {
    try {
      const { data } = await this.octokit.rest.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path,
      });

      if (!Array.isArray(data)) {
        throw new Error(`Expected an array of items at path "${path}", but received a non-array response.`);
      }

      const filteredItems = data
        .filter((item) => item.type === type)
        .map((file) => ({ name: file.name, path: file.path }));

      if (filteredItems.length === 0) {
        throw new Error(`No ${type === 'file' ? 'files' : 'directories'} found at path "${path}".`);
      }

      return filteredItems;
    } catch (error: unknown) {
      if (isNotFoundError(error) && type === 'dir') {
        if (type === 'dir') {
          return [];
        }
        throw new Error(`Path not found in repository: "${path}".`);
      }
      throw new Error(
        `Unexpected error while retrieving content at path "${path}": ${(error as Error).message ?? 'Unknown error'}`
      );
    }
  }

  /**
   * Retrieves the list of tutorials from the repository.
   *
   * By default, this method scans the `_tutorials/{lang}` directories for all supported languages
   * and extracts metadata for each tutorial directory. You can optionally restrict the search
   * to a specific language (`"fr"` or `"en"`).
   *
   * @param language - Optional language filter ("fr" or "en").
   * @returns A promise that resolves to an array of `BlogContentMeta` representing the matching tutorials.
   *
   * @throws {Error} If listing directories or parsing metadata fails for any language.
   */
  private async listTutorials(language?: ContentLanguage): Promise<BlogContentMeta[]> {
    const languages = language ? [language] : Object.values(CONTENT_LANGUAGES);

    const tutorialsByLanguage = await Promise.all(
      languages.map(async (lang) => {
        const directories = await this.listFilesOrDirectories(`_tutorials/${lang}`, 'dir');
        return directories.map((dir) => getMetaDataByFileOrDirectoryPath(dir.path));
      })
    );

    return tutorialsByLanguage.flat();
  }

  /**
   * Lists blog contents (articles and tutorials) with optional filters.
   *
   * The method supports two modes depending on the `withContent` flag:
   *
   * - **Default (withContent = false)**:
   *   Returns an array of metadata objects (`BlogContentMeta[]`), sorted by date
   *   from newest to oldest.
   *
   * - **With content (withContent = true)**:
   *   Returns an array of enriched objects containing both metadata and the
   *   associated markdown content (`BlogContentWithBody[]`).
   *
   * @param options - Optional filtering and output options:
   *  - `language`: Filter contents by language (e.g. `"fr"` | `"en"`).
   *  - `contentType`: Restrict contents to a specific type (`"article"` | `"tutorial"`).
   *  - `withContent`: If `true`, also fetches the markdown body for each entry.
   *
   * @returns
   * - `BlogContentMeta[]` if `withContent` is not set or `false`.
   * - `BlogContentWithBody[]` if `withContent` is `true`.
   *
   * @throws {Error} If fetching or parsing metadata or content fails.
   */
  public async listContents(options: ListContentsWithContentOptions): Promise<BlogContentWithBody[]>;
  public async listContents(options?: ListContentsWithoutContentOptions): Promise<BlogContentMeta[]>;
  public async listContents(
    options?: ListContentsBaseOptions & { withContent?: boolean }
  ): Promise<BlogContentMeta[] | BlogContentWithBody[]> {
    const needArticles = !options?.contentType || options.contentType === 'article';
    const needTutorials = !options?.contentType || options.contentType === 'tutorial';

    const [articles, tutorials] = await Promise.all([
      needArticles ? this.listArticles(options?.language) : Promise.resolve([] as BlogContentMeta[]),
      needTutorials ? this.listTutorials(options?.language) : Promise.resolve([] as BlogContentMeta[]),
    ]);

    let all = [...articles, ...tutorials];

    all = all
      .slice(0, options?.limit ?? all.length)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (!options?.withContent) {
      return all;
    }

    return Promise.all(
      all.map(async (metaData) => {
        const fileWithContent = await this.getContentWithMetaData(metaData.path);
        return {
          metaData: fileWithContent.metaData,
          content: fileWithContent?.content ?? '',
        };
      })
    );
  }

  /**
   * Searches for markdown content using GitHub code search with filters.
   * Returns normalized search results with unified meta inferred from the path.
   * @param query a free search query (keywords)
   * @param options Search filter options
   * @param options.language - Optional language filter ("fr" or "en").
   * @param options.contentType type filter ("article" or "tutorial")
   */
  async searchContents(
    query: string,
    { language, contentType }: { language?: ContentLanguage; contentType?: ContentType } = {}
  ): Promise<BlogContentMeta[]> {
    const qualifiers = [
      `repo:${this.owner}/${this.repo}`,
      'extension:md',
      !contentType || contentType === CONTENT_TYPES.ARTICLE
        ? buildQualifierPath({
            directory: 'articles',
            language,
          })
        : '',
      !contentType || contentType === CONTENT_TYPES.TUTORIAL
        ? buildQualifierPath({
            directory: 'tutorials',
            language,
          })
        : '',
    ].filter(Boolean);

    const q = `${query} ${qualifiers.join(' ')}`.trim();
    const octokitResponse = await this.octokit.rest.search.code({ q });

    const searchResult = new Map<string, BlogContentMeta>();

    for (const item of octokitResponse.data.items) {
      const metaData = getMetaDataByFileOrDirectoryPath(item.path);
      if (!metaData) continue;
      const key = `${String(metaData.contentType).toLowerCase()}${String(metaData.slug).toLowerCase()}`;
      if (!searchResult.has(key)) {
        searchResult.set(key, {
          contentType: metaData.contentType,
          lang: metaData.lang,
          path: metaData.path,
          date: metaData.date,
          slug: metaData.slug,
          url: metaData.url,
        });
      }
    }

    return Array.from(searchResult.values());
  }

  /**
   * Retrieves the unified markdown content.
   * - Article: returns the content of the .md file
   * - Tutorial: concatenates index.md with all the steps/*.md (sorted by step order in metadata)
   *
   * Throws explicit errors instead of returning null.
   */
  async getContentWithMetaData(path: string): Promise<{ metaData: BlogContentMetaExtended; content: string }> {
    const metaData = getMetaDataByFileOrDirectoryPath(path);
    if (!metaData) {
      throw new Error(`No metadata found for path: ${path}`);
    }

    if (metaData.contentType === CONTENT_TYPES.ARTICLE) {
      const article = await this.getContentFileWithMetaData(path);
      if (!article) {
        throw new Error(`Article not found at path: ${path}`);
      }
      return {
        metaData: {
          ...metaData,
          ...article.frontMatter,
        },
        content: article.content,
      };
    }

    const tutorialIndexWithMetaData = await this.getContentFileWithMetaData(`${path}index.md`);
    if (!tutorialIndexWithMetaData) {
      throw new Error(`Tutorial index.md not found at path: ${path}`);
    }

    const stepIdentifiers = tutorialIndexWithMetaData.frontMatter.steps;
    if (!stepIdentifiers || stepIdentifiers.length === 0) {
      throw new Error(`No steps defined in metadata for tutorial at path: ${path}`);
    }

    const stepFilesWithMetaData = await Promise.all(
      stepIdentifiers.map((stepIdentifier: string) =>
        this.getContentFileWithMetaData(`${path}steps/${stepIdentifier}.md`)
      )
    );

    stepFilesWithMetaData.forEach((fileWithMetaData, index) => {
      if (!fileWithMetaData) {
        throw new Error(`Step file not found: ${path}steps/${stepIdentifiers[index]}.md`);
      }
    });

    const sections: string[] = [
      tutorialIndexWithMetaData.content ?? '',
      ...stepFilesWithMetaData.map((fileWithMetaData) => fileWithMetaData.content ?? ''),
    ].filter((section) => section.trim().length > 0);

    if (sections.length === 0) {
      throw new Error(`No valid content found for tutorial at path: ${path}`);
    }

    const unifiedContent = sections.join('\n\n---\n\n');

    return {
      metaData: {
        ...metaData,
        ...tutorialIndexWithMetaData.frontMatter,
      },
      content: unifiedContent,
    };
  }
}
