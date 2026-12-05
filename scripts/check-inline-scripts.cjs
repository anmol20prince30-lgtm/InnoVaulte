'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.resolve(__dirname,'..'), html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const re=/<script\\b([^>]*)>([\\s\\S]*?)<\\/script\\s*>/gi; let count=0;
function check(src,name){if(!src.trim())return;count++;try{new vm.Script(src,{filename:name});}catch(e){console.error(name+': '+e.message);process.exitCode=1;}}
let m;while((m=re.exec(html))!==null){if(!/\\bsrc\\s*=/i.test(m[1]||''))check(m[2],'index.html:inline');}
const dir=path.join(root,'assets/js');
if(!fs.existsSync(dir)){console.error('Missing assets/js');process.exitCode=1;}else for(const n of fs.readdirSync(dir).filter(x=>x.endsWith('.js')).sort())check(fs.readFileSync(path.join(dir,n),'utf8'),'assets/js/'+n);
if(!count){console.error('No JavaScript found');process.exitCode=1;}else if(!process.exitCode)console.log('Syntax validation passed for '+count+' JavaScript files/blocks.');
