const API_URL='https://script.google.com/macros/s/AKfycbzeGHvBH-JMBWhfatok7F1NHXmjbofjA-R2slDIc_8ASuOoBL-eeHmYbkNiQfI5LJKNOA/exec';
const APP_VER='6.0';
const KELAS=['Pegon Bacaan','Lambatan','Cepatan','Pra-Saringan','Saringan']; // urut naik kelas, sama dengan Code.gs
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let S=null;try{S=JSON.parse(sessionStorage.getItem('pbm')||'null');}catch(e){}
let charts=[],tt,dirty=null,cur='',SORT={},idleT,ip=null;

// ---------- pengaturan perangkat ----------
const CFG0={lembaga:'Pondok Baitul Makmur Wonosalam',alamat:'',telp:'',kota:'Wonosalam',tahun:'',semester:'Ganjil',kepala:'',jabatan:'Pengasuh',catatanRapor:'',logo:'',ttd:'',
 pA:90,pB:80,pC:70,desimal:1,font:100,padat:false,perHal:100,enter:true,konfirm:true,urut:'asal',idle:0};
const CFG=Object.assign({},CFG0);try{Object.assign(CFG,JSON.parse(localStorage.getItem('pbm-cfg')||'{}'));}catch(e){}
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
  let h=sp(L[0]).map(x=>x.toUpperCase());const hh=h.includes('NIS')&&h.includes('NAMA');if(!hh)h=['NIS','NAMA','JK','KELAS'];
  return L.slice(hh?1:0).map(l=>{const c=sp(l);return Object.fromEntries(h.map((k,i)=>[k,c[i]||'']));});};
