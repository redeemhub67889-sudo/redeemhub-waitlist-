import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const indexPath = path.join(distDir, 'index.html');

if (fs.existsSync(indexPath)) {
  const indexContent = fs.readFileSync(indexPath, 'utf-8');
  const pages = ['vip', 'admin', 'privacy', 'terms'];

  for (const page of pages) {
    const pageDir = path.join(distDir, page);
    fs.mkdirSync(pageDir, { recursive: true });
    fs.writeFileSync(path.join(pageDir, 'index.html'), indexContent, 'utf-8');
  }
  console.log('Successfully generated static HTML pages for:', pages.join(', '));
} else {
  console.error('dist/index.html not found!');
}
