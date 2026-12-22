import { chromium } from "playwright-core";
import { readFileSync,writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const browser = await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const errors=[];
try {
 const page=await browser.newPage({viewport:{width:920,height:580}});
 page.on("pageerror",e=>{errors.push(e.message);console.log("ERROR",e.message)});
 page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
 const file=readFileSync("Rush-Legion.html","utf8");
 assert.ok(!file.includes("import packed from"));
 await page.goto(pathToFileURL("Rush-Legion.html").href);
 await page.click("#sound");
 await page.click("#play");
 await page.waitForFunction(()=>document.getElementById("panel").hidden);
 await page.keyboard.press("p");
 await page.waitForFunction(()=>document.getElementById("title").textContent==="PAUSA");
 // Step the same simulation at a fixed 60 Hz, render only the requested frames.
 const source=file.replace("reset();menu();requestAnimationFrame(frame);",`
 reset();menu();
 window.shot=(level,meters)=>{
  if(level!==null){save.stage=level;state='ready';muted=true;start()}
  let steps=0;
  while(distance<meters && state==='run' && steps++<2600){
   goal=distance<7?-2:distance<41?2:distance<54?-2:distance<94?2:distance<118?-2:2;
   update(1/60);
  }
  draw();
  return [stage,distance,gear,allies.length,impacts.length,render.getContext().getError(),state,render.info.render.calls];
 };
 `);
 writeFileSync("frames.html",source);
 await page.goto(pathToFileURL("frames.html").href);
 await page.waitForFunction(()=>typeof window.shot==="function");
 for(const [name,level,m] of [["costa",0,1.8],["combate",null,9.6],["canal",1,34.5],["ponte",2,52.8],["tita",null,156],["chefeAzul",0,156],["chefeRubro",1,156]]){
   const stats=await page.evaluate(([l,m])=>window.shot(l,m),[level,m]);
   console.log("STAGE",name,JSON.stringify(stats));
   assert.equal(stats[5],0);
   assert.ok(stats[1]>=m,name);
   const jpg=await page.screenshot({type:"jpeg",path:name+".jpg",quality:83});
   if(name!=="tita")continue;
   const img=jpg.toString("base64");
   for(let i=0;i<img.length;i+=4096)console.log("VIEW",name,i,img.slice(i,i+4096));
 }
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{window.onresize();window.shot(1,5.4)});
 await page.screenshot({path:"celular.jpg"});
 assert.deepEqual(errors,[]);
} finally {await browser.close()}
