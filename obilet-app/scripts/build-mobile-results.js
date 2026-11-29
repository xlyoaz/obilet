const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'public', 'mirror');

// Pull the sprite, header and card markup straight out of the captured real
// mobile results page so the clone matches obilet byte-for-byte.
const real = fs.readFileSync('/tmp/seferler.html', 'utf8');
const sprite = (() => {
  const i = real.indexOf('<svg id="symbols"');
  const j = real.indexOf('</svg>', i);
  return real.slice(i, j + 6);
})();

// --- header -------------------------------------------------------------
const header = (() => {
  const i = real.indexOf('<header id="header">');
  const j = real.indexOf('</header>', i);
  return real
    .slice(i, j + 9)
    .replace('href="/"', 'href="/"')
    .replace('data-toggle="action"', 'data-toggle="filter"');
})();

// --- card templates -----------------------------------------------------
function template(id) {
  const marker = `<script id="${id}" type="text/template">`;
  const i = real.indexOf(marker);
  const j = real.indexOf('</script>', i);
  return real.slice(i, j + 9);
}

const journeyTpl = template('journey-template');
const foreignTpl = template('journey-foreign-template');

// The templates use obilet's doT syntax; the client renders them.
const shell = fs.readFileSync(path.join(__dirname, 'mobile-results.shell.html'), 'utf8');

const out = shell
  .replace('<!--SPRITE-->', sprite)
  .replace('<!--HEADER-->', header)
  .replace('<!--JOURNEY-TEMPLATE-->', journeyTpl)
  .replace('<!--JOURNEY-FOREIGN-TEMPLATE-->', foreignTpl);

fs.writeFileSync(path.join(ROOT, 'seferler.html'), out);
console.log('wrote seferler.html', out.length);
