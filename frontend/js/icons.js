const PATHS = {
  home: '<path d="M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  library: '<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 1 16-4 .5z"/>',
  heart:
    '<path d="M12 20S3 14.500 3 8.500A4.500 4.500 0 0 1 12 6a4.500 4.500 0 0 1 9 2.500C21 14.500 12 20 12 20z"/>',
  grid: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  settings:
    '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  logout: '<path d="M10 4H4v16h6M14 8l4 4-4 4M8 12h10"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  flame:
    '<path d="M12 3s6 5 6 11a6 6 0 0 1-12 0c0-3 2-5 2-5s0 3 2 3c3 0-1-4 2-9z"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  book: '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>',
  // Categories
  Fiction:
    '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>',
  Fantasy:
    '<path d="m4 20 11-11M14 4v4M12 6h4M19 10v4M17 12h4M6 5v3M4.500 6.500h3"/>',
  "Science Fiction":
    '<path d="M12 3c4 3 5 8 3 13H9C7 11 8 6 12 3zM9 13l-4 4v3l4-2M15 13l4 4v3l-4-2M11 19v2M13 19v2"/><circle cx="12" cy="9" r="1.500"/>',
  Mystery:
    '<circle cx="10" cy="10" r="7"/><path d="m21 21-6-6M8 8a2 2 0 1 1 3 2l-1 1M10 13.500v.100"/>',
  Romance:
    '<path d="M12 20S3 14.500 3 8.500A4.500 4.500 0 0 1 12 6a4.500 4.500 0 0 1 9 2.500C21 14.500 12 20 12 20z"/>',
  History:
    '<path d="M3 9 12 3l9 6zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18M4 18h16"/>',
  "Self-Help":
    '<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-4 3-6 7-6 0 4-3 6-7 6z"/>',
  Technology:
    '<path d="M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
};

export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] || PATHS.book}</svg>`;
