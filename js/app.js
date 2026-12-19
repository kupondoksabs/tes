const API_URL='https://script.google.com/macros/s/AKfycbzeGHvBH-JMBWhfatok7F1NHXmjbofjA-R2slDIc_8ASuOoBL-eeHmYbkNiQfI5LJKNOA/exec';
const APP_VER='7.0';
const KELAS=['Pegon Bacaan','Lambatan','Cepatan','Pra-Saringan','Saringan']; // urut naik kelas, sama dengan Code.gs
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let S=null;try{S=JSON.parse(sessionStorage.getItem('pbm')||'null');}catch(e){}
let charts=[],tt,dirty=null,cur='',SORT={},idleT,ip=null;

// ---------- pengaturan perangkat ----------
const CFG0={lembaga:'Pondok Pesantren Baitul Makmur Wonosalam',alamat:'',telp:'',kota:'Wonosalam',tahun:'',semester:'Ganjil',kepala:'',jabatan:'Pengasuh',catatanRapor:'',logo:'',ttd:'',
 pA:90,pB:80,pC:70,desimal:1,font:100,padat:false,perHal:100,enter:true,konfirm:true,urut:'asal',idle:0,kat:{}};
const CFG=Object.assign({},CFG0);try{Object.assign(CFG,JSON.parse(localStorage.getItem('pbm-cfg')||'{}'));}catch(e){}
const LOGO0='assets/icons/logo-192.png',logoSrc=()=>CFG.logo||LOGO0;
const KAT=["Al-Qur'an","Al-Hadits",'Umum'];
const katAuto=n=>/hadi[ts]/i.test(n)?'Al-Hadits':/qur|tajwid/i.test(n)?"Al-Qur'an":'Umum';
const katOf=p=>(p.KATEGORI&&KAT.includes(p.KATEGORI)?p.KATEGORI:null)||(CFG.kat&&CFG.kat[p.NAMA])||katAuto(String(p.NAMA||''));
const katB=k=>`<span class="bg ${k==="Al-Qur'an"?'q':k==='Al-Hadits'?'h':''}">${esc(k)}</span>`;
const katsOf=R=>{const x=new Set(R.penilaian.map(katOf));return x.size>1?KAT.filter(k=>x.has(k)):[];};
const catAvg=(R,r,k)=>{let sw=0,w=0;R.penilaian.forEach((p,i)=>{if(katOf(p)!==k||r.v[i]===null)return;const bw=Number(p.BOBOT)||1;sw+=r.v[i]*bw;w+=bw;});return w?sw/w:null;};
const saveCfg=()=>{try{localStorage.setItem('pbm-cfg',JSON.stringify(CFG));}catch(e){toast('Penyimpanan perangkat penuh. Pakai gambar yang lebih kecil.',1);}};
const setC=o=>{Object.assign(CFG,o);saveCfg();applyCfg();};
function applyCfg(){document.body.style.fontSize=(15*CFG.font/100)+'px';document.body.classList.toggle('compact',!!CFG.padat);idle();}
function idle(){clearTimeout(idleT);if(CFG.idle>0&&S)idleT=setTimeout(logout,CFG.idle*60000);}
['click','keydown','touchstart','mousemove'].forEach(ev=>addEventListener(ev,idle,{passive:true}));
addEventListener('beforeunload',e=>{if(dirty&&dirty()&&CFG.konfirm){e.preventDefault();e.returnValue='';}});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ip=e;});

// ---------- util ----------
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
const dmy=s=>s?s.split('-').reverse().join('/'):'';
const tglPanjang=()=>new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});
const fmt=n=>n===null||n===undefined||n===''||isNaN(n)?'-':Number(n).toFixed(CFG.desimal);
const pred=n=>n===null||n===undefined||isNaN(n)?'-':n>=CFG.pA?'A':n>=CFG.pB?'B':n>=CFG.pC?'C':'D';
const PRED={A:'Sangat baik',B:'Baik',C:'Cukup',D:'Perlu bimbingan'};
function toast(m,bad){const t=$('#toast');t.textContent=m;t.style.background=bad?'#b3261e':'';t.style.display='block';clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',3800);}
async function post(body){
  if(!navigator.onLine)throw new Error('Tidak ada koneksi internet');
  let res;try{res=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(body)});}
  catch(e){throw new Error('Gagal menghubungi server. Cek API_URL dan akses deployment Apps Script (harus "Anyone").');}
  const t=await res.text();
  try{return JSON.parse(t);}catch(e){throw new Error('Respons server bukan JSON. Pastikan deployment: Execute as Me, akses Anyone, dan sudah New version.');}
}
async function api(action,data){const r=await post({action,data,token:S&&S.token});if(!r.ok){if(r.auth)logout();throw new Error(r.error);}return r.data;}
function logout(){sessionStorage.removeItem('pbm');location.reload();}
const dl=(name,text,type)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
const csv=(name,head,rows)=>{const q=v=>{v=String(v??'');if(/^[=+\-@]/.test(v)&&isNaN(Number(v)))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
  dl(name+'.csv','\ufeff'+[head,...rows].map(r=>r.map(q).join(',')).join('\r\n'),'text/csv');};
const parseCsv=t=>{const L=t.replace(/^\ufeff/,'').split(/\r?\n/).filter(x=>x.trim());if(!L.length)return[];
  const dl=[',',';','\t'].sort((x,y)=>L[0].split(y).length-L[0].split(x).length)[0],sp=l=>l.split(dl).map(x=>x.trim().replace(/^"|"$/g,''));
  let h=sp(L[0]).map(x=>x.toUpperCase());const hh=h.includes('NIS')&&h.includes('NAMA');if(!hh)h=['NIS','NAMA','JK','KELAS','RFID'];
  return L.slice(hh?1:0).map(l=>{const c=sp(l);return Object.fromEntries(h.map((k,i)=>[k,c[i]||'']));});};
const imgData=(f,max)=>new Promise((ok,no)=>{if(!/^image\//.test(f.type))return no(new Error('File harus berupa gambar'));const r=new FileReader();r.onerror=()=>no(new Error('Gagal membaca file'));
  r.onload=()=>{const im=new Image();im.onerror=()=>no(new Error('Gambar tidak dapat dibuka'));
    im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/png'));};im.src=r.result;};r.readAsDataURL(f);});

// ---------- sortir tabel ----------
const cellVal=td=>{const t=td?td.textContent.trim():'';if(t===''||t==='-')return null;return /^[+-]?\d+([.,]\d+)?$/.test(t)?Number(t.replace(',','.')):t.toLowerCase();};
function applySort(){$$('[data-sid]').forEach(b=>{const t=b.querySelector('table');if(!t)return;const st=SORT[b.dataset.sid],hs=[...t.rows[0].cells];
  hs.forEach(h=>{h.classList.remove('asc','desc');h.removeAttribute('aria-sort');});
  if(!st)return;const th=hs.find(h=>h.dataset.sc===st.c);if(!th)return;th.classList.add(st.d);th.setAttribute('aria-sort',st.d==='asc'?'ascending':'descending');
  const rows=[...t.rows].slice(1);if(rows.length<2||rows[0].querySelector('.empty'))return;
  const i=hs.indexOf(th),m=st.d==='asc'?1:-1;
  rows.sort((a,b)=>{const x=cellVal(a.cells[i]),y=cellVal(b.cells[i]);if(x===y)return 0;if(x===null)return 1;if(y===null)return-1;
    return(typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'id',{numeric:true}))*m;});
  const tb=t.tBodies[0];rows.forEach(r=>tb.appendChild(r));});}
document.addEventListener('click',e=>{const th=e.target.closest('th[data-sc]');if(!th)return;const b=th.closest('[data-sid]');if(!b)return;
  const id=b.dataset.sid,s=SORT[id];SORT[id]={c:th.dataset.sc,d:s&&s.c===th.dataset.sc&&s.d==='asc'?'desc':'asc'};applySort();});

// ---------- tema ----------
const IC={dash:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
check:'<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
set:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
function setTheme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('pbm-th',t);}catch(e){}
  $('#tl').classList.toggle('on',t==='light');$('#td').classList.toggle('on',t==='dark');}
$('#tl').innerHTML=ic('sun');$('#td').innerHTML=ic('moon');
{let t=null;try{t=localStorage.getItem('pbm-th');}catch(e){}setTheme(t||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));}
$('#tl').onclick=()=>setTheme('light');$('#td').onclick=()=>setTheme('dark');
const net=()=>{const n=$('#net');n.textContent=navigator.onLine?'● Terhubung':'● Offline';n.classList.toggle('off',!navigator.onLine);};
addEventListener('online',net);addEventListener('offline',net);net();applyCfg();

// ---------- login & navigasi ----------
$('#lf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{const r=await post({action:'login',data:{username:$('#un').value,password:$('#pw').value}});
    if(!r.ok)throw new Error(r.error);S=r.data;sessionStorage.setItem('pbm',JSON.stringify(S));start();}
  catch(x){toast(x.message,1);}finally{b.disabled=false;}};
const GROUPS=['Utama','Data','Penilaian','Laporan','Sistem'];
const MENU=[['Dashboard','dash','Utama',['ADMIN']],['Santri','users','Data',['ADMIN','GURU']],['Penilaian','check','Data',['ADMIN']],['Pengguna','key','Data',['ADMIN']],
 ['Nilai Guru','user','Penilaian',['ADMIN','GURU']],['Riwayat','list','Penilaian',['ADMIN','GURU','SANTRI']],['Rekap','chart','Laporan',['ADMIN','GURU']],['Perkembangan','trend','Laporan',['ADMIN','GURU']],['Rapor','doc','Laporan',['ADMIN','GURU']],
 ['Pengaturan','set','Sistem',['ADMIN','GURU','SANTRI']]];
function start(){if(!S||!S.user)return logout();const r=S.user.role,items=MENU.filter(m=>m[3].includes(r));if(!items.length)return logout();
  $('#login').hidden=true;$('#app').hidden=false;$('#nm').textContent=S.user.nama;$('#rl').textContent=r;applyCfg();
  $('#nv').innerHTML=GROUPS.map(g=>{const a=items.filter(m=>m[2]===g);return a.length?`<div class="gl">${g}</div>`+a.map(m=>`<button data-m="${esc(m[0])}">${ic(m[1])}<span>${esc(m[0])}</span></button>`).join(''):'';}).join('');
  $('#nv').onclick=e=>{const b=e.target.closest('button[data-m]');if(b)go(b.dataset.m);};
  $('#lo').onclick=logout;$('#mb').onclick=()=>$('#side').classList.toggle('open');$('#scrim').onclick=()=>$('#side').classList.remove('open');
  go(items[0][0]);}
async function go(m){if(dirty&&dirty()&&CFG.konfirm&&!confirm('Ada perubahan yang belum disimpan. Pindah halaman?'))return;
  if(m!==cur)SORT={};
  dirty=null;cur=m;charts.forEach(c=>c.destroy());charts=[];$('#side').classList.remove('open');$('#ttl').textContent=m;
  const v=$('#view');v.onclick=v.oninput=v.onchange=v.onkeydown=v.onfocusin=null;
  $$('#nv button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));v.innerHTML='<div class="load">Memuat…</div>';
  try{await V[m]();applySort();}catch(x){toast(x.message,1);v.innerHTML=`<div class="box">${esc(x.message)}</div>`;}}
const re=()=>{dirty=null;return go(cur);};

// ---------- komponen ----------
const hd=(t,s,x)=>`<div class="head"><div><h2>${t}</h2>${s?`<p class="sub">${s}</p>`:''}</div>${x||''}</div>`;
const fld=(l,h,c)=>`<label class="fld${c?' '+c:''}"><span>${l}</span>${h}</label>`;
const opt=(a,v)=>a.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
const optv=(a,v)=>a.map(([k,t])=>`<option value="${esc(k)}"${String(k)===String(v)?' selected':''}>${esc(t)}</option>`).join('');
const sel=(n,a,v)=>`<select name="${n}">${opt(a,v)}</select>`;
const selv=(n,a,v)=>`<select name="${n}">${optv(a,v)}</select>`;
const stB=s=>`<span class="bg ${s==='Lulus'||s==='Aktif'?'ok':s==='Belum Lulus'||s==='Nonaktif'?'no':''}">${esc(s)}</span>`;
const pubB=s=>`<span class="bg ${s==='Sudah Dipublikasikan'?'ok':'wn'}">${s==='Sudah Dipublikasikan'?'Terbit':'Draft'}</span>`;
const tbl=(cols,rows,o)=>{o=o||{};const c=(r,k)=>typeof k==='function'?k(r):esc(r[k]),off=o.chk?1:0,n=cols.length+off+(o.act?1:0);
  return `<div class="box" data-sid="${o.id||'t'}"><table><tr>${o.chk?`<th><input type="checkbox" data-all aria-label="Pilih semua"></th>`:''}${cols.map((x,i)=>`<th data-sc="${i+off}" title="Klik untuk mengurutkan">${x[0]}</th>`).join('')}${o.act?`<th>${o.act.h}</th>`:''}</tr>`+
  (rows.length?rows.map(r=>`<tr>${o.chk?`<td>${o.chk(r)}</td>`:''}${cols.map(x=>`<td class="${x[2]||''}">${c(r,x[1])}</td>`).join('')}${o.act?`<td>${o.act.f(r)}</td>`:''}</tr>`).join(''):`<tr><td colspan="${n}" class="empty">Belum ada data</td></tr>`)+`</table></div>`;};
const more=(n,t)=>n>t?`<p class="more noprint"><button class="s" id="more">Tampilkan ${CFG.perHal} lagi</button><span class="sub">${t} dari ${n} data</span></p>`:'';
const chart=(id,type,obj)=>{if(typeof Chart==='undefined'||!$('#'+id))return;const cs=getComputedStyle(document.documentElement),p=cs.getPropertyValue('--p').trim();
  Chart.defaults.color=cs.getPropertyValue('--mu').trim();Chart.defaults.font.family='Inter,system-ui,sans-serif';
  charts.push(new Chart($('#'+id),{type,data:{labels:Object.keys(obj),datasets:[{data:Object.values(obj),backgroundColor:p,borderColor:p,borderRadius:8,tension:.3}]},
  options:{plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{precision:0},grid:{color:cs.getPropertyValue('--line').trim()}},x:{grid:{display:false}}}}}));};
