(()=>{
const {rp,fmt,el,PTKP_OPTS,formatMoneyInput,parseMoney,printDoc}=App
const $=s=>document.querySelector(s)
const forms=[
 ['gaji-bersih','Gaji bersih','Take home pay','Berapa yang masuk rekening?','Masukkan gaji dan tunjangan tunai sebelum pajak. Isi potongan sesuai slip gaji.',{g:10000000,p:100000,b:300000,d:0}],
 ['thr','THR & bonus','Selisih pajak','Berapa tambahan bersihnya?','Bandingkan dua kondisi pada bulan yang sama. Isi THR dan bonus yang dibayarkan bersamaan.',{g:10000000,p:0,t:10000000,k:0}],
 ['umkm','Pajak UMKM','Orang pribadi','PPh final usaha','Khusus orang pribadi yang memenuhi syarat PPh final 0,5%. Gabungkan omzet usaha yang memenuhi syarat dari semua cabang.',{a:480000000,m:50000000}],
 ['skema','Skema gaji','Gross & nett','Bandingkan tiga skema','Gunakan satu angka sebagai gaji dasar gross dan gross up, serta target penerimaan nett sebelum potongan lain.',{g:10000000}]
]
const labels={g:'Gaji dan tunjangan tunai (Rp)',p:'Tambahan bruto kena pajak nonkas (Rp)',b:'BPJS bagian karyawan (Rp)',d:'Potongan lain selain pajak (Rp)',t:'THR (Rp)',k:'Bonus (Rp)',a:'Omzet sejak Januari sebelum bulan ini (Rp)',m:'Omzet bulan ini (Rp)'}
const dialog=$('#bagikan')
function share(msg){
 $('#draft').value=msg+'\n\nSimulasi • Kalkulator Pajak\nhttps://pajak.agung.my.id/'
 dialog.showModal()
}
$('#waGo').onclick=()=>{const msg=$('#draft').value.trim();if(msg){dialog.close();window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer')}}
dialog.addEventListener('close',()=>{$('#draft').value=''})
$('#wa').onclick=()=>{
 const r=[...document.querySelectorAll('#rows .line')].map(row=>row.firstElementChild.textContent+': '+row.lastElementChild.textContent).join('\n')
 if(!r||$('#heroValue').textContent==='–')return App.toast('Periksa isian terlebih dahulu')
 share([$('#title').textContent,$('#objek').textContent,r].filter(Boolean).join('\n')+'\n'+$('#totalLabel').textContent+' '+$('#totalValue').textContent)
}
function full(net,ptkp){
 return Calc.grossUp(net,x=>Calc.terTax(x,ptkp))-net
}
forms.forEach(([id,label,sub,title,desc,example],index)=>{
 const s={...example,status:'TK/0',dtp:false,prev:0,first:0,eligible:true}
 function render(v){
 v.innerHTML='<div class="layout newer"><section class="card"><div class="over">ALAT LAINNYA</div><h2>'+title+'</h2><p class="intro">'+desc+'</p><div id="values"></div><div class="actions"><button class="btn small" id="contoh">Isi contoh</button><button class="btn small ghost" id="clear">Kosongkan</button></div></section><section class="card" id="estimate" aria-live="polite"></section></div>'
 const area=$('#values'),out=$('#estimate')
 function update(){
 const {g,p,b,d,k,t,a,m,status}=s, tax=x=>Calc.terTax(x,status)
 let rows=[],key='',sum=0,note=''
 function fail(txt){out.replaceChildren(el('p',{class:'error'},txt))}
 if(Object.keys(example).some(x=>s[x]>999999999999))return fail('Masukkan maksimal 12 digit per kolom.')
 if(s.prev>9999999999999)return fail('Omzet tahun lalu melebihi batas simulasi.')
 if(s.dtp && (!s.first||s.first>10000000))return fail('Masukkan penghasilan tetap dan teratur bulan acuan yang memenuhi batas Rp10 juta.')
 if(index===0){
  const pp=tax(g+p)
  key='Gaji bersih bulan ini';sum=g-(s.dtp?0:pp)-b-d
  rows=[['Gaji tunai',g],['Bruto untuk PPh 21',g+p],['PPh 21',pp],['BPJS karyawan',b],['Potongan lain',d]]
  note='Komponen nonkas menambah dasar pajak tanpa menambah uang yang diterima. BPJS dan potongan lain mengurangi uang yang dibayarkan.'
  if(sum<0)return fail('Potongan melebihi gaji tunai. Periksa angka pada slip gaji.')
 }else if(index===1){
  const normal=tax(g+p),extra=tax(g+p+t+k),delta=extra-normal
  key='Tambahan setelah PPh 21';sum=t+k-(s.dtp?0:delta)
  rows=[['THR dan bonus',t+k],['PPh bulan biasa',normal],['PPh dengan THR dan bonus',extra],['Tambahan PPh 21',delta],['Total tunai setelah pajak',g+t+k-(s.dtp?0:extra)]]
  note='Selisih pajak dihitung dari dua nilai bruto bulanan. Tarif efektif bisa berubah saat penghasilan bertambah. Potongan selain PPh belum diperhitungkan.'
 }else if(index===2){
  if(!s.eligible||s.prev>4800000000)return fail('Skema final belum dapat digunakan. Periksa syarat tahun lalu dan gunakan penghitungan umum bila tidak memenuhi syarat.')
  const {exempt:bebas,base,tax:final}=Calc.umkm(a,m)
  key='PPh final bulan ini';sum=final
  rows=[['Omzet kumulatif',a+m],['Bagian bebas bulan ini',bebas],['Dasar pajak bulan ini',base],['Sisa batas bebas tahun ini',Math.max(0,500000000-a-m)]]
  note='Bagian omzet hingga Rp500 juta per tahun bebas PPh final. Tarif 0,5% dikenakan atas bagian bulan ini yang melewati batas itu. Sebelum kredit pemotongan. Tidak untuk badan atau pekerjaan bebas. Periksa kelayakan dan omzet gabungan sesuai PP 20/2026.'
  if(!s.prev)note+=' Nilai tahun sebelumnya kosong atau nol. Hasil mengasumsikan Anda sudah memenuhi syarat.'
  if(a+m>4800000000)note+=' Omzet melewati Rp4,8 miliar tahun ini. Jika memenuhi syarat pada awal tahun, tarif final tetap berlaku sampai akhir tahun ini. Gunakan skema umum tahun berikutnya.'
 }else{
  const gross=tax(g),up=full(g,status)
  key='Selisih biaya pemberi kerja';sum=up
  for(const [name,pp,net,cost] of [['Gross',gross,g-gross,g],['Gross up',up,g,g+up],['Nett',up,g,g+up]]){
   rows.push([name+' · diterima',net+(s.dtp?pp:0)],[name+' · PPh 21',pp],[name+' · biaya',cost])
  }
  note='Gross memotong pajak dari gaji. Gross up menambah tunjangan pajak. Nett menjamin nominal bersih. Di sini pajak yang ditanggung perusahaan masuk bruto, sehingga nett dan gross up penuh menghasilkan angka sama. Biaya hanya mencakup gaji dan pajak.'
 }
 if(s.dtp){
   if(index===0)rows.push(['DTP tunai',tax(g+p)])
   if(index===1)rows.push(['Tambahan DTP tunai',tax(g+p+t+k)-tax(g+p)])
   note+=' PMK 105/2025. DTP dibayar tunai setelah pajak dan tidak dipajaki ulang.'+(index===3?' Target nett ditetapkan sebelum pembayaran insentif.':'')
 }
 const basis=index===2?'PP 55/2022 jo. PP 20/2026':'PP 58/2023 dan PMK 168/2023'
 const context=index===2?'Orang pribadi • 0,5%':'Pegawai tetap • '+status+' • TER '+Calc.terKategori(status)+(s.dtp?' • DTP 2026':'')
 const result=el('div',{class:'result-hero'},el('span',{class:'eyebrow'},key),el('strong',{class:'big'},rp(sum)),el('small',{},context))
 out.replaceChildren(result)
 rows.forEach(([k,v],i)=>out.append(el('div',{class:'line'+(index===3&&i%3===0?' start':'')},el('span',{},k),el('strong',{},rp(v)))))
 out.append(el('p',{class:'formula'},note),el('div',{class:'actions'},el('button',{class:'btn primary',onclick:()=>share([label,context,...rows.map(([x,y])=>x+' '+rp(y)),key+' '+rp(sum)].join('\n'))},'WhatsApp'),el('button',{class:'btn',onclick:()=>printDoc({title:label,subtitle:context,rows:rows.map(([x,y])=>[x,rp(y)]),total:[key,rp(sum)],note})},'Cetak / PDF')),el('p',{class:'hint'},basis+' · ',el('a',{href:index===2?'https://www.pajak.go.id/sites/default/files/2026-10/FAQ%20PP%20NOMOR%2020%20TAHUN%202026%20Penyesuaian%20Pengaturan%20di%20Bidang%20Pajak%20Penghasilan.pdf':'https://stats.pajak.go.id/sites/default/files/2024-02/PMK%20168%20Tahun%202023%20Tentang%20PPh%20Pasal%2021%20TER.pdf',target:'_blank',rel:'noopener'},'Panduan DJP')))
 }
 if(index!==2){
 area.append(el('div',{class:'field'},el('label',{for:'statusNew'},'Status PTKP'),el('select',{id:'statusNew',onchange:e=>{s.status=e.target.value;update()}},PTKP_OPTS.map(([k,v])=>el('option',{value:k,selected:k===s.status},v)))))
 }
 for(const x of Object.keys(example)){
 area.append(el('div',{class:'field'},el('label',{for:'n'+x},labels[x]),el('input',{id:'n'+x,inputmode:'numeric',placeholder:'0',value:s[x]?fmt(s[x]):'',oninput:e=>{formatMoneyInput(e.target);s[x]=parseMoney(e.target.value);update()}})))
 }
 function check(key,caption){
  area.append(el('label',{class:'check'},el('input',{id:'opt-'+key,type:'checkbox',checked:s[key],onchange:e=>{s[key]=e.target.checked;render(v)}}),el('span',{},caption)))
 }
 function nominal(key,caption){
  area.append(el('div',{class:'field'},el('label',{for:'opt-'+key},caption),el('input',{id:'opt-'+key,inputmode:'numeric',value:s[key]?fmt(s[key]):'',placeholder:'0',oninput:e=>{formatMoneyInput(e.target);s[key]=parseMoney(e.target.value);update()}})))
 }
 if(index===2){
  nominal('prev','Omzet gabungan tahun sebelumnya (Rp)')
  area.append(el('p',{class:'hint'},'Untuk uji kelayakan, jumlahkan usaha dan pekerjaan bebas, termasuk dari luar negeri, pasangan dan perseroan perorangan bila diwajibkan. Kolom bulan berjalan hanya untuk usaha yang masuk skema final.'))
  check('eligible','Simulasikan sebagai orang pribadi yang memenuhi syarat PPh final tahun ini, termasuk ketentuan peralihan.')
 }else{
  check('dtp','Simulasi PPh 21 DTP 2026 • KLU memenuhi PMK 105/2025, identitas terintegrasi dan tanpa insentif PPh 21 lain.')
  if(s.dtp)nominal('first','Bruto tetap dan teratur Januari atau bulan pertama, termasuk nonkas (Rp)')
 }
 if(index!==2)area.append(el('p',{class:'hint'},'Untuk pegawai tetap dengan NIK/NPWP valid pada bulan selain masa pajak terakhir. Untuk Desember, gunakan Simulasi Gaji setahun.'))
 $('#contoh').onclick=()=>{Object.assign(s,example,{status:'TK/0',first:0,prev:0,dtp:false,eligible:true});render(v)}
 $('#clear').onclick=()=>{for(const x in example)s[x]=0;Object.assign(s,{first:0,prev:0,dtp:false,eligible:true});render(v)}
 update()
 }
 App.registerTool({id,label,sub,render,extra:true})
})
})()
