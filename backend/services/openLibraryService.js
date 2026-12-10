const env = require('../config/env');
const { ApiError } = require('../utils/http');

const BASE_URL = 'https://openlibrary.org';
const COVER_URL = 'https://covers.openlibrary.org/b/id';
const CACHE_MS = 5 * 60 * 1000;
const FIELDS = 'key,title,author_name,first_publish_year,cover_i,isbn,edition_count,cover_edition_key,subject';

const cache = new Map();

// First match wins, so specific genres come before general "fiction".
const CATEGORY_HINTS = [
  ['Science Fiction', /science fiction/i],
  ['Fantasy', /fantasy/i],
  ['Mystery', /myster|detective/i],
  ['Romance', /romance|love stories/i],
  ['Self-Help', /self-help|self help|self-actualization/i],
  ['Technology', /computer|technology|programming|engineering/i],
  ['Fiction', /\bfiction\b/i],
  ['History', /\bhistory\b/i],
];

async function fetchJson(path, params) {
  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries(params || {})) url.searchParams.set(key, value);

  const cached = cache.get(url.href);
  if (cached && cached.expires > Date.now()) return cached.data;

  // Open Library asks regular users of its API to identify themselves.
  const agent = env.contactEmail ? `CAHIER/1.0 (${env.contactEmail})` : 'CAHIER/1.0';
  let response;
  let data;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': agent, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 404) throw new ApiError(404, 'Open Library has no record for that item.');
    if (response.status === 429) throw new ApiError(503, 'Open Library is busy. Please wait a moment and try again.');
    if (!response.ok) throw new ApiError(502, `Open Library returned an error (${response.status}).`);
    data = await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error('Open Library request failed:', error.message);
    throw new ApiError(502, 'Could not reach Open Library. Check your connection and try again.');
  }

  if (cache.size >= 200) cache.delete(cache.keys().next().value);
  cache.set(url.href, { data, expires: Date.now() + CACHE_MS });
  return data;
}

const coverFor = (id) => (Number.isInteger(id) && id > 0 ? `${COVER_URL}/${id}-M.jpg` : null);
const clip = (value, max) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);
const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []);

function suggestCategory(subjects) {
  const joined = strings(subjects).slice(0, 30).join(' | ');
  return CATEGORY_HINTS.find(([, pattern]) => pattern.test(joined))?.[0] ?? null;
}

/** Turn one search result into the shape the frontend and database expect. */
function normalizeDoc(doc) {
  const id = String(doc?.key ?? '').split('/').pop();
  if (!/^OL\d+[WM]$/.test(id) || !clip(doc.title, 300)) return null;
  const isbns = strings(doc.isbn);
  return {
    open_library_key: id,
    title: clip(doc.title, 300),
    author: clip(strings(doc.author_name).slice(0, 3).join(', '), 300),
    publication_year: Number.isInteger(doc.first_publish_year) ? doc.first_publish_year : null,
    cover_url: coverFor(doc.cover_i),
    isbn: isbns.find((value) => value.length === 13) ?? isbns[0] ?? null,
    edition_count: Number.isInteger(doc.edition_count) ? doc.edition_count : null,
    edition_key: /^OL\d+M$/.test(doc.cover_edition_key) ? doc.cover_edition_key : null,
    suggested_category: suggestCategory(doc.subject),
  };
}

const SORTS = { new: 'new', old: 'old', editions: 'editions', title: 'title' };

async function search({ term, type, sort, page, limit, yearFrom, yearTo, language }) {
  const filters = [];
  if (yearFrom || yearTo) filters.push(`first_publish_year:[${yearFrom || '*'} TO ${yearTo || '*'}]`);
  if (language) filters.push(`language:${language}`);

  const params = { fields: FIELDS, page, limit };
  if (type === 'title' || type === 'author') {
    params[type] = term;
    if (filters.length) params.q = filters.join(' ');
  } else {
    params.q = [term, ...filters].join(' ');
  }
  if (SORTS[sort]) params.sort = SORTS[sort];

  const data = await fetchJson('/search.json', params);
  if (!Array.isArray(data?.docs)) throw new ApiError(502, 'Open Library sent an unexpected response.');
  return { total: Number(data.numFound ?? data.num_found) || 0, books: data.docs.map(normalizeDoc).filter(Boolean) };
}

// Descriptions are sometimes a string and sometimes { type, value }.
const describe = (value) => clip(typeof value === 'string' ? value : value?.value, 5000);

async function getWork(workId) {
  const work = await fetchJson(`/works/${workId}.json`);
  return {
    open_library_key: workId,
    title: clip(work.title, 300),
    description: describe(work.description),
    subjects: strings(work.subjects).slice(0, 12),
    suggested_category: suggestCategory(work.subjects),
    cover_url: coverFor(Array.isArray(work.covers) ? work.covers[0] : null),
  };
}

async function getEdition(editionId) {
  const edition = await fetchJson(`/books/${editionId}.json`);
  const isbn = strings(edition.isbn_13)[0] ?? strings(edition.isbn_10)[0] ?? null;
  return {
    edition_key: editionId,
    publishers: strings(edition.publishers).slice(0, 3),
    publish_date: clip(edition.publish_date, 40),
    pages: Number.isInteger(edition.number_of_pages) ? edition.number_of_pages : null,
    isbn,
  };
}

module.exports = { search, getWork, getEdition, normalizeDoc, suggestCategory };