const RH=[['Tanggal','TANGGAL'],['Santri','NAMA_SANTRI'],['Kelas','KELAS'],['Guru','NAMA_GURU'],['Tes','NAMA_PENILAIAN'],['Nilai','NILAI','num'],['Status',r=>stB(r.STATUS)],['Catatan','CATATAN'],['Publikasi',r=>pubB(r.STATUS_PUBLIKASI)]];

// rata-rata berbobot per santri (dipakai Rekap dan Rapor)
function hitung(R,f){const acc={};
  R.tes.forEach(t=>{if((f.a&&t.TANGGAL<f.a)||(f.b&&t.TANGGAL>f.b))return;if(t.NILAI===''||t.NILAI===null)return;const n=Number(t.NILAI);if(isNaN(n))return;
    const k=t.ID_SANTRI+'|'+t.ID_PENILAIAN;(acc[k]=acc[k]||[]).push(n);});
  const rs=R.santri.filter(s=>(f.kl==='Semua'||s.KELAS===f.kl)&&(f.st==='Semua'||s.STATUS==='Aktif')).map(s=>{let sw=0,w=0;
    const v=R.penilaian.map(p=>{const x=acc[s.ID+'|'+p.ID];if(!x)return null;const m=x.reduce((q,z)=>q+z,0)/x.length,bw=Number(p.BOBOT)||1;sw+=m*bw;w+=bw;return m;});return{s,v,avg:w?sw/w:null};});
  rs.sort((x,y)=>(y.avg??-1)-(x.avg??-1));let k=0;rs.forEach(r=>r.rank=r.avg===null?'':++k);return rs;}

// ---------- halaman ----------
const V={
async Dashboard(){const d=await api('dashboard');const c=(a,b)=>`<div class="card"><small>${a}</small><b>${b}</b></div>`;
  $('#view').innerHTML=hd('Dashboard',esc(CFG.lembaga)+(CFG.tahun?' · Tahun ajaran '+esc(CFG.tahun)+' '+esc(CFG.semester):''))+
  `<div class="chips noprint"><button class="chip" data-go="Nilai Guru"><b>Input nilai</b><small>Tanggal hari ini</small></button><button class="chip" data-go="Rapor"><b>Cetak rapor</b><small>Per santri atau kelas</small></button><button class="chip" data-go="Rekap"><b>Rekap nilai</b><small>Peringkat santri</small></button><button class="chip" data-go="Santri"><b>Data santri</b><small>Tambah, impor, naik kelas</small></button></div>`+
  `<div class="cards">${c('Santri',d.santri)}${c('Putra',d.putra)}${c('Putri',d.putri)}${c('Aktif',d.aktif)}${c('Tes hari ini',d.hariIni)}${c('Total tes',d.tes)}${c('Rata-rata',Number(d.rata).toFixed(CFG.desimal))}${c('Kelulusan',d.tes?Math.round(d.lulus/d.tes*100)+'%':'0%')}${d.rfid!==undefined?c('Punya kartu RFID',d.rfid+' / '+d.aktif):''}</div>`+
  (d.belumPub?`<div class="note">${d.belumPub} hasil tes belum dipublikasikan ke santri. <button class="lnk" data-go="Riwayat">Buka Riwayat</button></div>`:'')+
  `<div class="grid2"><div class="box"><h3>Tes per hari (30 hari terakhir)</h3><canvas id="c1"></canvas></div><div class="box"><h3>Santri aktif per kelas</h3><canvas id="c2"></canvas></div><div class="box"><h3>Tes per guru</h3><canvas id="c3"></canvas></div><div class="box"><h3>Tes per jenis penilaian</h3><canvas id="c4"></canvas></div></div>
  <h3>Aktivitas terbaru</h3>${tbl(RH.slice(0,7),d.terbaru,{id:'dash'})}`;
  $('#view').onclick=e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go);};
  chart('c1','line',d.harian);chart('c2','bar',d.perKelas);chart('c3','bar',d.perGuru);chart('c4','bar',d.perJenis);},

