// Copies src/ to public/ and adds the link-preview tags X reads, using your real address.
const fs = require('fs');
const site = 'https://' + (process.env.SITE_DOMAIN || process.env.VERCEL_PROJECT_PRODUCTION_URL || 'localhost:3000');
const words = 'Write a wish, light a lantern, and watch it join everyone else’s in the Christmas sky.';
const tags = `<meta name="description" content="${words}">
<meta property="og:title" content="Light a Wish">
<meta property="og:description" content="${words}">
<meta property="og:url" content="${site}/">
<meta property="og:image" content="${site}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${site}/og.png">`;
fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/index.html', fs.readFileSync('src/index.html', 'utf8').replace('<!--SHARE-->', () => tags));
fs.copyFileSync('src/og.png', 'public/og.png');
console.log('Built for ' + site);
