// Pictures of formulas for the film: HemaTeX's own output, set by Chrome with KaTeX's fonts.
import {createRequire} from "node:module"; import {execFileSync} from "node:child_process"; import fs from "node:fs"; import path from "node:path";
const {chromium}=createRequire(process.env.PWROOT+"/")("playwright"); const out=process.argv[2], docs=process.argv[3], bin=process.argv[4];
const hx=(t)=>execFileSync(bin,["-d","-q"],{input:t}).toString();
const big={ramanujan:"\\frac{1}{\\pi} = \\frac{2\\sqrt{2}}{9801} \\sum_{k=0}^{\\infty} \\frac{(4k)!\\,(1103+26390k)}{(k!)^4\\,396^{4k}}",logo:"\\textrm{Hema\\TeX}",hema:"\\textrm{Hema}",tex:"\\textrm{\\TeX}"};
const wall=JSON.parse(fs.readFileSync(docs+"/formulas.json","utf8")).filter(t=>t.length>18&&t.length<120&&!/array|matrix/.test(t));
const b=await chromium.launch({channel:"chrome"}); const css="file://"+path.resolve(docs,"katex/katex.min.css"); const info={};
const shot=async(name,html,color,size,w)=>{const p=await b.newPage({viewport:{width:w??2400,height:1400},deviceScaleFactor:1});fs.writeFileSync(out+"/_p.html",`<link rel=stylesheet href="${css}"><style>body{margin:0;background:transparent;color:${color}}#x{display:inline-block;padding:24px;font-size:${size}px;white-space:nowrap}.katex-display{margin:0}</style><div id=x>${html}</div>`);await p.goto("file://"+out+"/_p.html");await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);const e=await p.$("#x");const r=await e.boundingBox();await e.screenshot({path:`${out}/${name}.png`,omitBackground:true});info[name]=[Math.round(r.width),Math.round(r.height)];await p.close()};
for(const [n,t] of Object.entries(big)){await shot(n+"_paper",hx(t),"#f5ece2",n==="ramanujan"?96:230);await shot(n+"_blood",hx(t),"#e0182d",n==="ramanujan"?96:230)}
// The wall: rows of real formulas from arXiv, one picture for each row.
let k=0; for(let r=0;r<9;r++){let row="";let w=0;const items=[];for(let i=0;i<7;i++){items.push(hx(wall[(k++*7)%wall.length]).replace("katex-display","kd"))}
 await shot("row"+r,`<div style="display:flex;gap:110px;align-items:center;height:110px">${items.join("")}</div>`,"#f5ece2",44,9000)}
fs.writeFileSync(out+"/info.json",JSON.stringify(info));console.log(info);await b.close();