async 'Nilai Guru'(){const view=$('#view');let tgl=today(),D,base={},bn={},ed={},en={},opn=new Set(),rej=new Set(),kl='Semua',kg='Semua',q='',inc=false,so=CFG.urut||'asal';
  const key=(s,p)=>s+'|'+p,val=(s,p)=>{const k=key(s,p);return k in ed?ed[k]:(base[k]??'');},nt=(s,p)=>{const k=key(s,p);return k in en?en[k]:(bn[k]??'');};
  const load=async()=>{D=await api('tes.batch',{TANGGAL:tgl});base={};bn={};ed={};en={};opn=new Set();rej=new Set();D.rows.forEach(r=>{const k=key(r.ID_SANTRI,r.ID_PENILAIAN);base[k]=String(r.NILAI);bn[k]=String(r.CATATAN||'');});};
  await load();
  if(!D.santri.length||!D.penilaian.length){view.innerHTML=hd('Nilai Guru')+'<div class="box empty">Belum ada santri aktif atau jenis penilaian aktif. Tambahkan dulu di menu Santri / Penilaian.</div>';return;}
  dirty=()=>Object.keys(ed).length+Object.keys(en).length>0;
  const bad=v=>{const n=Number(v);return v!==''&&(isNaN(n)||n<D.min||n>D.max);};
  const cnt=s=>D.penilaian.filter(p=>val(s.ID,p.ID)!=='').length,full=s=>cnt(s)===D.penilaian.length;
  view.innerHTML=hd('Nilai Guru','Isi semua komponen untuk setiap santri.'+(CFG.enter?' Tekan Enter untuk pindah ke kolom berikutnya.':'')+' Tambahkan catatan pada tes yang perlu.',`<label class="pill">Tanggal<input type="date" id="tg" value="${tgl}"></label>`)+
   `<div class="chips" id="kc"></div><div class="chips" id="kk"></div>
   <div class="chips"><span class="info">Nilai terendah <b>${D.min}</b></span><span class="info">Nilai tertinggi <b>${D.max}</b></span><span class="info">Isi angka ${D.min}–${D.max}; kosongkan kolom untuk menghapus nilai yang sudah tersimpan</span></div>
   <div class="prog"><div class="pr"><span>Santri yang semua komponennya sudah terisi</span><b id="pt"></b></div><div class="bar"><i id="pb"></i></div></div>
   <div class="filters"><input id="q" class="q srch" placeholder="Cari NIS atau nama…"><input id="rf" class="srch" placeholder="Scan kartu RFID…" autocomplete="off" aria-label="Scan kartu RFID"></div>
   <div class="row2"><label class="ck"><input type="checkbox" id="oi"> Hanya yang belum lengkap</label>
   <label class="ck sortsel">Urutkan <select id="so">${optv([['asal','Urutan data'],['nama','Nama A–Z'],['nis','NIS'],['kurang','Paling belum lengkap']],so)}</select></label><span class="sub" id="shown"></span></div>
   <div id="list"></div><div class="savebar" id="sb" hidden><span id="sc"></span><button class="s" id="rv">Batalkan</button><button id="sv">Simpan nilai</button></div>`;
  const inp=(s,p)=>{const v=val(s.ID,p.ID),k=key(s.ID,p.ID),n=nt(s.ID,p.ID),open=opn.has(k)||n!=='';
    return `<div class="in"><label><span>${esc(p.NAMA)}</span><input class="nv${k in ed?' chg':''}${bad(v)||rej.has(k)?' bad':''}" inputmode="decimal" autocomplete="off" data-s="${esc(s.ID)}" data-p="${esc(p.ID)}" value="${esc(v)}" placeholder="${D.min}–${D.max}"></label><button type="button" class="nb${n?' has':''}" data-nb>${n?'Catatan ✓':'+ Catatan'}</button><input class="nt${k in en?' chg':''}" maxlength="300" autocomplete="off" placeholder="Catatan guru untuk tes ini" data-s="${esc(s.ID)}" data-p="${esc(p.ID)}" value="${esc(n)}"${open?'':' hidden'}></div>`;};
  const grp=k=>D.penilaian.filter(p=>katOf(p)===k&&(kg==='Semua'||kg===k));
  const kcnt=(s,k)=>grp(k).filter(p=>val(s.ID,p.ID)!=='').length;
  const card=(s,n)=>{const G=KAT.filter(k=>grp(k).length),multi=new Set(D.penilaian.map(katOf)).size>1;
    return `<div class="sc" data-s="${esc(s.ID)}"><div class="sh"><span class="no">${n}</span><div><b>${esc(s.NAMA)}</b><small>${esc(s.NIS)} · ${esc(s.KELAS)}</small></div><span class="bd2${full(s)?' full':''}">${cnt(s)}/${D.penilaian.length}</span></div>`+
    G.map(k=>(multi?`<div class="kt" data-k="${esc(k)}"><span>${esc(k)}</span><small>${kcnt(s,k)}/${grp(k).length} terisi</small></div>`:'')+`<div class="g3">${grp(k).map(p=>inp(s,p)).join('')}</div>`).join('')+`</div>`;};
  const prog=()=>{const done=D.santri.filter(full).length,n=Object.keys(ed).length+Object.keys(en).length;$('#pt').textContent=done+' / '+D.santri.length;$('#pb').style.width=(done/D.santri.length*100)+'%';
    $('#sb').hidden=!n;$('#sc').textContent=n+' perubahan belum disimpan';};
  const draw=()=>{const c={};D.santri.forEach(s=>c[s.KELAS]=(c[s.KELAS]||0)+1);
    const ks=[...KELAS.filter(k=>c[k]),...Object.keys(c).filter(k=>!KELAS.includes(k))];
    const cs=new Set(D.penilaian.map(katOf));$('#kk').innerHTML=cs.size>1?[['Semua','Semua komponen'],...KAT.filter(k=>cs.has(k)).map(k=>[k,k+' ('+D.penilaian.filter(p=>katOf(p)===k).length+')'])].map(([k,t])=>`<button class="chip${k===kg?' on':''}" data-kg="${esc(k)}"><b>${esc(t)}</b></button>`).join(''):'';
    $('#kc').innerHTML=[['Semua',D.santri.length,'Semua kelas'],...ks.map(k=>[k,c[k],k])].map(([k,n,t])=>`<button class="chip${k===kl?' on':''}" data-k="${esc(k)}"><b>${esc(t)}</b><small>${n} santri</small></button>`).join('');
    const v=D.santri.filter(s=>(kl==='Semua'||s.KELAS===kl)&&(!q||(s.NAMA+' '+s.NIS).toLowerCase().includes(q))&&(!inc||!full(s)));
    const cmp={nama:(a,b)=>String(a.NAMA).localeCompare(String(b.NAMA),'id'),nis:(a,b)=>String(a.NIS).localeCompare(String(b.NIS),'id',{numeric:true}),
      kurang:(a,b)=>cnt(a)-cnt(b)||String(a.NAMA).localeCompare(String(b.NAMA),'id')}[so];if(cmp)v.sort(cmp);
    $('#shown').textContent=v.length+' santri ditampilkan';
    $('#list').innerHTML=v.map((s,i)=>card(s,i+1)).join('')||'<div class="box empty">Tidak ada santri yang cocok.</div>';prog();};
  draw();
  const scan=c=>{c=String(c).trim().toUpperCase();if(!c)return;const s=D.santri.find(x=>String(x.RFID||'').toUpperCase()===c);
    if(!s){toast('Kartu belum terdaftar ke santri mana pun',1);return;}
    kl='Semua';q='';inc=false;$('#q').value='';$('#oi').checked=false;draw();
    const el=$$('.sc').find(x=>x.dataset.s===s.ID);if(el){el.classList.add('hit');el.scrollIntoView({behavior:'smooth',block:'center'});const f=el.querySelector('input.nv');if(f)f.focus();setTimeout(()=>el.classList.remove('hit'),2500);}
    toast(s.NAMA+' · '+s.KELAS);};
  $('#rf').onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();scan(e.target.value);e.target.value='';};
  $('#kc').onclick=e=>{const b=e.target.closest('[data-k]');if(b){kl=b.dataset.k;draw();}};
  $('#kk').onclick=e=>{const b=e.target.closest('[data-kg]');if(b){kg=b.dataset.kg;draw();}};
  $('#q').oninput=e=>{q=e.target.value.trim().toLowerCase();draw();};
  $('#oi').onchange=e=>{inc=e.target.checked;draw();};
  $('#so').onchange=e=>{so=e.target.value;setC({urut:so});draw();};
  $('#tg').onchange=async e=>{if(!e.target.value){e.target.value=tgl;return;}
    if(dirty()&&!confirm('Perubahan pada tanggal ini belum disimpan. Ganti tanggal?')){e.target.value=tgl;return;}
    tgl=e.target.value;try{await load();draw();}catch(x){toast(x.message,1);}};
  view.onclick=e=>{const b=e.target.closest('[data-nb]');if(!b)return;const t=b.closest('.in').querySelector('input.nt');t.hidden=!t.hidden;if(!t.hidden)t.focus();};
  view.oninput=e=>{const t=e.target;
    if(t.matches('input.nt')){const k=key(t.dataset.s,t.dataset.p),v=t.value;if(v===(bn[k]??''))delete en[k];else en[k]=v;t.classList.toggle('chg',k in en);
      const b=t.closest('.in').querySelector('.nb');b.textContent=v?'Catatan ✓':'+ Catatan';b.classList.toggle('has',!!v);prog();return;}
    const i=t.closest('input.nv');if(!i)return;let v=i.value.replace(',','.').replace(/[^0-9.]/g,'');if(v!==i.value)i.value=v;
    const k=key(i.dataset.s,i.dataset.p);rej.delete(k);if(v===(base[k]??''))delete ed[k];else ed[k]=v;
    i.classList.toggle('chg',k in ed);i.classList.toggle('bad',bad(v));
    const sc=i.closest('.sc'),s=D.santri.find(x=>x.ID===i.dataset.s),bd=sc.querySelector('.bd2');bd.textContent=cnt(s)+'/'+D.penilaian.length;bd.classList.toggle('full',full(s));
    sc.querySelectorAll('.kt').forEach(el=>{el.querySelector('small').textContent=kcnt(s,el.dataset.k)+'/'+grp(el.dataset.k).length+' terisi';});prog();};
  view.onfocusin=e=>{if(e.target.matches('input.nv'))e.target.select();};
  view.onkeydown=e=>{if(!CFG.enter||e.key!=='Enter'||!e.target.matches('input.nv'))return;e.preventDefault();
    const a=$$('#list input.nv'),j=a.indexOf(e.target),n=a[j+1];if(n)n.focus();else e.target.blur();};
  $('#rv').onclick=()=>{if(!confirm('Batalkan semua perubahan yang belum disimpan?'))return;ed={};en={};rej=new Set();draw();};
  $('#sv').onclick=async e=>{const b=e.target,items=[];let nb=0,nn=0;
    new Set([...Object.keys(ed),...Object.keys(en)]).forEach(k=>{const[s,p]=k.split('|'),v=k in ed?ed[k]:(base[k]??''),n=k in en?en[k]:(bn[k]??'');
      if(bad(v))nb++;if(v===''&&n!=='')nn++;items.push({ID_SANTRI:s,ID_PENILAIAN:p,NILAI:v===''?'':Number(v),CATATAN:n});});
    if(nb){toast(nb+' nilai di luar rentang '+D.min+'–'+D.max,1);return;}
    if(nn){toast(nn+' catatan belum punya nilai. Isi nilainya dulu.',1);return;}
    b.disabled=true;
    try{let rj=[];for(let i=0;i<items.length;i+=500){const r=await api('tes.saveBatch',{TANGGAL:tgl,items:items.slice(i,i+500)});rj=rj.concat(r.rejected||[]);}
      rej=new Set(rj.map(r=>key(r.ID_SANTRI,r.ID_PENILAIAN)));
      items.forEach(it=>{const k=key(it.ID_SANTRI,it.ID_PENILAIAN);if(rej.has(k))return;if(it.NILAI===''){delete base[k];delete bn[k];}else{base[k]=String(it.NILAI);bn[k]=it.CATATAN;}delete ed[k];delete en[k];});
      draw();rj.length?toast((items.length-rj.length)+' tersimpan, '+rj.length+' ditolak: '+rj[0].error,1):toast('Nilai tersimpan');}
    catch(x){toast(x.message,1);}b.disabled=false;};},