const imgData=(f,max)=>new Promise((ok,no)=>{if(!/^image\//.test(f.type))return no(new Error('File harus berupa gambar'));const r=new FileReader();r.onerror=()=>no(new Error('Gagal membaca file'));
  r.onload=()=>{const im=new Image();im.onerror=()=>no(new Error('Gambar tidak dapat dibuka'));
    im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/png'));};im.src=r.result;};r.readAsDataURL(f);});

// ---------- sortir tabel ----------
const cellVal=td=>{const t=td?td.textContent.trim():'';if(t===''||t==='-')return null;return /^-?\d+([.,]\d+)?$/.test(t)?Number(t.replace(',','.')):t.toLowerCase();};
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
 ['Nilai Guru','user','Penilaian',['ADMIN','GURU']],['Riwayat','list','Penilaian',['ADMIN','GURU','SANTRI']],['Rekap','chart','Laporan',['ADMIN','GURU']],['Rapor','doc','Laporan',['ADMIN','GURU']],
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
  `<div class="cards">${c('Santri',d.santri)}${c('Putra',d.putra)}${c('Putri',d.putri)}${c('Aktif',d.aktif)}${c('Tes hari ini',d.hariIni)}${c('Total tes',d.tes)}${c('Rata-rata',Number(d.rata).toFixed(CFG.desimal))}${c('Kelulusan',d.tes?Math.round(d.lulus/d.tes*100)+'%':'0%')}</div>`+
  (d.belumPub?`<div class="note">${d.belumPub} hasil tes belum dipublikasikan ke santri. <button class="lnk" data-go="Riwayat">Buka Riwayat</button></div>`:'')+
  `<div class="grid2"><div class="box"><h3>Tes per hari (30 hari terakhir)</h3><canvas id="c1"></canvas></div><div class="box"><h3>Santri aktif per kelas</h3><canvas id="c2"></canvas></div><div class="box"><h3>Tes per guru</h3><canvas id="c3"></canvas></div><div class="box"><h3>Tes per jenis penilaian</h3><canvas id="c4"></canvas></div></div>
  <h3>Aktivitas terbaru</h3>${tbl(RH.slice(0,7),d.terbaru,{id:'dash'})}`;
  $('#view').onclick=e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go);};
  chart('c1','line',d.harian);chart('c2','bar',d.perKelas);chart('c3','bar',d.perGuru);chart('c4','bar',d.perJenis);},

async 'Nilai Guru'(){const view=$('#view');let tgl=today(),D,base={},ed={},rej=new Set(),kl='Semua',q='',inc=false,so=CFG.urut||'asal';
  const key=(s,p)=>s+'|'+p,val=(s,p)=>{const k=key(s,p);return k in ed?ed[k]:(base[k]??'');};
  const load=async()=>{D=await api('tes.batch',{TANGGAL:tgl});base={};ed={};rej=new Set();D.rows.forEach(r=>base[key(r.ID_SANTRI,r.ID_PENILAIAN)]=String(r.NILAI));};
  await load();
  if(!D.santri.length||!D.penilaian.length){view.innerHTML=hd('Nilai Guru')+'<div class="box empty">Belum ada santri aktif atau jenis penilaian aktif. Tambahkan dulu di menu Santri / Penilaian.</div>';return;}
  dirty=()=>Object.keys(ed).length>0;
  const bad=v=>{const n=Number(v);return v!==''&&(isNaN(n)||n<D.min||n>D.max);};
  const cnt=s=>D.penilaian.filter(p=>val(s.ID,p.ID)!=='').length,full=s=>cnt(s)===D.penilaian.length;
  view.innerHTML=hd('Nilai Guru','Isi semua komponen untuk setiap santri.'+(CFG.enter?' Tekan Enter untuk pindah ke kolom berikutnya.':''),`<label class="pill">Tanggal<input type="date" id="tg" value="${tgl}"></label>`)+
   `<div class="chips" id="kc"></div>
   <div class="chips"><span class="info">Nilai terendah <b>${D.min}</b></span><span class="info">Nilai tertinggi <b>${D.max}</b></span><span class="info">Isi angka ${D.min}–${D.max}; kosongkan kolom untuk menghapus nilai yang sudah tersimpan</span></div>
   <div class="prog"><div class="pr"><span>Santri yang semua komponennya sudah terisi</span><b id="pt"></b></div><div class="bar"><i id="pb"></i></div></div>
   <input id="q" class="srch" placeholder="Cari NIS atau nama…"><div class="row2"><label class="ck"><input type="checkbox" id="oi"> Hanya yang belum lengkap</label>
   <label class="ck sortsel">Urutkan <select id="so">${optv([['asal','Urutan data'],['nama','Nama A–Z'],['nis','NIS'],['kurang','Paling belum lengkap']],so)}</select></label><span class="sub" id="shown"></span></div>
   <div id="list"></div><div class="savebar" id="sb" hidden><span id="sc"></span><button class="s" id="rv">Batalkan</button><button id="sv">Simpan nilai</button></div>`;
  const card=(s,n)=>`<div class="sc" data-s="${esc(s.ID)}"><div class="sh"><span class="no">${n}</span><div><b>${esc(s.NAMA)}</b><small>${esc(s.NIS)} · ${esc(s.KELAS)}</small></div><span class="bd2${full(s)?' full':''}">${cnt(s)}/${D.penilaian.length}</span></div>
    <div class="g3">${D.penilaian.map(p=>{const v=val(s.ID,p.ID),k=key(s.ID,p.ID);return `<label class="in"><span>${esc(p.NAMA)}</span><input class="nv${k in ed?' chg':''}${bad(v)||rej.has(k)?' bad':''}" inputmode="decimal" autocomplete="off" data-s="${esc(s.ID)}" data-p="${esc(p.ID)}" value="${esc(v)}" placeholder="${D.min}–${D.max}"></label>`;}).join('')}</div></div>`;
  const prog=()=>{const done=D.santri.filter(full).length,n=Object.keys(ed).length;$('#pt').textContent=done+' / '+D.santri.length;$('#pb').style.width=(done/D.santri.length*100)+'%';
    $('#sb').hidden=!n;$('#sc').textContent=n+' perubahan belum disimpan';};
  const draw=()=>{const c={};D.santri.forEach(s=>c[s.KELAS]=(c[s.KELAS]||0)+1);
    const ks=[...KELAS.filter(k=>c[k]),...Object.keys(c).filter(k=>!KELAS.includes(k))];
    $('#kc').innerHTML=[['Semua',D.santri.length,'Semua kelas'],...ks.map(k=>[k,c[k],k])].map(([k,n,t])=>`<button class="chip${k===kl?' on':''}" data-k="${esc(k)}"><b>${esc(t)}</b><small>${n} santri</small></button>`).join('');
    const v=D.santri.filter(s=>(kl==='Semua'||s.KELAS===kl)&&(!q||(s.NAMA+' '+s.NIS).toLowerCase().includes(q))&&(!inc||!full(s)));
    const cmp={nama:(a,b)=>String(a.NAMA).localeCompare(String(b.NAMA),'id'),nis:(a,b)=>String(a.NIS).localeCompare(String(b.NIS),'id',{numeric:true}),
      kurang:(a,b)=>cnt(a)-cnt(b)||String(a.NAMA).localeCompare(String(b.NAMA),'id')}[so];if(cmp)v.sort(cmp);
    $('#shown').textContent=v.length+' santri ditampilkan';
    $('#list').innerHTML=v.map((s,i)=>card(s,i+1)).join('')||'<div class="box empty">Tidak ada santri yang cocok.</div>';prog();};
  draw();
  $('#kc').onclick=e=>{const b=e.target.closest('[data-k]');if(b){kl=b.dataset.k;draw();}};
  $('#q').oninput=e=>{q=e.target.value.trim().toLowerCase();draw();};
  $('#oi').onchange=e=>{inc=e.target.checked;draw();};
  $('#so').onchange=e=>{so=e.target.value;setC({urut:so});draw();};
  $('#tg').onchange=async e=>{if(!e.target.value){e.target.value=tgl;return;}
    if(dirty()&&!confirm('Perubahan pada tanggal ini belum disimpan. Ganti tanggal?')){e.target.value=tgl;return;}
    tgl=e.target.value;try{await load();draw();}catch(x){toast(x.message,1);}};
  view.oninput=e=>{const i=e.target.closest('input.nv');if(!i)return;let v=i.value.replace(',','.').replace(/[^0-9.]/g,'');if(v!==i.value)i.value=v;
    const k=key(i.dataset.s,i.dataset.p);rej.delete(k);if(v===(base[k]??''))delete ed[k];else ed[k]=v;
    i.classList.toggle('chg',k in ed);i.classList.toggle('bad',bad(v));
    const sc=i.closest('.sc'),s=D.santri.find(x=>x.ID===i.dataset.s),bd=sc.querySelector('.bd2');bd.textContent=cnt(s)+'/'+D.penilaian.length;bd.classList.toggle('full',full(s));prog();};
  view.onfocusin=e=>{if(e.target.matches('input.nv'))e.target.select();};
  view.onkeydown=e=>{if(!CFG.enter||e.key!=='Enter'||!e.target.matches('input.nv'))return;e.preventDefault();
    const a=$$('#list input.nv'),j=a.indexOf(e.target),n=a[j+1];if(n)n.focus();else e.target.blur();};
  $('#rv').onclick=()=>{if(!confirm('Batalkan semua perubahan yang belum disimpan?'))return;ed={};rej=new Set();draw();};
  $('#sv').onclick=async e=>{const b=e.target,items=[];let nb=0;
    Object.keys(ed).forEach(k=>{const[s,p]=k.split('|'),v=ed[k];if(bad(v))nb++;items.push({ID_SANTRI:s,ID_PENILAIAN:p,NILAI:v===''?'':Number(v)});});
    if(nb){toast(nb+' nilai di luar rentang '+D.min+'–'+D.max,1);return;}
    b.disabled=true;
    try{let rj=[];for(let i=0;i<items.length;i+=500){const r=await api('tes.saveBatch',{TANGGAL:tgl,items:items.slice(i,i+500)});rj=rj.concat(r.rejected||[]);}
      rej=new Set(rj.map(r=>key(r.ID_SANTRI,r.ID_PENILAIAN)));
      items.forEach(it=>{const k=key(it.ID_SANTRI,it.ID_PENILAIAN);if(rej.has(k))return;if(it.NILAI==='')delete base[k];else base[k]=String(it.NILAI);delete ed[k];});
      draw();rj.length?toast((items.length-rj.length)+' tersimpan, '+rj.length+' ditolak: '+rj[0].error,1):toast('Nilai tersimpan');}
    catch(x){toast(x.message,1);}b.disabled=false;};},

async Santri(){const l=await api('santri.list'),adm=S.user.role==='ADMIN',pick=new Set();let q='',kf='',sf='Aktif',lim=CFG.perHal;
  $('#view').innerHTML=hd('Santri',adm?'Kelola data santri, impor massal, dan naik kelas.':'Daftar santri.',`<div class="tools noprint"><button class="s" id="ex">Ekspor CSV</button>${adm?'<button class="s" id="tp">Template impor</button>':''}<button class="s" id="pr">Cetak</button></div>`)+(adm?
  `<details class="box noprint" id="sd"><summary>Tambah atau ubah santri</summary><form class="f" id="sf"><input type="hidden" name="ID">${fld('NIS','<input name="NIS" required>')}${fld('Nama lengkap','<input name="NAMA" required>')}${fld('Jenis kelamin',sel('JK',['Putra','Putri']))}${fld('Kelas',sel('KELAS',KELAS))}${fld('Status',sel('STATUS',['Aktif','Nonaktif','Lulus']))}<button>Simpan santri</button><button type="button" class="s" id="sr" hidden>Batal ubah</button></form></details>
  <details class="box noprint"><summary>Impor dari CSV</summary><div class="f"><p class="sub full">Kolom: NIS, NAMA, JK (Putra/Putri), KELAS. Baris pertama boleh judul kolom; pemisah koma, titik koma, atau tab.</p>${fld('File CSV','<input type="file" id="fi" accept=".csv,.txt">')}<div class="fld full"><span>Atau tempel data</span><textarea id="ta" rows="5" placeholder="NIS;Nama;JK;Kelas"></textarea></div><button id="imp">Impor</button><div class="full res" id="ir"></div></div></details>`:'')+
  `<div class="filters noprint"><input class="q" id="q" placeholder="Cari nama atau NIS"><select id="kf"><option value="">Semua kelas</option>${opt(KELAS)}</select><select id="sf2">${opt(['Semua','Aktif','Nonaktif','Lulus'],'Aktif')}</select></div>`+
  (adm?`<div class="bulk noprint"><button class="s sm" id="nk" disabled>Naikkan kelas terpilih</button><span id="pc">0 dipilih</span></div>`:'')+`<div id="tb"></div>`;
  const rows=()=>l.filter(s=>(!kf||s.KELAS===kf)&&(sf==='Semua'||s.STATUS===sf)&&(s.NAMA+' '+s.NIS).toLowerCase().includes(q));
  const upc=()=>{if(!adm)return;$('#pc').textContent=pick.size+' dipilih';$('#nk').disabled=!pick.size;};
  const draw=()=>{const r=rows(),v=r.slice(0,lim);$('#tb').innerHTML=tbl([['NIS','NIS'],['Nama','NAMA'],['JK','JK'],['Kelas','KELAS'],['Status',x=>stB(x.STATUS)]],v,
    adm?{id:'san',chk:x=>`<input type="checkbox" data-ck="${esc(x.ID)}"${pick.has(x.ID)?' checked':''} aria-label="Pilih ${esc(x.NAMA)}">`,act:{h:'Aksi',f:o=>`<button class="s sm" data-edit="${esc(o.ID)}">Ubah</button>`}}:{id:'san'})+more(r.length,v.length)+`<p class="sub">${r.length} santri</p>`;upc();applySort();};
  draw();const bd=(id,f)=>{$(id).oninput=$(id).onchange=e=>{f(e.target.value);lim=CFG.perHal;draw();};};
  bd('#q',v=>q=v.toLowerCase());bd('#kf',v=>kf=v);bd('#sf2',v=>sf=v);
  $('#pr').onclick=()=>print();
  $('#ex').onclick=()=>csv('santri-'+today(),['NIS','NAMA','JK','KELAS','STATUS'],rows().map(s=>[s.NIS,s.NAMA,s.JK,s.KELAS,s.STATUS]));
  $('#tb').addEventListener('click',e=>{if(e.target.id==='more'){lim+=CFG.perHal;draw();}});
  if(!adm)return;
  $('#tp').onclick=()=>csv('template-impor-santri',['NIS','NAMA','JK','KELAS'],[['1001','Contoh Nama','Putra',KELAS[0]]]);
  $('#tb').onclick=e=>{const id=e.target.dataset.edit;if(!id)return;const s=l.find(x=>x.ID===id),f=$('#sf');
    ['ID','NIS','NAMA','JK','KELAS','STATUS'].forEach(k=>f.elements[k].value=s[k]);$('#sr').hidden=false;$('#sd').open=true;f.scrollIntoView({behavior:'smooth'});};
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
  `<div class="box"><form class="f" id="pf"><input type="hidden" name="ID">${fld('Nama penilaian','<input name="NAMA" required>')}${fld('KKM','<input name="KKM" type="number" min="0" max="100" required>')}${fld('Bobot','<input name="BOBOT" type="number" step="0.1" min="0.1" value="1">')}${fld('Urutan','<input name="URUTAN" type="number" placeholder="Kosong = terakhir">')}${fld('Status',sel('AKTIF',['true','false']).replace('<option>true','<option value="true">Aktif').replace('<option>false','<option value="false">Nonaktif'))}<button>Simpan penilaian</button><button type="button" class="s" id="pr" hidden>Batal ubah</button></form></div>`+
  tbl([['Nama','NAMA'],['KKM','KKM','num'],['Bobot','BOBOT','num'],['Status',o=>stB(o.AKTIF===true||String(o.AKTIF).toUpperCase()==='TRUE'?'Aktif':'Nonaktif')],['Urutan','URUTAN','num']],l,{id:'pn',act:{h:'Aksi',f:o=>`<button class="s sm" data-e="${esc(o.ID)}">Ubah</button>`}});
  $('#view').onclick=e=>{const id=e.target.dataset.e;if(!id)return;const p=l.find(x=>x.ID===id),f=$('#pf');
    ['ID','NAMA','KKM','BOBOT','URUTAN'].forEach(k=>f.elements[k].value=p[k]??'');f.elements.AKTIF.value=(p.AKTIF===true||String(p.AKTIF).toUpperCase()==='TRUE')?'true':'false';$('#pr').hidden=false;f.scrollIntoView({behavior:'smooth'});};
  $('#pr').onclick=re;
  $('#pf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('penilaian.save',Object.fromEntries(new FormData(e.target)));toast('Penilaian tersimpan');re();}catch(x){toast(x.message,1);b.disabled=false;}};},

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
  const draw=()=>{const rs=calc(),np=R.penilaian.length,H=['#','NIS','Nama','Kelas',...R.penilaian.map(p=>esc(p.NAMA)),'Rata-rata','Predikat'];
    $('#rk').innerHTML=`<div class="box" data-sid="rk"><table><tr>${H.map((h,i)=>`<th data-sc="${i}" title="Klik untuk mengurutkan">${h}</th>`).join('')}</tr>`+
    (rs.length?rs.map(r=>`<tr><td>${r.rank}</td><td>${esc(r.s.NIS)}</td><td>${esc(r.s.NAMA)}</td><td>${esc(r.s.KELAS)}</td>${r.v.map((x,i)=>`<td class="num${x!==null&&x<Number(R.penilaian[i].KKM)?' low':''}">${fmt(x)}</td>`).join('')}<td class="num"><b>${fmt(r.avg)}</b></td><td>${pred(r.avg)}</td></tr>`).join(''):`<tr><td colspan="${6+np}" class="empty">Tidak ada santri yang cocok</td></tr>`)+`</table></div><p class="sub">Angka merah berarti rata-rata komponen di bawah KKM. Predikat: A ≥ ${CFG.pA}, B ≥ ${CFG.pB}, C ≥ ${CFG.pC}, D di bawahnya.</p>`;applySort();};
  draw();$('#kl').onchange=e=>{kl=e.target.value;draw();};$('#st').onchange=e=>{st=e.target.value;draw();};$('#da').onchange=e=>{a=e.target.value;draw();};$('#db').onchange=e=>{b=e.target.value;draw();};
  $('#pr').onclick=()=>print();
  $('#ex').onclick=()=>csv('rekap-nilai-'+today(),['Peringkat','NIS','Nama','Kelas',...R.penilaian.map(p=>p.NAMA),'Rata-rata','Predikat'],calc().map(r=>[r.rank,r.s.NIS,r.s.NAMA,r.s.KELAS,...r.v.map(fmt),fmt(r.avg),pred(r.avg)]));},

async Rapor(){const R=await api('tes.rekap');let kl=KELAS.find(k=>R.santri.some(s=>s.KELAS===k&&s.STATUS==='Aktif'))||'Semua',sid='',a='',b='',cw=CFG.catatanRapor;
  const sant=()=>R.santri.filter(s=>s.STATUS==='Aktif'&&(kl==='Semua'||s.KELAS===kl)).sort((x,y)=>KELAS.indexOf(x.KELAS)-KELAS.indexOf(y.KELAS)||String(x.NAMA).localeCompare(String(y.NAMA),'id'));
  $('#view').innerHTML=hd('Rapor','Pilih kelas atau satu santri, lalu cetak. Identitas lembaga dan tanda tangan diatur di Pengaturan › Identitas.',`<div class="tools noprint"><button id="pr">Cetak rapor</button></div>`)+
  `<div class="filters noprint"><select id="kl"><option>Semua</option>${opt(KELAS,kl)}</select><select id="ss"></select><input type="date" id="da" aria-label="Dari tanggal"><input type="date" id="db" aria-label="Sampai tanggal"></div>
   <div class="fld noprint" style="margin-bottom:14px"><span>Catatan untuk rapor (opsional, berlaku untuk semua rapor yang tampil)</span><textarea id="cw" rows="2" placeholder="Contoh: Tingkatkan terus semangat belajar dan muraja'ah di rumah.">${esc(cw)}</textarea></div>
   ${CFG.kepala?'':'<div class="note noprint">Nama kepala/pengasuh belum diisi, sehingga kolom tanda tangan kosong. Isi di Pengaturan › Identitas.</div>'}<p class="sub noprint" id="rc"></p><div id="rp"></div>`;
  const fillSs=()=>{const l=sant();if(sid&&!l.some(s=>s.ID===sid))sid='';$('#ss').innerHTML=`<option value="">Semua santri (${l.length})</option>`+l.map(s=>`<option value="${esc(s.ID)}"${s.ID===sid?' selected':''}>${esc(s.NAMA)} (${esc(s.NIS)})</option>`).join('');};
  const rapor=(r,n)=>{const s=r.s,per=a||b?(a?dmy(a):'awal')+' s.d. '+(b?dmy(b):'sekarang'):'Seluruh periode';
    const rows=R.penilaian.map((p,i)=>{const x=r.v[i],k=Number(p.KKM);return `<tr><td>${i+1}</td><td>${esc(p.NAMA)}</td><td class="num">${esc(p.BOBOT||1)}</td><td class="num">${esc(p.KKM)}</td><td class="num">${fmt(x)}</td><td>${pred(x)}</td><td>${x===null?'Belum dinilai':x>=k?'Tuntas':'Belum tuntas'}</td></tr>`;}).join('');
    return `<article class="rapor"><div class="rh">${CFG.logo?`<img src="${esc(CFG.logo)}" alt="">`:''}<div><b>${esc(CFG.lembaga)}</b>${CFG.alamat||CFG.telp?`<span>${esc(CFG.alamat)}${CFG.telp?' · Telp. '+esc(CFG.telp):''}</span>`:''}</div></div>
    <h3 class="rt">Laporan Hasil Penilaian Santri</h3>
    <table class="ri"><tr><td>Nama</td><td>: <b>${esc(s.NAMA)}</b></td><td>Kelas</td><td>: ${esc(s.KELAS)}</td></tr><tr><td>NIS</td><td>: ${esc(s.NIS)}</td><td>Tahun ajaran</td><td>: ${esc(CFG.tahun||'-')} ${esc(CFG.semester)}</td></tr><tr><td>Jenis kelamin</td><td>: ${esc(s.JK)}</td><td>Periode</td><td>: ${esc(per)}</td></tr></table>
    <table class="rn"><tr><th>No</th><th>Komponen penilaian</th><th>Bobot</th><th>KKM</th><th>Nilai</th><th>Predikat</th><th>Keterangan</th></tr>${rows}
    <tr class="tot"><td colspan="4">Rata-rata berbobot</td><td class="num"><b>${fmt(r.avg)}</b></td><td><b>${pred(r.avg)}</b></td><td>${r.avg===null?'-':PRED[pred(r.avg)]}</td></tr></table>
    <p class="rk">Peringkat di kelas: <b>${r.rank||'-'}</b> dari ${n} santri aktif</p>
    <p class="rpr">Predikat: A ≥ ${CFG.pA} (${PRED.A}), B ≥ ${CFG.pB} (${PRED.B}), C ≥ ${CFG.pC} (${PRED.C}), D di bawah ${CFG.pC} (${PRED.D}).</p>
    ${cw?`<div class="rcw"><b>Catatan</b><p>${esc(cw)}</p></div>`:''}
    <div class="rs"><div><p>Mengetahui,<br>Wali santri</p><div class="gap"></div><p>(............................)</p></div><div><p>${esc(CFG.kota)}, ${tglPanjang()}<br>${esc(CFG.jabatan)}</p><div class="gap">${CFG.ttd?`<img src="${esc(CFG.ttd)}" alt="Tanda tangan">`:''}</div><p><b><u>${esc(CFG.kepala||'............................')}</u></b></p></div></div></article>`;};
  const draw=()=>{const l=sant().filter(s=>!sid||s.ID===sid),cache={};
    $('#rc').textContent=l.length+' rapor siap dicetak';
    $('#rp').innerHTML=l.map(s=>{const rs=cache[s.KELAS]||(cache[s.KELAS]=hitung(R,{kl:s.KELAS,a,b,st:'Aktif'})),r=rs.find(x=>x.s.ID===s.ID);return r?rapor(r,rs.length):'';}).join('')||'<div class="box empty">Tidak ada santri aktif yang cocok.</div>';};
  fillSs();draw();
  $('#kl').onchange=e=>{kl=e.target.value;sid='';fillSs();draw();};$('#ss').onchange=e=>{sid=e.target.value;draw();};
  $('#da').onchange=e=>{a=e.target.value;draw();};$('#db').onchange=e=>{b=e.target.value;draw();};$('#cw').oninput=e=>{cw=e.target.value;draw();};
  $('#pr').onclick=()=>print();},

async Pengguna(){const l=await api('user.list');
  $('#view').innerHTML=hd('Pengguna','Akun admin, guru, dan santri.')+
  `<div class="box"><form class="f" id="uf">${fld('Username (NIS untuk santri)','<input name="USERNAME" required>')}${fld('Nama','<input name="NAMA" required>')}${fld('Password','<input name="PASSWORD" type="password" placeholder="Min 6; kosongkan jika tidak diubah" autocomplete="new-password">')}${fld('Role',sel('ROLE',['GURU','ADMIN','SANTRI']))}${fld('Status',sel('STATUS',['Aktif','Nonaktif']))}<div id="rf" hidden>${fld('ID santri (opsional)','<input name="REF_ID" placeholder="Kosong = otomatis dari NIS">')}</div><button>Simpan pengguna</button><button type="button" class="s" id="ur" hidden>Batal ubah</button></form></div>`+
  tbl([['Username','USERNAME'],['Nama','NAMA'],['Role','ROLE'],['Status',r=>stB(r.STATUS)]],l,{id:'usr',act:{h:'Aksi',f:o=>`<button class="s sm" data-u="${esc(o.USERNAME)}">Ubah</button>`}});
  const f=$('#uf'),rf=()=>$('#rf').hidden=f.elements.ROLE.value!=='SANTRI';f.elements.ROLE.onchange=rf;
  $('#view').onclick=e=>{const un=e.target.dataset.u;if(!un)return;const u=l.find(x=>String(x.USERNAME)===un);
    ['USERNAME','NAMA','ROLE','STATUS','REF_ID'].forEach(k=>f.elements[k].value=u[k]||'');f.elements.PASSWORD.value='';f.elements.USERNAME.readOnly=true;rf();$('#ur').hidden=false;f.scrollIntoView({behavior:'smooth'});};
  $('#ur').onclick=re;
  f.onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('user.save',Object.fromEntries(new FormData(f)));toast('Pengguna tersimpan');re();}catch(x){toast(x.message,1);b.disabled=false;}};},

