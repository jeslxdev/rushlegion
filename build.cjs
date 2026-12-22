const fs = require('node:fs');
const icon = fs.readFileSync('feilen.svg').toString('base64');
const page = fs.readFileSync('index.html', 'utf8');
fs.writeFileSync('Rush-Legion.html', page.replace('./feilen.svg', 'data:image/svg+xml;base64,' + icon));