async Santri(){const l=await api('santri.list'),adm=S.user.role==='ADMIN',pick=new Set();let q='',kf='',sf='Aktif',rs='',lim=CFG.perHal;
  $('#view').innerHTML=hd('Santri',adm?'Kelola data santri, kartu RFID, impor massal, dan naik kelas.':'Daftar santri.',`<div class="tools noprint"><button class="s" id="ex">Ekspor CSV</button>${adm?'<button class="s" id="tp">Template impor</button>':''}<button class="s" id="pr">Cetak</button></div>`)+(adm?
  `<details class="box noprint" id="sd"><summary>Tambah atau ubah santri</summary><form class="f" id="sf"><input type="hidden" name="ID">${fld('NIS','<input name="NIS" required>')}${fld('Nama lengkap','<input name="NAMA" required>')}${fld('Jenis kelamin',sel('JK',['Putra','Putri']))}${fld('Kelas',sel('KELAS',KELAS))}${fld('Status',sel('STATUS',['Aktif','Nonaktif','Lulus']))}${fld('Kartu RFID (opsional)','<input name="RFID" placeholder="Klik di sini, lalu tempelkan kartu" autocomplete="off">')}<p class="fhint full">Pembaca RFID bekerja seperti keyboard: klik kolom Kartu RFID lalu tempelkan kartu, kodenya terisi otomatis. Satu kartu hanya untuk satu santri. Kosongkan untuk melepas kartu.</p><div class="full tools"><button>Simpan santri</button><button type="button" class="s" id="sr" hidden>Batal ubah</button></div></form></details>
  <details class="box noprint"><summary>Impor dari CSV</summary><div class="f"><p class="sub full">Kolom: NIS, NAMA, JK (Putra/Putri), KELAS, RFID (opsional). Baris pertama boleh judul kolom; pemisah koma, titik koma, atau tab.</p>${fld('File CSV','<input type="file" id="fi" accept=".csv,.txt">')}<div class="fld full"><span>Atau tempel data</span><textarea id="ta" rows="5" placeholder="NIS;Nama;JK;Kelas;RFID"></textarea></div><button id="imp">Impor</button><div class="full res" id="ir"></div></div></details>`:'')+
  `<div class="filters noprint"><input class="q" id="q" placeholder="Cari nama, NIS, atau kode RFID"><select id="kf"><option value="">Semua kelas</option>${opt(KELAS)}</select><select id="sf2">${opt(['Semua','Aktif','Nonaktif','Lulus'],'Aktif')}</select><select id="rs">${optv([['','Semua kartu'],['ada','Sudah punya kartu'],['belum','Belum punya kartu']],'')}</select></div>`+
  (adm?`<div class="bulk noprint"><button class="s sm" id="nk" disabled>Naikkan kelas terpilih</button><span id="pc">0 dipilih</span></div>`:'')+`<div id="tb"></div>`;
  const rows=()=>l.filter(s=>(!kf||s.KELAS===kf)&&(sf==='Semua'||s.STATUS===sf)&&(!rs||(rs==='ada')===!!s.RFID)&&(s.NAMA+' '+s.NIS+' '+(s.RFID||'')).toLowerCase().includes(q));
  const upc=()=>{if(!adm)return;$('#pc').textContent=pick.size+' dipilih';$('#nk').disabled=!pick.size;};
  const draw=()=>{const r=rows(),v=r.slice(0,lim);$('#tb').innerHTML=tbl([['NIS','NIS'],['Nama','NAMA'],['JK','JK'],['Kelas','KELAS'],['RFID',x=>x.RFID?`<span class="bg ok">${esc(x.RFID)}</span>`:'<span class="bg">Belum</span>'],['Status',x=>stB(x.STATUS)]],v,
    adm?{id:'san',chk:x=>`<input type="checkbox" data-ck="${esc(x.ID)}"${pick.has(x.ID)?' checked':''} aria-label="Pilih ${esc(x.NAMA)}">`,act:{h:'Aksi',f:o=>`<button class="s sm" data-edit="${esc(o.ID)}">Ubah</button>`}}:{id:'san'})+more(r.length,v.length)+`<p class="sub">${r.length} santri · ${r.filter(x=>x.RFID).length} sudah punya kartu</p>`;upc();applySort();};
  draw();const bd=(id,f)=>{$(id).oninput=$(id).onchange=e=>{f(e.target.value);lim=CFG.perHal;draw();};};
  bd('#q',v=>q=v.toLowerCase());bd('#kf',v=>kf=v);bd('#sf2',v=>sf=v);bd('#rs',v=>rs=v);
  $('#pr').onclick=()=>print();
  $('#ex').onclick=()=>csv('santri-'+today(),['NIS','NAMA','JK','KELAS','STATUS','RFID'],rows().map(s=>[s.NIS,s.NAMA,s.JK,s.KELAS,s.STATUS,s.RFID||'']));
  $('#tb').addEventListener('click',e=>{if(e.target.id==='more'){lim+=CFG.perHal;draw();}});
  if(!adm)return;
  $('#tp').onclick=()=>csv('template-impor-santri',['NIS','NAMA','JK','KELAS','RFID'],[['1001','Contoh Nama','Putra',KELAS[0],'']]);
  $('#sf').elements.RFID.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#sf').querySelector('button').focus();}};
  $('#tb').onclick=e=>{const id=e.target.dataset.edit;if(!id)return;const s=l.find(x=>x.ID===id),f=$('#sf');
    ['ID','NIS','NAMA','JK','KELAS','STATUS','RFID'].forEach(k=>f.elements[k].value=s[k]??'');$('#sr').hidden=false;$('#sd').open=true;f.scrollIntoView({behavior:'smooth'});};
  $('#tb').onchange=e=>{const t=e.target;if(t.dataset.all!==undefined){rows().slice(0,lim).forEach(r=>t.checked?pick.add(r.ID):pick.delete(r.ID));draw();}
    else if(t.dataset.ck){t.checked?pick.add(t.dataset.ck):pick.delete(t.dataset.ck);upc();}};
  $('#sr').onclick=re;
  $('#sf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('santri.save',Object.fromEntries(new FormData(e.target)));toast('Santri tersimpan');re();}catch(x){toast(x.message,1);b.disabled=false;}};
  $('#fi').onchange=async e=>{const f=e.target.files[0];if(f)$('#ta').value=await f.text();};
  $('#imp').onclick=async e=>{const b=e.target,r=parseCsv($('#ta').value);if(!r.length){toast('Tidak ada data untuk diimpor',1);return;}b.disabled=true;
    try{const o=await api('santri.import',{rows:r});$('#ir').innerHTML=`<b>${o.added} santri ditambahkan, ${o.skipped.length} dilewati.</b>`+(o.skipped.length?`<ul>${o.skipped.slice(0,30).map(x=>`<li>Baris ${x.baris} (${esc(x.nis)}): ${esc(x.alasan)}</li>`).join('')}</ul>`:'');
      toast('Impor selesai');if(o.added)setTimeout(()=>{if(cur==='Santri')re();},2500);}catch(x){toast(x.message,1);}b.disabled=false;};
  $('#nk').onclick=async e=>{if(!confirm(pick.size+' santri terpilih akan naik ke kelas berikutnya (santri di kelas terakhir menjadi Lulus). Lanjutkan?'))return;e.target.disabled=true;
    try{const o=await api('santri.naikKelas',{IDS:[...pick]});toast(o.naik+' naik kelas, '+o.lulus+' lulus');re();}catch(x){toast(x.message,1);e.target.disabled=false;}};},

async Penilaian(){const l=await api('penilaian.list');
  $('#view').innerHTML=hd('Penilaian','Komponen penilaian yang muncul di halaman Nilai Guru, beserta KKM dan bobotnya.')+
  `<div class="box"><form class="f" id="pf"><input type="hidden" name="ID">${fld('Nama penilaian','<input name="NAMA" required>')}${fld('KKM','<input name="KKM" type="number" min="0" max="100" required>')}${fld('Bobot','<input name="BOBOT" type="number" step="0.1" min="0.1" value="1">')}${fld('Urutan','<input name="URUTAN" type="number" placeholder="Kosong = terakhir">')}${fld('Kategori',selv('KATEGORI',[['','Otomatis (dari nama)'],...KAT.map(k=>[k,k])]))}${fld('Status',sel('AKTIF',['true','false']).replace('<option>true','<option value="true">Aktif').replace('<option>false','<option value="false">Nonaktif'))}<p class="fhint full">Kategori disimpan di server dan mengelompokkan komponen di Nilai Guru, Rekap, dan Rapor. Otomatis: nama berisi "Hadits" masuk Al-Hadits; "Qur'an" atau "Tajwid" masuk Al-Qur'an.</p><div class="full tools"><button>Simpan penilaian</button><button type="button" class="s" id="pr" hidden>Batal ubah</button></div></form></div>`+
  tbl([['Nama','NAMA'],['Kategori',o=>katB(katOf(o))],['KKM','KKM','num'],['Bobot','BOBOT','num'],['Status',o=>stB(o.AKTIF===true||String(o.AKTIF).toUpperCase()==='TRUE'?'Aktif':'Nonaktif')],['Urutan','URUTAN','num']],l,{id:'pn',act:{h:'Aksi',f:o=>`<button class="s sm" data-e="${esc(o.ID)}">Ubah</button>`}});
  $('#view').onclick=e=>{const id=e.target.dataset.e;if(!id)return;const p=l.find(x=>x.ID===id),f=$('#pf');
    ['ID','NAMA','KKM','BOBOT','URUTAN'].forEach(k=>f.elements[k].value=p[k]??'');f.elements.KATEGORI.value=KAT.includes(p.KATEGORI)?p.KATEGORI:'';f.elements.AKTIF.value=(p.AKTIF===true||String(p.AKTIF).toUpperCase()==='TRUE')?'true':'false';$('#pr').hidden=false;f.scrollIntoView({behavior:'smooth'});};
  $('#pr').onclick=re;
  $('#pf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{const v=Object.fromEntries(new FormData(e.target));await api('penilaian.save',v);if(CFG.kat&&CFG.kat[v.NAMA]){delete CFG.kat[v.NAMA];saveCfg();}toast('Penilaian tersimpan');re();}catch(x){toast(x.message,1);b.disabled=false;}};},

async Riwayat(){const l=await api('tes.list'),role=S.user.role,adm=role==='ADMIN',san=role==='SANTRI',pick=new Set();let q='',fs='',fp='',fk='',a='',b='',lim=CFG.perHal;
  const cols=san?[RH[0],RH[4],RH[5],RH[6],RH[7]]:RH;
  $('#view').innerHTML=hd('Riwayat',san?'Hasil tes yang sudah dipublikasikan.':'Seluruh hasil tes.',san?'':'<div class="tools noprint"><button class="s" id="ex">Ekspor CSV</button><button class="s" id="prt">Cetak</button></div>')+
  `<div class="filters noprint"><input class="q" id="q" placeholder="Cari santri, tes, guru"><select id="fs"><option value="">Semua status</option><option>Lulus</option><option>Belum Lulus</option></select>${san?'':`<select id="fk"><option value="">Semua kelas</option>${opt(KELAS)}</select><select id="fp"><option value="">Semua publikasi</option><option value="Sudah Dipublikasikan">Terbit</option><option value="Belum Dipublikasikan">Draft</option></select>`}<input type="date" id="da" aria-label="Dari tanggal"><input type="date" id="db" aria-label="Sampai tanggal"></div>`+
  (adm?`<div class="bulk noprint"><button class="s sm" id="bp" disabled>Publikasikan terpilih</button><button class="s sm" id="bt" disabled>Tarik terpilih</button><span id="pc">0 dipilih</span></div>`:'')+`<p class="sub" id="sm"></p><div id="tb"></div>`;
  const rows=()=>l.filter(r=>(!fs||r.STATUS===fs)&&(!fp||r.STATUS_PUBLIKASI===fp)&&(!fk||r.KELAS===fk)&&(!a||r.TANGGAL>=a)&&(!b||r.TANGGAL<=b)&&(r.NAMA_SANTRI+' '+r.NAMA_PENILAIAN+' '+r.NAMA_GURU).toLowerCase().includes(q));
  const upc=()=>{if(!adm)return;$('#pc').textContent=pick.size+' dipilih';$('#bp').disabled=$('#bt').disabled=!pick.size;};
  const draw=()=>{const r=rows(),v=r.slice(0,lim);
    const ns=r.map(x=>Number(x.NILAI)).filter(x=>!isNaN(x)),lu=r.filter(x=>x.STATUS==='Lulus').length;
    $('#sm').textContent=r.length?r.length+' data · rata-rata '+fmt(ns.length?ns.reduce((p,c)=>p+c,0)/ns.length:null)+' · lulus '+Math.round(lu/r.length*100)+'%':'';
    $('#tb').innerHTML=tbl(cols,v,adm?{id:'rw',chk:o=>`<input type="checkbox" data-ck="${esc(o.ID_TES)}"${pick.has(o.ID_TES)?' checked':''} aria-label="Pilih">`,
    act:{h:'Aksi',f:o=>{const p=o.STATUS_PUBLIKASI==='Sudah Dipublikasikan';return `<button class="s sm" data-id="${esc(o.ID_TES)}" data-st="${p?'Belum Dipublikasikan':'Sudah Dipublikasikan'}">${p?'Tarik':'Publikasikan'}</button> <button class="dn sm" data-del="${esc(o.ID_TES)}">Hapus</button>`;}}}:{id:'rw'})+more(r.length,v.length);upc();applySort();};
  draw();
  const bind=(id,f)=>{const n=$(id);if(n)n.oninput=n.onchange=e=>{f(e.target.value);lim=CFG.perHal;draw();};};
  bind('#q',v=>q=v.toLowerCase());bind('#fs',v=>fs=v);bind('#fp',v=>fp=v);bind('#fk',v=>fk=v);bind('#da',v=>a=v);bind('#db',v=>b=v);
  $('#tb').addEventListener('click',e=>{if(e.target.id==='more'){lim+=CFG.perHal;draw();}});
  const ex=$('#ex');if(ex)ex.onclick=()=>csv('riwayat-tes-'+today(),['Tanggal','Santri','Kelas','Guru','Tes','Nilai','KKM','Status','Catatan','Publikasi'],rows().map(r=>[r.TANGGAL,r.NAMA_SANTRI,r.KELAS,r.NAMA_GURU,r.NAMA_PENILAIAN,r.NILAI,r.KKM_SAAT_TES,r.STATUS,r.CATATAN,r.STATUS_PUBLIKASI]));
  const pr=$('#prt');if(pr)pr.onclick=()=>print();
  if(!adm)return;
  const many=async st=>{try{const n=await api('tes.publishMany',{IDS:[...pick],STATUS:st});toast(n+(st==='Sudah Dipublikasikan'?' data dipublikasikan':' publikasi ditarik'));re();}catch(x){toast(x.message,1);}};
  $('#bp').onclick=()=>many('Sudah Dipublikasikan');$('#bt').onclick=()=>many('Belum Dipublikasikan');
  $('#tb').onchange=e=>{const t=e.target;if(t.dataset.all!==undefined){rows().slice(0,lim).forEach(r=>t.checked?pick.add(r.ID_TES):pick.delete(r.ID_TES));draw();}
    else if(t.dataset.ck){t.checked?pick.add(t.dataset.ck):pick.delete(t.dataset.ck);upc();}};
  $('#tb').onclick=async e=>{const t=e.target.closest('button');if(!t)return;
    if(t.dataset.id){t.disabled=true;try{await api('tes.publish',{ID_TES:t.dataset.id,STATUS:t.dataset.st});toast(t.dataset.st==='Sudah Dipublikasikan'?'Dipublikasikan':'Publikasi ditarik');re();}catch(x){toast(x.message,1);t.disabled=false;}}
    else if(t.dataset.del){if(!confirm('Hapus hasil tes ini secara permanen?'))return;t.disabled=true;try{await api('tes.delete',{ID_TES:t.dataset.del});toast('Data dihapus');re();}catch(x){toast(x.message,1);t.disabled=false;}}};},

async Rekap(){const R=await api('tes.rekap');let kl='Semua',a='',b='',st='Aktif';
  $('#view').innerHTML=hd('Rekap','Rata-rata nilai per komponen dan peringkat santri (berbobot sesuai bobot penilaian). Klik judul kolom untuk mengurutkan.',`<div class="tools noprint"><button class="s" id="ex">Ekspor CSV</button><button class="s" id="pr">Cetak</button></div>`)+
  `<div class="filters noprint"><select id="kl"><option>Semua</option>${opt(KELAS)}</select><select id="st">${opt(['Aktif','Semua'])}</select><input type="date" id="da" aria-label="Dari tanggal"><input type="date" id="db" aria-label="Sampai tanggal"></div><div id="rk"></div>`;
  const calc=()=>hitung(R,{kl,a,b,st});
  const draw=()=>{const rs=calc(),np=R.penilaian.length,ck=katsOf(R),H=['#','NIS','Nama','Kelas',...R.penilaian.map(p=>esc(p.NAMA)),...ck.map(k=>'Rata-rata '+esc(k)),'Rata-rata','Predikat'];
    $('#rk').innerHTML=`<div class="box" data-sid="rk"><table><tr>${H.map((h,i)=>`<th data-sc="${i}" title="Klik untuk mengurutkan">${h}</th>`).join('')}</tr>`+
    (rs.length?rs.map(r=>`<tr><td>${r.rank}</td><td>${esc(r.s.NIS)}</td><td>${esc(r.s.NAMA)}</td><td>${esc(r.s.KELAS)}</td>${r.v.map((x,i)=>`<td class="num${x!==null&&x<Number(R.penilaian[i].KKM)?' low':''}">${fmt(x)}</td>`).join('')}${ck.map(k=>`<td class="num">${fmt(catAvg(R,r,k))}</td>`).join('')}<td class="num"><b>${fmt(r.avg)}</b></td><td>${pred(r.avg)}</td></tr>`).join(''):`<tr><td colspan="${6+np+ck.length}" class="empty">Tidak ada santri yang cocok</td></tr>`)+`</table></div><p class="sub">Angka merah berarti rata-rata komponen di bawah KKM. Predikat: A ≥ ${CFG.pA}, B ≥ ${CFG.pB}, C ≥ ${CFG.pC}, D di bawahnya.</p>`;applySort();};
  draw();$('#kl').onchange=e=>{kl=e.target.value;draw();};$('#st').onchange=e=>{st=e.target.value;draw();};$('#da').onchange=e=>{a=e.target.value;draw();};$('#db').onchange=e=>{b=e.target.value;draw();};
  $('#pr').onclick=()=>print();
  $('#ex').onclick=()=>csv('rekap-nilai-'+today(),['Peringkat','NIS','Nama','Kelas',...R.penilaian.map(p=>p.NAMA),...katsOf(R).map(k=>'Rata-rata '+k),'Rata-rata','Predikat'],calc().map(r=>[r.rank,r.s.NIS,r.s.NAMA,r.s.KELAS,...r.v.map(fmt),...katsOf(R).map(k=>fmt(catAvg(R,r,k))),fmt(r.avg),pred(r.avg)]));},

async Rapor(){const R=await api('tes.rekap');let kl=KELAS.find(k=>R.santri.some(s=>s.KELAS===k&&s.STATUS==='Aktif'))||'Semua',sid='',a='',b='',cw=CFG.catatanRapor;
  const sant=()=>R.santri.filter(s=>s.STATUS==='Aktif'&&(kl==='Semua'||s.KELAS===kl)).sort((x,y)=>KELAS.indexOf(x.KELAS)-KELAS.indexOf(y.KELAS)||String(x.NAMA).localeCompare(String(y.NAMA),'id'));
  $('#view').innerHTML=hd('Rapor','Pilih kelas atau satu santri, lalu cetak. Identitas lembaga dan tanda tangan diatur di Pengaturan › Identitas.',`<div class="tools noprint"><button id="pr">Cetak rapor</button></div>`)+
  `<div class="filters noprint"><select id="kl"><option>Semua</option>${opt(KELAS,kl)}</select><select id="ss"></select><input id="rf" placeholder="Scan kartu RFID…" autocomplete="off" aria-label="Scan kartu RFID"><input type="date" id="da" aria-label="Dari tanggal"><input type="date" id="db" aria-label="Sampai tanggal"></div>
   <div class="fld noprint" style="margin-bottom:14px"><span>Catatan untuk rapor (opsional, berlaku untuk semua rapor yang tampil)</span><textarea id="cw" rows="2" placeholder="Contoh: Tingkatkan terus semangat belajar dan muraja'ah di rumah.">${esc(cw)}</textarea></div>
   ${CFG.kepala?'':'<div class="note noprint">Nama kepala/pengasuh belum diisi, sehingga kolom tanda tangan kosong. Isi di Pengaturan › Identitas.</div>'}<p class="sub noprint" id="rc"></p><div id="rp"></div>`;
  const fillSs=()=>{const l=sant();if(sid&&!l.some(s=>s.ID===sid))sid='';$('#ss').innerHTML=`<option value="">Semua santri (${l.length})</option>`+l.map(s=>`<option value="${esc(s.ID)}"${s.ID===sid?' selected':''}>${esc(s.NAMA)} (${esc(s.NIS)})</option>`).join('');};
  const rapor=(r,n)=>{const s=r.s,per=a||b?(a?dmy(a):'awal')+' s.d. '+(b?dmy(b):'sekarang'):'Seluruh periode';
    const row=(p,i,no)=>{const x=r.v[i],k=Number(p.KKM);return `<tr><td>${no}</td><td>${esc(p.NAMA)}</td><td class="num">${esc(p.BOBOT||1)}</td><td class="num">${esc(p.KKM)}</td><td class="num">${fmt(x)}</td><td>${pred(x)}</td><td>${x===null?'Belum dinilai':x>=k?'Tuntas':'Belum tuntas'}</td></tr>`;};
    const cn=R.tes.filter(t=>t.ID_SANTRI===s.ID&&t.CATATAN&&(!a||t.TANGGAL>=a)&&(!b||t.TANGGAL<=b)).sort((x,y)=>String(y.TANGGAL).localeCompare(String(x.TANGGAL))).slice(0,6),pn=Object.fromEntries(R.penilaian.map(p=>[p.ID,p.NAMA]));
    const ck=katsOf(R);let no=0;
    const rows=(ck.length?ck:[null]).map(c=>{const body=R.penilaian.map((p,i)=>i).filter(i=>!c||katOf(R.penilaian[i])===c).map(i=>row(R.penilaian[i],i,++no)).join('');
      if(!c)return body;const ca=catAvg(R,r,c);return `<tr class="kh"><td colspan="7">${esc(c)}</td></tr>${body}<tr class="ks"><td colspan="4">Rata-rata ${esc(c)}</td><td class="num">${fmt(ca)}</td><td>${pred(ca)}</td><td></td></tr>`;}).join('');
    return `<article class="rapor"><div class="rh"><img src="${esc(logoSrc())}" alt=""><div><b>${esc(CFG.lembaga)}</b>${CFG.alamat||CFG.telp?`<span>${esc(CFG.alamat)}${CFG.telp?' · Telp. '+esc(CFG.telp):''}</span>`:''}</div></div>
    <h3 class="rt">Laporan Hasil Penilaian Santri</h3>
    <table class="ri"><tr><td>Nama</td><td>: <b>${esc(s.NAMA)}</b></td><td>Kelas</td><td>: ${esc(s.KELAS)}</td></tr><tr><td>NIS</td><td>: ${esc(s.NIS)}</td><td>Tahun ajaran</td><td>: ${esc(CFG.tahun||'-')} ${esc(CFG.semester)}</td></tr><tr><td>Jenis kelamin</td><td>: ${esc(s.JK)}</td><td>Periode</td><td>: ${esc(per)}</td></tr></table>
    <table class="rn"><tr><th>No</th><th>Komponen penilaian</th><th>Bobot</th><th>KKM</th><th>Nilai</th><th>Predikat</th><th>Keterangan</th></tr>${rows}
    <tr class="tot"><td colspan="4">Rata-rata berbobot</td><td class="num"><b>${fmt(r.avg)}</b></td><td><b>${pred(r.avg)}</b></td><td>${r.avg===null?'-':PRED[pred(r.avg)]}</td></tr></table>
    <p class="rk">Peringkat di kelas: <b>${r.rank||'-'}</b> dari ${n} santri aktif</p>
    <p class="rpr">Predikat: A ≥ ${CFG.pA} (${PRED.A}), B ≥ ${CFG.pB} (${PRED.B}), C ≥ ${CFG.pC} (${PRED.C}), D di bawah ${CFG.pC} (${PRED.D}).</p>
    ${cn.length?`<div class="rcw"><b>Catatan guru</b><ul>${cn.map(t=>`<li>${esc(pn[t.ID_PENILAIAN]||'')} (${dmy(t.TANGGAL)}${t.NAMA_GURU?', '+esc(t.NAMA_GURU):''}): ${esc(t.CATATAN)}</li>`).join('')}</ul></div>`:''}
    ${cw?`<div class="rcw"><b>Catatan</b><p>${esc(cw)}</p></div>`:''}
    <div class="rs"><div><p>Mengetahui,<br>Wali santri</p><div class="gap"></div><p>(............................)</p></div><div><p>${esc(CFG.kota)}, ${tglPanjang()}<br>${esc(CFG.jabatan)}</p><div class="gap">${CFG.ttd?`<img src="${esc(CFG.ttd)}" alt="Tanda tangan">`:''}</div><p><b><u>${esc(CFG.kepala||'............................')}</u></b></p></div></div></article>`;};
  const draw=()=>{const l=sant().filter(s=>!sid||s.ID===sid),cache={};
    $('#rc').textContent=l.length+' rapor siap dicetak';
    $('#rp').innerHTML=l.map(s=>{const rs=cache[s.KELAS]||(cache[s.KELAS]=hitung(R,{kl:s.KELAS,a,b,st:'Aktif'})),r=rs.find(x=>x.s.ID===s.ID);return r?rapor(r,rs.length):'';}).join('')||'<div class="box empty">Tidak ada santri aktif yang cocok.</div>';};
  fillSs();draw();
  $('#rf').onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();const c=e.target.value.trim().toUpperCase();e.target.value='';if(!c)return;const s=R.santri.find(x=>String(x.RFID||'').toUpperCase()===c);
    if(!s){toast('Kartu belum terdaftar ke santri mana pun',1);return;}kl=s.KELAS;sid=s.ID;$('#kl').value=kl;fillSs();draw();toast(s.NAMA);};
  $('#kl').onchange=e=>{kl=e.target.value;sid='';fillSs();draw();};$('#ss').onchange=e=>{sid=e.target.value;draw();};
  $('#da').onchange=e=>{a=e.target.value;draw();};$('#db').onchange=e=>{b=e.target.value;draw();};$('#cw').oninput=e=>{cw=e.target.value;draw();};
  $('#pr').onclick=()=>print();},

async Perkembangan(){const R=await api('tes.rekap'),view=$('#view');
  const pmap=Object.fromEntries(R.penilaian.map(p=>[p.ID,p])),ck=katsOf(R),act=R.santri.filter(s=>s.STATUS==='Aktif');
  let kl=KELAS.find(k=>act.some(s=>s.KELAS===k))||'Semua',sid='',a='',b='',sk=true,sc=true;
  const idx={};R.tes.forEach(t=>{if(t.NILAI===''||t.NILAI===null||!pmap[t.ID_PENILAIAN])return;const n=Number(t.NILAI);if(isNaN(n))return;
    const m=(idx[t.ID_SANTRI]=idx[t.ID_SANTRI]||{}),d=(m[t.TANGGAL]=m[t.TANGGAL]||{});(d[t.ID_PENILAIAN]=d[t.ID_PENILAIAN]||[]).push(n);});
  const mean=x=>x.reduce((q,z)=>q+z,0)/x.length;
  const dayAvg=(m,cat)=>{let sw=0,w=0;for(const pid in m){const p=pmap[pid];if(cat&&katOf(p)!==cat)continue;const bw=Number(p.BOBOT)||1;sw+=mean(m[pid])*bw;w+=bw;}return w?sw/w:null;};
  const inR=d=>!(a&&d<a)&&!(b&&d>b);
  const kelasAvg=(d,kelas)=>{const v=act.filter(s=>s.KELAS===kelas).map(s=>idx[s.ID]&&idx[s.ID][d]?dayAvg(idx[s.ID][d]):null).filter(x=>x!==null);return v.length?mean(v):null;};
  const dl=x=>x===null||x===undefined?'-':(x>0?'+':'')+Number(x).toFixed(CFG.desimal),cls=x=>x===null?'':x>0?'up':x<0?'down':'';
  const sant=()=>act.filter(s=>kl==='Semua'||s.KELAS===kl).sort((x,y)=>KELAS.indexOf(x.KELAS)-KELAS.indexOf(y.KELAS)||String(x.NAMA).localeCompare(String(y.NAMA),'id'));
  view.innerHTML=hd('Perkembangan nilai','Grafik rata-rata nilai santri dari waktu ke waktu, dibandingkan dengan rata-rata kelasnya.',`<div class="tools noprint"><button class="s" id="pr">Cetak</button></div>`)+
   `<div class="filters noprint"><select id="kl"><option>Semua</option>${opt(KELAS,kl)}</select><select id="ss"></select><input id="rf" placeholder="Scan kartu RFID…" autocomplete="off" aria-label="Scan kartu RFID"><input type="date" id="da" aria-label="Dari tanggal"><input type="date" id="db" aria-label="Sampai tanggal"></div>
    <div class="row2 noprint">${ck.length?'<label class="ck"><input type="checkbox" id="sk" checked> Tampilkan per kategori</label>':'<span></span>'}<label class="ck"><input type="checkbox" id="sc" checked> Bandingkan dengan rata-rata kelas</label></div><div id="pv"></div>`;
  const fillSs=()=>{const l=sant();if(!l.some(s=>s.ID===sid))sid=(l.find(s=>idx[s.ID])||l[0]||{}).ID||'';
    $('#ss').innerHTML=l.map(s=>`<option value="${esc(s.ID)}"${s.ID===sid?' selected':''}>${esc(s.NAMA)} (${esc(s.NIS)})</option>`).join('')||'<option value="">Tidak ada santri</option>';};
  const draw=()=>{charts.forEach(c=>c.destroy());charts=[];const s=R.santri.find(x=>x.ID===sid),pv=$('#pv');
    if(!s){pv.innerHTML='<div class="box empty">Pilih santri untuk melihat grafik.</div>';return;}
    const ds=Object.keys(idx[sid]||{}).filter(inR).sort();
    if(!ds.length){pv.innerHTML=`<div class="box empty">Belum ada nilai untuk ${esc(s.NAMA)} pada periode ini.</div>`;return;}
    const tot=ds.map(d=>dayAvg(idx[sid][d])),cat=ck.map(k=>ds.map(d=>dayAvg(idx[sid][d],k))),kls=ds.map(d=>kelasAvg(d,s.KELAS));
    const first=tot[0],last=tot[tot.length-1],dlt=ds.length>1?last-first:null,vv=tot.filter(x=>x!==null);
    const c=(x,y,z)=>`<div class="card"><small>${x}</small><b${z?` class="${z}"`:''}>${y}</b></div>`;
    const kkm=(()=>{let sw=0,w=0;R.penilaian.forEach(p=>{const bw=Number(p.BOBOT)||1;sw+=Number(p.KKM)*bw;w+=bw;});return w?sw/w:null;})();
    const pk=R.penilaian.map(p=>{const v=ds.map(d=>idx[sid][d][p.ID]?mean(idx[sid][d][p.ID]):null).filter(x=>x!==null);return v.length?{p,first:v[0],last:v[v.length-1],n:v.length}:null;}).filter(Boolean);
    pv.innerHTML=`<div class="cards">${c('Nilai awal',fmt(first))}${c('Nilai terakhir',fmt(last))}${c('Perubahan',ds.length>1?dl(dlt):'-',ds.length>1?cls(dlt):'')}${c('Tertinggi',fmt(Math.max(...vv)))}${c('Terendah',fmt(Math.min(...vv)))}${c('Hari tes',ds.length)}</div>
     <div class="box"><h3>${esc(s.NAMA)} · ${esc(s.KELAS)}</h3><div class="chbox"><canvas id="pc"></canvas></div></div>
     <h3>Per tanggal</h3>${tbl([['Tanggal',r=>dmy(r.d)],['Rata-rata','tot','num'],...ck.map((k,i)=>['Rata-rata '+k,r=>fmt(r.cat[i]),'num']),['Rata-rata kelas',r=>fmt(r.kls),'num'],['Selisih dengan kelas',r=>`<span class="${cls(r.sel)}">${dl(r.sel)}</span>`,'num']],
       ds.map((d,i)=>({d,tot:fmt(tot[i]),cat:cat.map(x=>x[i]),kls:kls[i],sel:tot[i]!==null&&kls[i]!==null?tot[i]-kls[i]:null})).reverse(),{id:'pvd'})}
     <h3>Per komponen (nilai awal → terakhir)</h3>${tbl([['Komponen',r=>esc(r.p.NAMA)],['Kategori',r=>katB(katOf(r.p))],['Nilai awal',r=>fmt(r.first),'num'],['Nilai terakhir',r=>fmt(r.last),'num'],['Perubahan',r=>r.n>1?`<span class="${cls(r.last-r.first)}">${dl(r.last-r.first)}</span>`:'-','num'],['KKM',r=>esc(r.p.KKM),'num']],pk,{id:'pvk'})}`;
    if(typeof Chart==='undefined'){$('.chbox').innerHTML='<p class="sub">Grafik tidak dapat dimuat (Chart.js belum terunduh). Periksa koneksi internet.</p>';applySort();return;}
    const cs=getComputedStyle(document.documentElement),col=n=>cs.getPropertyValue(n).trim();Chart.defaults.color=col('--mu');Chart.defaults.font.family='Inter,system-ui,sans-serif';
    const line=(label,data,color,o)=>({label,data,borderColor:color,backgroundColor:color,tension:.3,spanGaps:true,pointRadius:4,borderWidth:2,...o});
    const sets=[line('Rata-rata total',tot,col('--p'),{borderWidth:3,pointRadius:5})];
    if(sk&&ck.length)ck.forEach((k,i)=>sets.push(line(k,cat[i],[col('--ok'),col('--wn'),col('--mu')][i%3])));
    if(sc)sets.push(line('Rata-rata kelas',kls,col('--mu'),{borderDash:[6,5],pointRadius:3}));
    if(kkm!==null)sets.push(line('KKM',ds.map(()=>kkm),col('--no'),{borderDash:[2,4],pointRadius:0,borderWidth:1.5}));
    charts.push(new Chart($('#pc'),{type:'line',data:{labels:ds.map(dmy),datasets:sets},options:{maintainAspectRatio:false,interaction:{mode:'index',intersect:false},
      plugins:{legend:{position:'bottom'},tooltip:{callbacks:{label:x=>x.dataset.label+': '+fmt(x.parsed.y)}}},
      scales:{y:{min:0,max:100,grid:{color:col('--line')}},x:{grid:{display:false}}}}}));applySort();};
  fillSs();draw();
  $('#kl').onchange=e=>{kl=e.target.value;sid='';fillSs();draw();};$('#ss').onchange=e=>{sid=e.target.value;draw();};
  $('#da').onchange=e=>{a=e.target.value;draw();};$('#db').onchange=e=>{b=e.target.value;draw();};
  const k=$('#sk');if(k)k.onchange=e=>{sk=e.target.checked;draw();};$('#sc').onchange=e=>{sc=e.target.checked;draw();};
  $('#rf').onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();const c=e.target.value.trim().toUpperCase();e.target.value='';if(!c)return;const s=R.santri.find(x=>String(x.RFID||'').toUpperCase()===c);
    if(!s){toast('Kartu belum terdaftar ke santri mana pun',1);return;}kl=s.KELAS;sid=s.ID;$('#kl').value=kl;fillSs();draw();toast(s.NAMA);};
  $('#pr').onclick=()=>print();},

async Pengguna(){const l=await api('user.list');let q='',fr='',fs='',mode='add',lim=CFG.perHal;
  const isMe=u=>String(u.USERNAME)===String(S.user.username||S.user.USERNAME||'\u0000')||(u.NAMA===S.user.nama&&u.ROLE===S.user.role);
  const admAktif=()=>l.filter(u=>u.ROLE==='ADMIN'&&u.STATUS==='Aktif'),lama=()=>l.filter(u=>u.ROLE==='SANTRI');
  $('#view').innerHTML=hd('Pengguna','Akun admin dan guru. Santri tidak memerlukan akun.','<div class="tools noprint"><button id="na">Tambah pengguna</button></div>')+
  (lama().length?`<div class="note noprint">Ada ${lama().length} akun santri lama. Santri tidak memakai akun lagi, jadi akun ini boleh dihapus. <button class="lnk" id="ds">Hapus semua akun santri</button></div>`:'')+
  `<div class="cards" id="uc"></div><div class="box" id="ub"><h3 id="ft">Tambah pengguna</h3><form class="f" id="uf"><input type="hidden" name="REF_ID">${fld('Username','<input name="USERNAME" required autocomplete="off">')}${fld('Nama','<input name="NAMA" required>')}${fld('Password','<input name="PASSWORD" type="password" minlength="6" required autocomplete="new-password" placeholder="Min 6 karakter">')}${fld('Role',sel('ROLE',['GURU','ADMIN']))}${fld('Status',sel('STATUS',['Aktif','Nonaktif']))}<p class="fhint full" id="uh"></p><div class="full tools"><button>Simpan pengguna</button><button type="button" class="s" id="gen">Buat password acak</button><button type="button" class="s" id="ur" hidden>Batal ubah</button></div></form></div>
  <div class="filters noprint"><input class="q" id="q" placeholder="Cari username atau nama"><select id="fr"><option value="">Semua role</option>${opt(['ADMIN','GURU','SANTRI'])}</select><select id="fs"><option value="">Semua status</option>${opt(['Aktif','Nonaktif'])}</select></div><div id="tb"></div>`;
  const f=$('#uf');
  const hint=()=>$('#uh').textContent=mode==='add'?'Password wajib untuk akun baru. Username tidak dapat diubah setelah disimpan.':'Username tidak dapat diubah. Kosongkan password bila tidak ingin menggantinya.';
  const reset=()=>{mode='add';f.elements.ROLE.innerHTML='<option>GURU</option><option>ADMIN</option>';f.reset();f.elements.USERNAME.readOnly=false;f.elements.PASSWORD.required=true;f.elements.PASSWORD.type='password';$('#ft').textContent='Tambah pengguna';$('#ur').hidden=true;hint();};
  const rows=()=>l.filter(u=>(!fr||u.ROLE===fr)&&(!fs||u.STATUS===fs)&&(u.USERNAME+' '+u.NAMA).toLowerCase().includes(q));
  const draw=()=>{const r=rows(),v=r.slice(0,lim),n=x=>l.filter(x).length,c=(a,b)=>`<div class="card"><small>${a}</small><b>${b}</b></div>`;
    $('#uc').innerHTML=c('Total',l.length)+c('Admin',n(u=>u.ROLE==='ADMIN'))+c('Guru',n(u=>u.ROLE==='GURU'))+(lama().length?c('Akun santri lama',lama().length):'')+c('Nonaktif',n(u=>u.STATUS!=='Aktif'));
    $('#tb').innerHTML=tbl([['Username','USERNAME'],['Nama','NAMA'],['Role','ROLE'],['Status',x=>stB(x.STATUS)]],v,{id:'usr',act:{h:'Aksi',f:o=>`<button class="s sm" data-u="${esc(o.USERNAME)}">Ubah</button> ${isMe(o)?'<span class="bg">Akun Anda</span>':`<button class="dn sm" data-d="${esc(o.USERNAME)}">Hapus</button>`}`}})+more(r.length,v.length);applySort();};
  reset();draw();
  const bd=(id,fn)=>{$(id).oninput=$(id).onchange=e=>{fn(e.target.value);lim=CFG.perHal;draw();};};
  bd('#q',v=>q=v.toLowerCase());bd('#fr',v=>fr=v);bd('#fs',v=>fs=v);
  $('#view').onclick=async e=>{const t=e.target.closest('button');if(!t)return;
    if(t.id==='more'){lim+=CFG.perHal;draw();return;}
    if(t.id==='na'){reset();f.scrollIntoView({behavior:'smooth'});f.elements.USERNAME.focus();return;}
    if(t.id==='ur'){reset();return;}
    if(t.id==='ds'){const a=lama();if(!confirm('Hapus '+a.length+' akun santri secara permanen? Data santri dan nilai tidak ikut terhapus.'))return;t.disabled=true;let ok=0;
      try{for(const u of a){await api('user.delete',{USERNAME:u.USERNAME});ok++;}toast(ok+' akun santri dihapus');}catch(x){toast(ok+' terhapus, lalu gagal: '+x.message,1);}re();return;}
    if(t.id==='gen'){const ch='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789',a=crypto.getRandomValues(new Uint32Array(10));f.elements.PASSWORD.type='text';f.elements.PASSWORD.value=[...a].map(x=>ch[x%ch.length]).join('');toast('Catat password ini sebelum menyimpan');return;}
    if(t.dataset.u){const u=l.find(x=>String(x.USERNAME)===t.dataset.u);if(!u)return;mode='edit';
      if(![...f.elements.ROLE.options].some(o=>o.value===u.ROLE))f.elements.ROLE.add(new Option(u.ROLE,u.ROLE));
      ['USERNAME','NAMA','ROLE','STATUS','REF_ID'].forEach(k=>f.elements[k].value=u[k]||'');f.elements.PASSWORD.value='';f.elements.PASSWORD.required=false;f.elements.PASSWORD.type='password';f.elements.USERNAME.readOnly=true;
      $('#ft').textContent='Ubah pengguna: '+u.NAMA;$('#ur').hidden=false;hint();f.scrollIntoView({behavior:'smooth'});return;}
    if(t.dataset.d){const u=l.find(x=>String(x.USERNAME)===t.dataset.d);if(!u)return;
      if(u.ROLE==='ADMIN'&&u.STATUS==='Aktif'&&admAktif().length<2){toast('Admin aktif terakhir tidak dapat dihapus',1);return;}
      if(!confirm('Hapus akun "'+u.USERNAME+'" ('+u.NAMA+') secara permanen? Riwayat nilai tidak ikut terhapus.'))return;
      t.disabled=true;try{await api('user.delete',{USERNAME:u.USERNAME});toast('Pengguna dihapus');re();}catch(x){toast(x.message,1);t.disabled=false;}}};
  f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button'),v=Object.fromEntries(new FormData(f));v.USERNAME=String(v.USERNAME).trim();v.PASSWORD=String(v.PASSWORD||'');
    if(mode==='add'){if(l.some(u=>String(u.USERNAME).toLowerCase()===v.USERNAME.toLowerCase())){toast('Username sudah dipakai. Cari akunnya di tabel lalu klik Ubah.',1);return;}
      if(v.PASSWORD.length<6){toast('Password akun baru minimal 6 karakter',1);return;}}
    else{if(v.PASSWORD&&v.PASSWORD.length<6){toast('Password minimal 6 karakter',1);return;}
      const u=l.find(x=>String(x.USERNAME)===v.USERNAME);
      if(u&&u.ROLE==='ADMIN'&&u.STATUS==='Aktif'&&(v.ROLE!=='ADMIN'||v.STATUS!=='Aktif')&&admAktif().length<2){toast('Admin aktif terakhir tidak boleh diubah role atau statusnya',1);return;}
      if(u&&isMe(u)&&(v.ROLE!==u.ROLE||v.STATUS!==u.STATUS)){toast('Role dan status akun Anda sendiri tidak dapat diubah',1);return;}}
    b.disabled=true;
    try{await api('user.save',v);toast(mode==='add'?'Pengguna ditambahkan':'Pengguna diperbarui');re();}catch(x){toast(x.message,1);b.disabled=false;}};},