async Pengaturan(){const adm=S.user.role==='ADMIN',view=$('#view'),fd=f=>Object.fromEntries(new FormData(f));
  const c=adm?await api('pengaturan.get'):{};
  const T=adm?['Identitas','Penilaian','Tampilan','Keamanan','Data','Log','Tentang']:['Tampilan','Keamanan','Tentang'];let tab=T[0],LG=[];
  view.innerHTML=hd('Pengaturan',adm?'Identitas lembaga, penilaian, tampilan, keamanan, data, dan informasi aplikasi.':'Tampilan, keamanan sesi, dan informasi aplikasi.')+`<div class="chips" id="tabs"></div><div id="pg"></div>`;
  const dev='<p class="sub">Disimpan di perangkat ini (browser), tidak ikut tersimpan di server. Gunakan Ekspor di tab Data untuk memindahkan ke perangkat lain.</p>';
  const P={
  Identitas(){const f=CFG;$('#pg').innerHTML=`<div class="box"><h3>Identitas lembaga</h3>${dev}<form class="f" id="idf" style="margin-top:12px">${fld('Nama lembaga',`<input name="lembaga" value="${esc(f.lembaga)}" required>`)}${fld('Alamat',`<input name="alamat" value="${esc(f.alamat)}">`)}${fld('Telepon',`<input name="telp" value="${esc(f.telp)}">`)}${fld('Kota (untuk tanda tangan)',`<input name="kota" value="${esc(f.kota)}">`)}${fld('Tahun ajaran',`<input name="tahun" value="${esc(f.tahun)}" placeholder="2026/2027">`)}${fld('Semester',sel('semester',['Ganjil','Genap'],f.semester))}${fld('Nama kepala / pengasuh',`<input name="kepala" value="${esc(f.kepala)}">`)}${fld('Jabatan',`<input name="jabatan" value="${esc(f.jabatan)}">`)}
    ${fld('Catatan bawaan rapor','<textarea name="catatanRapor" rows="2"></textarea>','full')}<button>Simpan identitas</button></form></div>
    <div class="box"><h3>Logo dan tanda tangan</h3><p class="sub">Dipakai pada kop dan tanda tangan rapor. Gambar otomatis diperkecil.</p><div class="f" style="margin-top:12px"><div class="fld"><span>Logo</span><div class="prv">${f.logo?`<img src="${esc(f.logo)}" alt="Logo">`:'<small>Belum ada logo</small>'}</div><input type="file" id="lg" accept="image/*">${f.logo?'<button class="s sm" id="lgx" type="button">Hapus logo</button>':''}</div>
    <div class="fld"><span>Tanda tangan (latar transparan lebih baik)</span><div class="prv">${f.ttd?`<img src="${esc(f.ttd)}" alt="Tanda tangan">`:'<small>Belum ada tanda tangan</small>'}</div><input type="file" id="tt" accept="image/*">${f.ttd?'<button class="s sm" id="ttx" type="button">Hapus tanda tangan</button>':''}</div></div></div>`;
    const fm=$('#idf');fm.elements.catatanRapor.value=f.catatanRapor;
    fm.onsubmit=e=>{e.preventDefault();setC(fd(fm));toast('Identitas tersimpan');};
    const up=(id,k,mx)=>{$(id).onchange=async e=>{const file=e.target.files[0];if(!file)return;try{setC({...fd(fm),[k]:await imgData(file,mx)});toast('Gambar tersimpan');P.Identitas();}catch(x){toast(x.message,1);}};};
    up('#lg','logo',200);up('#tt','ttd',320);
    [['#lgx','logo'],['#ttx','ttd']].forEach(([id,k])=>{const n=$(id);if(n)n.onclick=()=>{setC({...fd(fm),[k]:''});P.Identitas();};});},

  Penilaian(){$('#pg').innerHTML=`<div class="box"><h3>Batas nilai</h3><p class="sub">Berlaku untuk seluruh guru agar penilaian seimbang. Nilai di luar rentang ini ditolak. Disimpan di server.</p><form class="f" id="cf" style="margin-top:12px">${fld('Nilai terendah',`<input name="NILAI_MIN" type="number" min="0" max="100" step="any" value="${esc(c.NILAI_MIN)}" required>`)}${fld('Nilai tertinggi',`<input name="NILAI_MAX" type="number" min="0" max="100" step="any" value="${esc(c.NILAI_MAX)}" required>`)}<button>Simpan batas nilai</button></form></div>
    <div class="box"><h3>Predikat dan tampilan angka</h3>${dev}<form class="f" id="pf2" style="margin-top:12px">${fld('Predikat A mulai dari',`<input name="pA" type="number" min="0" max="100" step="any" value="${CFG.pA}" required>`)}${fld('Predikat B mulai dari',`<input name="pB" type="number" min="0" max="100" step="any" value="${CFG.pB}" required>`)}${fld('Predikat C mulai dari',`<input name="pC" type="number" min="0" max="100" step="any" value="${CFG.pC}" required>`)}${fld('Angka di belakang koma',selv('desimal',[[0,'0 (85)'],[1,'1 (85.0)'],[2,'2 (85.00)']],CFG.desimal))}<button>Simpan predikat</button></form><p class="sub" style="margin-top:10px">Predikat dipakai di Rekap dan Rapor. D berlaku di bawah batas C.</p></div>
    <div class="box"><h3>Komponen dan kelas</h3><p class="sub">KKM, bobot, dan urutan komponen diatur di menu Penilaian.</p><p style="margin:12px 0"><button class="s" id="gp">Buka menu Penilaian</button></p><p class="sub">Urutan naik kelas (diatur di server): ${KELAS.map(esc).join(' → ')} → Lulus</p></div>`;
    $('#cf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
      try{await api('pengaturan.save',fd(e.target));toast('Batas nilai tersimpan');}catch(x){toast(x.message,1);}b.disabled=false;};
    $('#pf2').onsubmit=e=>{e.preventDefault();const v=fd(e.target),A=+v.pA,B=+v.pB,C=+v.pC;if(!(A>B&&B>C)){toast('Batas harus menurun: A > B > C',1);return;}setC({pA:A,pB:B,pC:C,desimal:+v.desimal});toast('Predikat tersimpan');};
    $('#gp').onclick=()=>go('Penilaian');},

  Tampilan(){$('#pg').innerHTML=`<div class="box"><h3>Tampilan dan perilaku</h3>${dev}<p class="sub">Perubahan langsung diterapkan.</p><form class="f" id="tf" style="margin-top:12px">${fld('Tema',selv('tema',[['light','Terang'],['dark','Gelap']],document.documentElement.dataset.theme))}${fld('Ukuran huruf',selv('font',[[90,'Kecil'],[100,'Normal'],[110,'Besar'],[120,'Sangat besar']],CFG.font))}${fld('Baris per halaman tabel',selv('perHal',[[50,'50'],[100,'100'],[200,'200'],[500,'500']],CFG.perHal))}${fld('Urutan bawaan di Nilai Guru',selv('urut',[['asal','Urutan data'],['nama','Nama A–Z'],['nis','NIS'],['kurang','Paling belum lengkap']],CFG.urut))}
    <label class="ck full"><input type="checkbox" name="padat"${CFG.padat?' checked':''}> Tabel dan kartu lebih rapat</label><label class="ck full"><input type="checkbox" name="enter"${CFG.enter?' checked':''}> Enter memindahkan ke kolom nilai berikutnya</label><label class="ck full"><input type="checkbox" name="konfirm"${CFG.konfirm?' checked':''}> Tanya dulu bila ada perubahan belum disimpan</label></form></div>`;
    const f=$('#tf');f.onchange=()=>{const e=f.elements;setTheme(e.tema.value);setC({font:+e.font.value,perHal:+e.perHal.value,urut:e.urut.value,padat:e.padat.checked,enter:e.enter.checked,konfirm:e.konfirm.checked});toast('Tampilan diperbarui');};},

  Keamanan(){$('#pg').innerHTML=`<div class="box"><h3>Sesi</h3><p class="sub">Masuk sebagai <b>${esc(S.user.nama)}</b> (${esc(S.user.role)}). Sesi berakhir saat tab ditutup.</p>${dev}<form class="f" id="sf3" style="margin-top:12px">${fld('Keluar otomatis bila tidak aktif',selv('idle',[[0,'Nonaktif'],[5,'5 menit'],[15,'15 menit'],[30,'30 menit'],[60,'60 menit']],CFG.idle))}</form><p class="sub" style="margin-top:8px">Nilai yang belum disimpan akan hilang saat keluar otomatis.</p><p style="margin-top:12px"><button class="ghost" id="lo2">Keluar sekarang</button></p></div>`+
    (adm?`<div class="box"><h3>Ganti password saya</h3><form class="f" id="pw2" style="margin-top:12px">${fld('Password baru','<input name="p1" type="password" minlength="6" required autocomplete="new-password">')}${fld('Ulangi password baru','<input name="p2" type="password" minlength="6" required autocomplete="new-password">')}<button>Ganti password</button></form><p class="sub" style="margin-top:10px">Untuk akun lain, gunakan menu Pengguna.</p></div>`:`<div class="box"><h3>Password</h3><p class="sub">Untuk mengganti password, hubungi admin.</p></div>`);
    $('#sf3').onchange=e=>{setC({idle:+e.target.value});toast(CFG.idle?'Keluar otomatis '+CFG.idle+' menit':'Keluar otomatis dimatikan');};
    $('#lo2').onclick=logout;
    if(adm)$('#pw2').onsubmit=async e=>{e.preventDefault();const v=fd(e.target),b=e.target.querySelector('button');if(v.p1!==v.p2){toast('Password tidak sama',1);return;}if(v.p1.length<6){toast('Password minimal 6 karakter',1);return;}b.disabled=true;
      try{const l=await api('user.list'),me=l.find(u=>String(u.USERNAME)===String(S.user.username||S.user.USERNAME||''))||l.find(u=>u.NAMA===S.user.nama&&u.ROLE===S.user.role);
        if(!me)throw new Error('Akun tidak ditemukan. Ubah lewat menu Pengguna.');
        await api('user.save',{USERNAME:me.USERNAME,NAMA:me.NAMA,ROLE:me.ROLE,STATUS:me.STATUS,REF_ID:me.REF_ID||'',PASSWORD:v.p1});e.target.reset();toast('Password diganti');}
      catch(x){toast(x.message,1);}b.disabled=false;};},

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
    $('#pg').querySelector('.gd').innerHTML=(({ADMIN:['Isi identitas lembaga di Pengaturan › Identitas, lalu atur komponen dan KKM di menu Penilaian.','Tambah santri satu per satu atau impor CSV; naikkan kelas massal di menu Santri.','Guru mengisi nilai di Nilai Guru. Hasil baru tampil ke santri setelah dipublikasikan di Riwayat.','Gunakan Rekap untuk peringkat dan Rapor untuk mencetak per santri atau per kelas.','Buat cadangan rutin di Pengaturan › Data.'],
      GURU:['Buka Nilai Guru, pilih tanggal dan kelas, lalu isi nilai. Enter pindah ke kolom berikutnya.','Tekan Simpan nilai di bilah bawah sebelum pindah halaman.','Lihat peringkat di Rekap dan cetak laporan di Rapor.'],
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
