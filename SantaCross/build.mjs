// Run with Node.js to produce the self-contained, offline demo.
import { readFileSync, writeFileSync } from 'node:fs';
import '../web/scripts/build-domain.mjs';

const source = new URL('../web/public/', import.meta.url);
const read = name => readFileSync(new URL(name, source));
const text = name => read(name).toString('utf8').replaceAll('\r\n', '\n');
const mime = { webp:'image/webp', svg:'image/svg+xml', woff2:'font/woff2', glb:'model/gltf-binary' };
const licenses = ['nunito','pretendard','great-vibes','gaegu'].map(font=>text('assets/fonts/'+font+'-license.txt'));
const scripts = [];

let html = text('index.html')
  .replace(/ *<link rel="preload".*?>\n/g,'')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>\n'+text(file)+'</style>')
  .replace(/ *<script src="([^"]+)" defer><\/script>\n/g,(_,file)=>{
    scripts.push(text(file));
    return '';
  });
html = html.replace('</head>',()=>'<script type="module">\n'+scripts.join('\n;\n')+'\n</script>\n</head>')
  .replace("import('./snow-scene.js')", () => "import('data:text/javascript;base64,"+read('snow-scene.js').toString('base64')+"')")
  .replace(/assets\/[\w./-]+\.(webp|svg|woff2|glb)/g,(file,ext)=>
    'data:'+mime[ext]+';base64,'+(ext === 'svg' ? Buffer.from(text(file)) : read(file)).toString('base64'))
  .replace('</head>',()=>'<!--\n'+licenses.join('\n').replaceAll('--','—')+'\n-->\n</head>');

writeFileSync(new URL('SantaCross.html',import.meta.url), html);
