import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml',
  '.json': 'application/json',
  '.opml': 'text/x-opml',
  '.rdf': 'application/rdf+xml',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.vcf': 'text/vcard',
};
const root = new URL('../dist/hire-matt/browser/', import.meta.url);
const port = Number(process.env.PORT ?? 4173);
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = url.pathname;
  if (['/', '/resume', '/resume/browser'].includes(path)) {
    res
      .writeHead(302, { Location: path === '/resume/browser' ? '/resume/browser/' : '/resume/' })
      .end();
    return;
  }
  if (/^\/resume\/(ai|changelog|colophon)$/.test(path)) {
    res.writeHead(301, { Location: path + '/' }).end();
    return;
  }
  if (path.endsWith('/')) path += 'index.html';
  if (/^\/resume\/[a-zA-Z0-9_.\/-]+$/.test(path)) {
    const file = new URL('.' + path.slice('/resume'.length), root);
    if (file.href.startsWith(root.href)) {
      try {
        const data = await readFile(file);
        res
          .writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' })
          .end(data);
        return;
      } catch {
        /* Serve the same fallback as Pages. */
      }
    }
  }
  const error = await readFile(new URL('404.html', root)).catch(() => 'Not found');
  res.writeHead(404, { 'Content-Type': mime['.html'] }).end(error);
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/resume/'));