async Pengaturan(){const adm=S.user.role==='ADMIN',view=$('#view'),fd=f=>Object.fromEntries(new FormData(f));
  const c=adm?await api('pengaturan.get'):{};
  const T=adm?['Identitas','Penilaian','Tampilan','Keamanan','Data','Log','Tentang']:['Tampilan','Keamanan','Tentang'];let tab=T[0],LG=[];
  view.innerHTML=hd('Pengaturan',adm?'Identitas lembaga, penilaian, tampilan, keamanan, data, dan informasi aplikasi.':'Tampilan, keamanan sesi, dan informasi aplikasi.')+`<div class="chips" id="tabs"></div><div id="pg"></div>`;
  const dev='<p class="sub">Disimpan di perangkat ini (browser), tidak ikut tersimpan di server. Gunakan Ekspor di tab Data untuk memindahkan ke perangkat lain.</p>';
  const P={
  Identitas(){const f=CFG;$('#pg').innerHTML=`<div class="box"><h3>Identitas lembaga</h3>${dev}<form class="f" id="idf" style="margin-top:12px">${fld('Nama lembaga',`<input name="lembaga" value="${esc(f.lembaga)}" required>`)}${fld('Alamat',`<input name="alamat" value="${esc(f.alamat)}">`)}${fld('Telepon',`<input name="telp" value="${esc(f.telp)}">`)}${fld('Kota (untuk tanda tangan)',`<input name="kota" value="${esc(f.kota)}">`)}${fld('Tahun ajaran',`<input name="tahun" value="${esc(f.tahun)}" placeholder="2026/2027">`)}${fld('Semester',sel('semester',['Ganjil','Genap'],f.semester))}${fld('Nama kepala / pengasuh',`<input name="kepala" value="${esc(f.kepala)}">`)}${fld('Jabatan',`<input name="jabatan" value="${esc(f.jabatan)}">`)}
    ${fld('Catatan bawaan rapor','<textarea name="catatanRapor" rows="2"></textarea>','full')}<button>Simpan identitas</button></form></div>
    <div class="box"><h3>Logo dan tanda tangan</h3><p class="sub">Dipakai pada kop dan tanda tangan rapor. Gambar otomatis diperkecil.</p><div class="f" style="margin-top:12px"><div class="fld"><span>Logo (bawaan: logo pondok)</span><div class="prv"><img src="${esc(logoSrc())}" alt="Logo"></div><input type="file" id="lg" accept="image/*">${f.logo?'<button class="s sm" id="lgx" type="button">Pakai logo bawaan pondok</button>':''}</div>
    <div class="fld"><span>Tanda tangan (latar transparan lebih baik)</span><div class="prv">${f.ttd?`<img src="${esc(f.ttd)}" alt="Tanda tangan">`:'<small>Belum ada tanda tangan</small>'}</div><input type="file" id="tt" accept="image/*">${f.ttd?'<button class="s sm" id="ttx" type="button">Hapus tanda tangan</button>':''}</div></div></div>`;
    const fm=$('#idf');fm.elements.catatanRapor.value=f.catatanRapor;
    fm.onsubmit=e=>{e.preventDefault();setC(fd(fm));toast('Identitas tersimpan');};
    const up=(id,k,mx)=>{$(id).onchange=async e=>{const file=e.target.files[0];if(!file)return;try{setC({...fd(fm),[k]:await imgData(file,mx)});toast('Gambar tersimpan');P.Identitas();}catch(x){toast(x.message,1);}};};
    up('#lg','logo',200);up('#tt','ttd',320);
    [['#lgx','logo'],['#ttx','ttd']].forEach(([id,k])=>{const n=$(id);if(n)n.onclick=()=>{setC({...fd(fm),[k]:''});P.Identitas();};});},

  Penilaian(){$('#pg').innerHTML=`<div class="box"><h3>Batas nilai</h3><p class="sub">Berlaku untuk seluruh guru agar penilaian seimbang. Nilai di luar rentang ini ditolak. Disimpan di server.</p><form class="f" id="cf" style="margin-top:12px">${fld('Nilai terendah',`<input name="NILAI_MIN" type="number" min="0" max="100" step="any" value="${esc(c.NILAI_MIN)}" required>`)}${fld('Nilai tertinggi',`<input name="NILAI_MAX" type="number" min="0" max="100" step="any" value="${esc(c.NILAI_MAX)}" required>`)}<button>Simpan batas nilai</button></form></div>
    <div class="box"><h3>Predikat dan tampilan angka</h3>${dev}<form class="f" id="pf2" style="margin-top:12px">${fld('Predikat A mulai dari',`<input name="pA" type="number" min="0" max="100" step="any" value="${CFG.pA}" required>`)}${fld('Predikat B mulai dari',`<input name="pB" type="number" min="0" max="100" step="any" value="${CFG.pB}" required>`)}${fld('Predikat C mulai dari',`<input name="pC" type="number" min="0" max="100" step="any" value="${CFG.pC}" required>`)}${fld('Angka di belakang koma',selv('desimal',[[0,'0 (85)'],[1,'1 (85.0)'],[2,'2 (85.00)']],CFG.desimal))}<button>Simpan predikat</button></form><p class="sub" style="margin-top:10px">Predikat dipakai di Rekap dan Rapor. D berlaku di bawah batas C.</p></div>
    <div class="box"><h3>Komponen dan kelas</h3><p class="sub">KKM, bobot, urutan, dan kategori (Al-Qur'an / Al-Hadits) komponen diatur di menu Penilaian. Kategori dikenali otomatis dari nama komponen.</p><p style="margin:12px 0"><button class="s" id="gp">Buka menu Penilaian</button></p><p class="sub">Urutan naik kelas (diatur di server): ${KELAS.map(esc).join(' → ')} → Lulus</p></div>`;
    $('#cf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
      try{await api('pengaturan.save',fd(e.target));toast('Batas nilai tersimpan');}catch(x){toast(x.message,1);}b.disabled=false;};
    $('#pf2').onsubmit=e=>{e.preventDefault();const v=fd(e.target),A=+v.pA,B=+v.pB,C=+v.pC;if(!(A>B&&B>C)){toast('Batas harus menurun: A > B > C',1);return;}setC({pA:A,pB:B,pC:C,desimal:+v.desimal});toast('Predikat tersimpan');};
    $('#gp').onclick=()=>go('Penilaian');},

  Tampilan(){$('#pg').innerHTML=`<div class="box"><h3>Tampilan dan perilaku</h3>${dev}<p class="sub">Perubahan langsung diterapkan.</p><form class="f" id="tf" style="margin-top:12px">${fld('Tema',selv('tema',[['light','Terang'],['dark','Gelap']],document.documentElement.dataset.theme))}${fld('Ukuran huruf',selv('font',[[90,'Kecil'],[100,'Normal'],[110,'Besar'],[120,'Sangat besar']],CFG.font))}${fld('Baris per halaman tabel',selv('perHal',[[50,'50'],[100,'100'],[200,'200'],[500,'500']],CFG.perHal))}${fld('Urutan bawaan di Nilai Guru',selv('urut',[['asal','Urutan data'],['nama','Nama A–Z'],['nis','NIS'],['kurang','Paling belum lengkap']],CFG.urut))}
    <label class="ck full"><input type="checkbox" name="padat"${CFG.padat?' checked':''}> Tabel dan kartu lebih rapat</label><label class="ck full"><input type="checkbox" name="enter"${CFG.enter?' checked':''}> Enter memindahkan ke kolom nilai berikutnya</label><label class="ck full"><input type="checkbox" name="konfirm"${CFG.konfirm?' checked':''}> Tanya dulu bila ada perubahan belum disimpan</label></form></div>`;
    const f=$('#tf');f.onchange=()=>{const e=f.elements;setTheme(e.tema.value);setC({font:+e.font.value,perHal:+e.perHal.value,urut:e.urut.value,padat:e.padat.checked,enter:e.enter.checked,konfirm:e.konfirm.checked});toast('Tampilan diperbarui');};},

Keamanan(){$('#pg').innerHTML=`<div class="box"><h3>Ganti password saya</h3><p class="sub">Berlaku untuk akun <b>${esc(S.user.nama)}</b> (${esc(S.user.role)}). Gunakan minimal 6 karakter.</p><form class="f" id="pw2" style="margin-top:12px">${fld('Password lama','<input name="old" type="password" required autocomplete="current-password">')}${fld('Password baru','<input name="p1" type="password" minlength="6" required autocomplete="new-password">')}${fld('Ulangi password baru','<input name="p2" type="password" minlength="6" required autocomplete="new-password">')}<button>Ganti password</button></form></div>
    <div class="box"><h3>Sesi</h3><p class="sub">Sesi berakhir otomatis setelah beberapa jam atau saat tab ditutup.</p>${dev}<form class="f" id="sf3" style="margin-top:12px">${fld('Keluar otomatis bila tidak aktif',selv('idle',[[0,'Nonaktif'],[5,'5 menit'],[15,'15 menit'],[30,'30 menit'],[60,'60 menit']],CFG.idle))}</form><p class="sub" style="margin-top:8px">Nilai yang belum disimpan akan hilang saat keluar otomatis.</p><p style="margin-top:12px"><button class="ghost" id="lo2">Keluar sekarang</button></p></div>`;
    $('#sf3').onchange=e=>{setC({idle:+e.target.value});toast(CFG.idle?'Keluar otomatis '+CFG.idle+' menit':'Keluar otomatis dimatikan');};
    $('#lo2').onclick=logout;
    $('#pw2').onsubmit=async e=>{e.preventDefault();const v=fd(e.target),b=e.target.querySelector('button');
      if(v.p1!==v.p2){toast('Password baru tidak sama',1);return;}if(v.p1.length<6){toast('Password baru minimal 6 karakter',1);return;}if(v.p1===v.old){toast('Password baru harus berbeda dari yang lama',1);return;}
      b.disabled=true;try{await api('user.changePassword',{OLD:v.old,NEW:v.p1});e.target.reset();toast('Password berhasil diganti');}catch(x){toast(x.message,1);}b.disabled=false;};},

  Data(){$('#pg').innerHTML=`<div class="box"><h3>Cadangan di Google Drive</h3><p class="sub">Membuat salinan spreadsheet di Google Drive pemilik skrip.</p><p style="margin-top:12px"><button id="bk">Buat cadangan sekarang</button></p><p class="res" id="br"></p></div>
    <div class="box"><h3>Unduh data</h3><p class="sub">Salinan data ke komputer Anda. Cadangan JSON berisi santri, penilaian, dan seluruh hasil tes.</p><p style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="s" id="dj">Cadangan lengkap (JSON)</button><button class="s" id="ds">Santri (CSV)</button><button class="s" id="dr">Riwayat tes (CSV)</button></p></div>
    <div class="box"><h3>Pengaturan perangkat</h3><p class="sub">Identitas, logo, tanda tangan, predikat, dan tampilan. Pindahkan ke perangkat lain dengan ekspor lalu impor.</p><p style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="s" id="ce">Ekspor pengaturan</button><label class="s filebtn">Impor pengaturan<input type="file" id="ci" accept=".json" hidden></label><button class="dn" id="cr">Kembalikan ke bawaan</button></p></div>`;
    $('#bk').onclick=async e=>{e.target.disabled=true;try{const o=await api('backup.now');$('#br').innerHTML=`Tersimpan: <a href="${esc(o.url)}" target="_blank" rel="noopener">${esc(o.nama)}</a>`;toast('Cadangan dibuat');}catch(x){toast(x.message,1);}e.target.disabled=false;};
    $('#dj').onclick=async e=>{e.target.disabled=true;try{const[sn,pn,ts]=await Promise.all([api('santri.list'),api('penilaian.list'),api('tes.list')]);
      dl('pbm-cadangan-'+today()+'.json',JSON.stringify({versi:APP_VER,waktu:new Date().toISOString(),santri:sn,penilaian:pn,tes:ts},null,1),'application/json');toast('Cadangan diunduh');}catch(x){toast(x.message,1);}e.target.disabled=false;};
    $('#ds').onclick=async e=>{e.target.disabled=true;try{const l=await api('santri.list');csv('santri-'+today(),['NIS','NAMA','JK','KELAS','STATUS'],l.map(s=>[s.NIS,s.NAMA,s.JK,s.KELAS,s.STATUS]));}catch(x){toast(x.message,1);}e.target.disabled=false;};
    $('#dr').onclick=async e=>{e.target.disabled=true;try{const l=await api('tes.list');csv('riwayat-tes-'+today(),['Tanggal','Santri','Kelas','Guru','Tes','Nilai','KKM','Status','Catatan','Publikasi'],l.map(r=>[r.TANGGAL,r.NAMA_SANTRI,r.KELAS,r.NAMA_GURU,r.NAMA_PENILAIAN,r.NILAI,r.KKM_SAAT_TES,r.STATUS,r.CATATAN,r.STATUS_PUBLIKASI]));}catch(x){toast(x.message,1);}e.target.disabled=false;};
    $('#ce').onclick=()=>dl('pbm-pengaturan.json',JSON.stringify(CFG,null,1),'application/json');
    $('#ci').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text()),o={};
      Object.keys(CFG0).forEach(k=>{if(!(k in j)||typeof j[k]!==typeof CFG0[k])return;if((k==='logo'||k==='ttd')&&j[k]&&!/^data:image\//.test(j[k]))return;o[k]=j[k];});
      if(!Object.keys(o).length)throw new Error('File tidak berisi pengaturan PBM');setC(o);toast('Pengaturan diimpor');}catch(x){toast(x.message.startsWith('File')?x.message:'File pengaturan tidak valid',1);}};
    $('#cr').onclick=()=>{if(!confirm('Kembalikan semua pengaturan perangkat ke bawaan? Logo dan tanda tangan ikut terhapus.'))return;setC({...CFG0});toast('Pengaturan dikembalikan');};},

  Log(){$('#pg').innerHTML=`<div class="box"><h3>Log aktivitas</h3><p class="sub">300 aktivitas terakhir.</p><p style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="s" id="lg">Muat log</button><button class="s" id="lx" hidden>Ekspor CSV</button></p></div><div class="filters" id="lf2" hidden><input class="q" id="lq" placeholder="Cari user, aksi, detail"></div><div id="lt"></div>`;
    const show=()=>{const q=($('#lq').value||'').toLowerCase();$('#lt').innerHTML=tbl([['Waktu','WAKTU'],['User','USER'],['Aksi','AKSI'],['Detail','DETAIL']],LG.filter(r=>(r.USER+' '+r.AKSI+' '+r.DETAIL).toLowerCase().includes(q)),{id:'lgt'});applySort();};
    $('#lg').onclick=async e=>{e.target.disabled=true;try{LG=await api('log.list');$('#lf2').hidden=false;$('#lx').hidden=false;show();}catch(x){toast(x.message,1);}e.target.disabled=false;};
    $('#lq').oninput=show;$('#lx').onclick=()=>csv('log-aktivitas-'+today(),['Waktu','User','Aksi','Detail'],LG.map(r=>[r.WAKTU,r.USER,r.AKSI,r.DETAIL]));},

  Tentang(){const host=(()=>{try{return new URL(API_URL).hostname;}catch(e){return '-';}})(),standalone=matchMedia('(display-mode:standalone)').matches||navigator.standalone;
    $('#pg').innerHTML=`<div class="box"><h3>Tentang aplikasi</h3><table><tr><td>Aplikasi</td><td>PBM Penilaian Santri</td></tr><tr><td>Lembaga</td><td>${esc(CFG.lembaga)}</td></tr><tr><td>Versi</td><td>${APP_VER}</td></tr><tr><td>Akun</td><td>${esc(S.user.nama)} (${esc(S.user.role)})</td></tr><tr><td>Server</td><td>${esc(host)}</td></tr><tr><td>Koneksi</td><td>${navigator.onLine?'Terhubung':'Offline'}<span id="lat"></span></td></tr><tr><td>Mode</td><td>${standalone?'Terpasang sebagai aplikasi':'Dibuka di browser'}</td></tr></table>
    <p style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="s" id="ck">Tes koneksi server</button>${ip&&!standalone?'<button class="s" id="inst">Pasang aplikasi</button>':''}<button class="s" id="upd">Perbarui dan bersihkan cache</button></p></div>
    <div class="box"><h3>Panduan singkat</h3><ul class="gd"></ul></div>`;
    $('#pg').querySelector('.gd').innerHTML=(({ADMIN:['Isi identitas lembaga di Pengaturan › Identitas, lalu atur komponen dan KKM di menu Penilaian.','Tambah santri satu per satu atau impor CSV; naikkan kelas massal di menu Santri.','Guru mengisi nilai di Nilai Guru. Hasil baru tampil ke santri setelah dipublikasikan di Riwayat.','Gunakan Rekap untuk peringkat, Perkembangan untuk grafik nilai, dan Rapor untuk mencetak per santri atau per kelas. Kartu RFID santri didaftarkan di menu Santri.','Buat cadangan rutin di Pengaturan › Data.'],
      GURU:['Buka Nilai Guru, pilih tanggal dan kelas, lalu isi nilai. Enter pindah ke kolom berikutnya.','Klik + Catatan di bawah kolom nilai untuk menulis catatan tes. Tekan Simpan nilai sebelum pindah halaman.','Tempelkan kartu RFID santri pada pembaca untuk langsung menuju kartu nilainya.','Lihat peringkat di Rekap, grafik di Perkembangan, dan cetak laporan di Rapor. Ganti password sendiri di Pengaturan › Keamanan.'],
      SANTRI:['Riwayat menampilkan hasil tes yang sudah dipublikasikan oleh admin.','Hubungi admin bila nilai belum muncul atau lupa password.']})[S.user.role]||[]).map(x=>`<li>${esc(x)}</li>`).join('');
    $('#ck').onclick=async e=>{e.target.disabled=true;const t0=performance.now();
      try{await api(adm?'pengaturan.get':S.user.role==='GURU'?'santri.list':'tes.list');$('#lat').textContent=' · server merespons '+Math.round(performance.now()-t0)+' ms';}catch(x){toast(x.message,1);}e.target.disabled=false;};
    const i=$('#inst');if(i)i.onclick=async()=>{ip.prompt();await ip.userChoice;ip=null;P.Tentang();};
    $('#upd').onclick=async()=>{try{if('serviceWorker'in navigator)(await navigator.serviceWorker.getRegistrations()).forEach(r=>r.unregister());if(window.caches)(await caches.keys()).forEach(k=>caches.delete(k));}catch(x){}toast('Memuat ulang…');setTimeout(()=>location.reload(),600);};}
  };
  const show=()=>{$('#tabs').innerHTML=T.map(t=>`<button class="chip${t===tab?' on':''}" data-t="${t}"><b>${t}</b></button>`).join('');P[tab]();};
  $('#tabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b){tab=b.dataset.t;show();}};show();}
};
if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js');
if(S)start();
