// Render TeX on the runner. No equation images or fonts are fetched remotely.
// Install once with: npm install --no-save --ignore-scripts mathjax-full@3.2.2
const fs = require('node:fs');
const {mathjax} = require('mathjax-full/js/mathjax.js');
const {TeX} = require('mathjax-full/js/input/tex.js');
const {SVG} = require('mathjax-full/js/output/svg.js');
const {liteAdaptor} = require('mathjax-full/js/adaptors/liteAdaptor.js');
const {RegisterHTMLHandler} = require('mathjax-full/js/handlers/html.js');
const {AllPackages} = require('mathjax-full/js/input/tex/AllPackages.js');

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const tex = new TeX({
  packages: AllPackages.filter(name => !['autoload', 'require', 'noundefined', 'noerrors'].includes(name)),
  formatError: (_jax, error) => { throw error; },
});
const document = mathjax.document('', {InputJax: tex, OutputJax: new SVG({fontCache: 'none'})});

try {
  const formulas = JSON.parse(fs.readFileSync(0, 'utf8'));
  const results = formulas.map(([source, display]) => {
    tex.reset();
    const container = document.convert(source, {display, em: 16, ex: 8, containerWidth: 640});
    const svg = adaptor.firstChild(container);
    const box = String(adaptor.getAttribute(svg, 'viewBox')).trim().split(/\s+/).map(Number);
    if (box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) {
      throw new Error('Formula has no usable SVG dimensions: ' + source.slice(0, 100));
    }
    // MathJax viewBox uses 1000 units per em. Give the SVG an explicit
    // intrinsic aspect ratio, then size its containing image relative to text.
    adaptor.setAttribute(svg, 'width', String(box[2] / 1000 * 16));
    adaptor.setAttribute(svg, 'height', String(box[3] / 1000 * 16));
    adaptor.setAttribute(svg, 'color', '#1a1a1a');
    return {svg: adaptor.outerHTML(svg), width_em: box[2] / 1000,
            depth_em: Math.max(0, (box[1] + box[3]) / 1000)};
  });
  process.stdout.write(JSON.stringify(results));
} catch (error) {
  process.stderr.write('Local formula rendering failed: ' + error.message + '\n');
  process.exitCode = 1;
}
