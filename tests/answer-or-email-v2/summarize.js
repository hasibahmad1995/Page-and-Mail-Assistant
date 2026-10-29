const fs=require("fs");const f=process.argv[2];
const rows=fs.readFileSync(f,"utf8").split("\n").filter(Boolean).map(JSON.parse);
const g={};let ok=0,n=0,ms=0,routes={},errs=0;
for(const r of rows){ if(r.expect==="x")continue; g[r.group]=g[r.group]||[0,0]; g[r.group][1]++; n++; if(r.ok){g[r.group][0]++;ok++;} if(r.error)errs++; ms+=r.ms||0;
 const k=(r.route||"-")+">"+(r.where||r.error); routes[k]=(routes[k]||0)+1;}
console.log(f, ok+"/"+n, Math.round(100*ok/n)+"%", "avg", Math.round(ms/rows.length/1000)+"s", "errors", errs);
for(const k in g)console.log("  ",k,g[k].join("/"));
console.log(routes);
for(const r of rows) if(!r.ok&&r.expect!=="x") console.log(" FAIL",r.group,"|",r.text,"|",r.route,">",r.where||r.error);
