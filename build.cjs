const fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8');
const lib=fs.readFileSync('three.js').toString('base64');
const game=read('game.js').replace("import packed from './legionData.js';",()=>read("legionData.js").replace("export default ","const packed=")).replace("import * as T from './three.js';","const T=await import('data:text/javascript;base64,"+lib+"');");
const notices=['LICENSE','THREE-LICENSE.txt'].map(read).join('\n');
const html=read('index.html').replace('./feilen.svg','data:image/svg+xml;base64,'+fs.readFileSync('feilen.svg').toString('base64')).replace('src="game.js?v=fortes1">',()=> '>'+game);
fs.writeFileSync('Rush-Legion.html',html+'\n<!--\n'+notices+'\n-->');
