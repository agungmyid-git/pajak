// node tests/koreksi.test.js
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const ctx=vm.createContext({});
for(const name of ['data','calc','massal'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',name+'.js'),'utf8'),ctx);
const [C,M,ter]=vm.runInContext('[Calc,Massal,TER]',ctx);
let checks=0;
function eq(actual,expected){assert.equal(actual,expected);checks++}
for(const [cat,ptkp] of [['A','TK/0'],['B','K/1'],['C','K/3']]){
 const fn=x=>C.terTax(x,ptkp);
 for(const [cap] of ter[cat]){
  if(!isFinite(cap))continue;
  for(const d of [-1,0,1]){
   const net=cap-fn(cap)+d;
   const gross=C.grossUp(net,fn);
   eq(gross-fn(gross),net);
   if(d<=0)eq(gross<=cap,true);
  }
 }
}
eq(C.grossUp(10000000,x=>C.terTax(x,'TK/0')),10230179);
eq(C.grossUp(5400000,x=>C.terTax(x,'TK/0')),5400000);
eq(C.percent(49,1),0);
eq(C.percent(50,1),1);
eq(C.percent(100000000,0.21),210000);
eq(C.umkm(480000000,20000000).tax,0);
eq(C.umkm(480000000,50000000).tax,150000);
eq(C.umkm(4790000000,50000000).tax,250000);
eq(C.vat(100000,true,true).tax,9910);
for(const general of [true,false])for(const n of [1,1000,100000,1000000,9999999999999]){
 const x=C.vat(n,true,general);eq(x.price+x.tax,n);
}
eq(M.parse('A,TK/0,"10,000,000",ya')[0].bruto,10000000);
eq(M.parse('"A, B",TK/0,"10,000,000",ya')[0].nama,'A, B');
eq(M.parse('Nama;PTKP;Bruto\nA;TK/0;10.000.000,00')[0].bruto,10000000);
eq(!!M.parse('A,TK/0,10,000,000,ya')[0].error,true);
eq(!!M.parse('A,TK/0,-100,ya')[0].error,true);
// Contoh Lampiran PMK 37/2025: PPh 22 pedagang marketplace.
const market=vm.runInContext("PPH22.find(x=>x[0]==='22-102-02')[2]",ctx);
for(const [omzet,pph] of [[20000000,100000],[15200000,76000],[1050000,5250],[1500000,7500],[150000,750],[10000,50]])eq(C.percent(omzet,market),pph);
console.log(checks,'pemeriksaan lulus');
