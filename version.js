/* Single source of truth for Yojan Studio Videoto versioning.
 * Bump VIDEOTO_VERSION whenever you update sw.js, app.html, or index.html. */
self.VIDEOTO_VERSION = '1.0.3';
self.VIDEOTO_APP_NAME = 'Yojan Studio Videoto';

self.VIDEOTO_CACHE = `videoto-shell-v${self.VIDEOTO_VERSION}`;
self.VIDEOTO_CDN_CACHE = 'videoto-cdn-v1';
self.VIDEOTO_MEDIA_CACHE = 'videoto-media-v1';

self.VIDEOTO_CORE_FILES = [
  './',
  './index.html',
  './app.html',
  './manifest.json'
];

self.VIDEOTO_ASSET_FILES = [
  './mp3.json',
  './cute_font.ttf',
  './192icon.png',
  './512icon.png'
];
