// Copies the web app and the scraper into the desktop app before running or building.
import { cp, rm } from 'node:fs/promises';
await rm('app', { recursive: true, force: true });
await rm('scraper', { recursive: true, force: true });
await cp('../web', 'app', { recursive: true });
await cp('../scraper', 'scraper', { recursive: true, filter: s => !s.includes('/test') });
console.log('Copied web app and scraper.');
