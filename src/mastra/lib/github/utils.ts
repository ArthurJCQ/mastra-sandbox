import type { RequestError } from '@octokit/types';

import { kebabCase } from 'scule';

import type { BlogContentMeta, ContentLanguage } from './schemas';

import { CONTENT_TYPES } from './constants';
import { blogContentMetaSchema } from './schemas';

/**
 * Decodes a base64 string to utf-8
 * @param b64 - The base64 string to decode
 * @returns The decoded string
 */
export function decodeBase64ToUtf8(b64: string): string {
  return Buffer.from(b64, 'base64').toString('utf-8');
}

/**
 * Parses a repository-relative content path (article or tutorial), after normalizing it,
 * and returns validated metadata.
 *
 * Input normalization:
 *  - Removes a trailing ".md" if present.
 *  - Removes any trailing slashes.
 *
 * Accepted shapes after normalization (no ".md", no trailing slash):
 *  - _articles/{fr|en}/YYYY-M-D-{slug}
 *  - _tutorials/{fr|en}/YYYY-M-D-{slug}
 *  - _tutorials/{fr|en}/YYYY-M-D-{slug}/steps/{stepSlug}
 *
 * Behavior:
 *  - Articles are identified by the "_articles" segment.
 *  - Tutorials are identified by "_tutorials"; presence of "steps/{stepSlug}" indicates a tutorial step.
 *  - Slugs may contain dots.
 *
 * Returned metadata:
 *  - `path` is canonicalized:
 *      - article  -> ends with ".md"
 *      - tutorial -> ends with "/"
 *
 * @param path - Repository-relative path (may end with ".md" and/or a trailing slash).
 * @returns A validated `BlogContentMeta`.
 * @throws {Error} If the path does not match the expected format.
 */
export function getMetaDataByFileOrDirectoryPath(path: string): BlogContentMeta {
  const normalized = (path.endsWith('.md') ? path.slice(0, -3) : path).replace(/\/+$/, '');

  const regex =
    /^_(?<kind>articles|tutorials)\/(?<language>fr|en)\/(?<date>\d{4}-\d{1,2}-\d{1,2})-(?<slug>[^/]+)(?:\/steps\/(?<stepSlug>[^/]+))?$/;

  const match = normalized.match(regex);
  if (!match || !match.groups) {
    throw new Error(`Invalid path format: "${path}". Expected article or tutorial path format.`);
  }

  const { kind, language, date, slug, stepSlug } = match.groups as {
    kind: 'articles' | 'tutorials';
    language: ContentLanguage;
    date: string;
    slug: string;
    stepSlug?: string;
  };

  const contentType = kind === 'tutorials' ? CONTENT_TYPES.TUTORIAL : CONTENT_TYPES.ARTICLE;

  const baseRepositoryPath = `_${kind}/${language}/${date}-${slug}`;
  const canonicalPath = contentType === CONTENT_TYPES.ARTICLE ? `${baseRepositoryPath}.md` : `${baseRepositoryPath}/`;

  const baseUrl = `https://blog.eleven-labs.com/${language}/${kebabCase(slug)}/`;

  const metaData = {
    contentType,
    lang: language,
    path: canonicalPath,
    date,
    slug: kebabCase(slug),
    url: baseUrl,
    step: stepSlug ? { slug: kebabCase(stepSlug), url: `${baseUrl}${kebabCase(stepSlug)}` } : undefined,
  };

  return blogContentMetaSchema.parse(metaData);
}

/**
 * Builds a search qualifier path for repository content.
 *
 * This helper is typically used when querying files or directories in the repository.
 * It generates a path qualifier in the form:
 *
 *   `path:_{directory}/{language}`
 *
 * Examples:
 * - `buildQualifierPath({ directory: "articles", language: "fr" })`
 *   => `"path:_articles/fr"`
 * - `buildQualifierPath({ directory: "tutorials" })`
 *   => `"path:_tutorials"`
 *
 * @param params - An object containing:
 *  - `directory`: The base directory name (e.g., `"articles"`, `"tutorials"`).
 *  - `language`: Optional language code (`"fr"` or `"en"`) to append.
 *
 * @returns The constructed qualifier string (e.g., `"path:_articles/fr"`).
 */
export function buildQualifierPath({ directory, language }: { directory: string; language?: ContentLanguage }): string {
  return `path:_${directory}${language ? `/${language}` : ''}`;
}

/**
 * Type guard utility to check if an error corresponds to a "Not Found" (404) error
 * returned by the GitHub API (via Octokit).
 *
 * This is useful when distinguishing between missing resources (404)
 * and other types of errors (authentication, network, 500, etc.).
 *
 * @param error - The error object to check.
 *
 * @returns `true` if the error is an object with a `status` property equal to 404, otherwise `false`.
 */
export function isNotFoundError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && (error as RequestError).status === 404;
}
