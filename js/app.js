const API_URL='https://script.google.com/macros/s/AKfycbzeGHvBH-JMBWhfatok7F1NHXmjbofjA-R2slDIc_8ASuOoBL-eeHmYbkNiQfI5LJKNOA/exec';
const KELAS=['Pegon Bacaan','Lambatan','Cepatan','Pra-Saringan','Saringan']; // urut naik kelas, sama dengan Code.gs
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let S=null;try{S=JSON.parse(sessionStorage.getItem('pbm')||'null');}catch(e){}
let charts=[],tt,dirty=null,cur='';

// ---------- util ----------
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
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
const csv=(name,head,rows)=>{const q=v=>{v=String(v??'');if(/^[=+\-@]/.test(v)&&isNaN(Number(v)))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
  const t='\ufeff'+[head,...rows].map(r=>r.map(q).join(',')).join('\r\n'),a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
const parseCsv=t=>{const L=t.replace(/^\ufeff/,'').split(/\r?\n/).filter(x=>x.trim());if(!L.length)return[];
  const dl=[',',';','\t'].sort((x,y)=>L[0].split(y).length-L[0].split(x).length)[0],sp=l=>l.split(dl).map(x=>x.trim().replace(/^"|"$/g,''));
  let h=sp(L[0]).map(x=>x.toUpperCase());const hh=h.includes('NIS')&&h.includes('NAMA');if(!hh)h=['NIS','NAMA','JK','KELAS'];
  return L.slice(hh?1:0).map(l=>{const c=sp(l);return Object.fromEntries(h.map((k,i)=>[k,c[i]||'']));});};

// ---------- tema ----------
const IC={dash:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
check:'<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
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
addEventListener('online',net);addEventListener('offline',net);net();

// ---------- login & navigasi ----------
$('#lf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{const r=await post({action:'login',data:{username:$('#un').value,password:$('#pw').value}});
    if(!r.ok)throw new Error(r.error);S=r.data;sessionStorage.setItem('pbm',JSON.stringify(S));start();}
  catch(x){toast(x.message,1);}finally{b.disabled=false;}};
const GROUPS=['Utama','Data','Penilaian','Laporan','Sistem'];
const MENU=[['Dashboard','dash','Utama',['ADMIN']],['Santri','users','Data',['ADMIN','GURU']],['Penilaian','check','Data',['ADMIN']],['Pengguna','key','Data',['ADMIN']],
 ['Nilai Guru','user','Penilaian',['ADMIN','GURU']],['Riwayat','list','Penilaian',['ADMIN','GURU','SANTRI']],['Rekap','chart','Laporan',['ADMIN','GURU']],['Pengaturan','set','Sistem',['ADMIN']]];
function start(){if(!S||!S.user)return logout();const r=S.user.role,items=MENU.filter(m=>m[3].includes(r));if(!items.length)return logout();
  $('#login').hidden=true;$('#app').hidden=false;$('#nm').textContent=S.user.nama;$('#rl').textContent=r;
  $('#nv').innerHTML=GROUPS.map(g=>{const a=items.filter(m=>m[2]===g);return a.length?`<div class="gl">${g}</div>`+a.map(m=>`<button data-m="${esc(m[0])}">${ic(m[1])}<span>${esc(m[0])}</span></button>`).join(''):'';}).join('');
  $('#nv').onclick=e=>{const b=e.target.closest('button[data-m]');if(b)go(b.dataset.m);};
  $('#lo').onclick=logout;$('#mb').onclick=()=>$('#side').classList.toggle('open');$('#scrim').onclick=()=>$('#side').classList.remove('open');
  go(items[0][0]);}
async function go(m){if(dirty&&dirty()&&!confirm('Ada perubahan yang belum disimpan. Pindah halaman?'))return;
  dirty=null;cur=m;charts.forEach(c=>c.destroy());charts=[];$('#side').classList.remove('open');$('#ttl').textContent=m;
  const v=$('#view');v.onclick=v.oninput=v.onchange=v.onkeydown=v.onfocusin=null;
  $$('#nv button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));v.innerHTML='<div class="load">Memuat…</div>';
  try{await V[m]();}catch(x){toast(x.message,1);v.innerHTML=`<div class="box">${esc(x.message)}</div>`;}}
const re=()=>{dirty=null;return go(cur);};

// ---------- komponen ----------
const hd=(t,s,x)=>`<div class="head"><div><h2>${t}</h2>${s?`<p class="sub">${s}</p>`:''}</div>${x||''}</div>`;
const fld=(l,h)=>`<label class="fld"><span>${l}</span>${h}</label>`;
const opt=(a,v)=>a.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
const sel=(n,a,v)=>`<select name="${n}">${opt(a,v)}</select>`;
const stB=s=>`<span class="bg ${s==='Lulus'||s==='Aktif'?'ok':s==='Belum Lulus'||s==='Nonaktif'?'no':''}">${esc(s)}</span>`;
const pubB=s=>`<span class="bg ${s==='Sudah Dipublikasikan'?'ok':'wn'}">${s==='Sudah Dipublikasikan'?'Terbit':'Draft'}</span>`;
const tbl=(cols,rows,o={})=>{o=o||{};const c=(r,k)=>typeof k==='function'?k(r):esc(r[k]),n=cols.length+(o.chk?1:0)+(o.act?1:0);
  return `<div class="box"><table><tr>${o.chk?`<th><input type="checkbox" data-all aria-label="Pilih semua"></th>`:''}${cols.map(x=>`<th>${x[0]}</th>`).join('')}${o.act?`<th>${o.act.h}</th>`:''}</tr>`+
  (rows.length?rows.map(r=>`<tr>${o.chk?`<td>${o.chk(r)}</td>`:''}${cols.map(x=>`<td class="${x[2]||''}">${c(r,x[1])}</td>`).join('')}${o.act?`<td>${o.act.f(r)}</td>`:''}</tr>`).join(''):`<tr><td colspan="${n}" class="empty">Belum ada data</td></tr>`)+`</table></div>`;};
const chart=(id,type,obj)=>{if(typeof Chart==='undefined'||!$('#'+id))return;const cs=getComputedStyle(document.documentElement),p=cs.getPropertyValue('--p').trim();
  Chart.defaults.color=cs.getPropertyValue('--mu').trim();Chart.defaults.font.family='Inter,system-ui,sans-serif';
  charts.push(new Chart($('#'+id),{type,data:{labels:Object.keys(obj),datasets:[{data:Object.values(obj),backgroundColor:p,borderColor:p,borderRadius:8,tension:.3}]},
  options:{plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{precision:0},grid:{color:cs.getPropertyValue('--line').trim()}},x:{grid:{display:false}}}}}));};
const RH=[['Tanggal','TANGGAL'],['Santri','NAMA_SANTRI'],['Kelas','KELAS'],['Guru','NAMA_GURU'],['Tes','NAMA_PENILAIAN'],['Nilai','NILAI','num'],['Status',r=>stB(r.STATUS)],['Catatan','CATATAN'],['Publikasi',r=>pubB(r.STATUS_PUBLIKASI)]];

// ---------- halaman ----------
const V={
async Dashboard(){const d=await api('dashboard');const c=(a,b)=>`<div class="card"><small>${a}</small><b>${b}</b></div>`;
  $('#view').innerHTML=hd('Dashboard','Ringkasan data santri dan penilaian.')+
  `<div class="cards">${c('Santri',d.santri)}${c('Putra',d.putra)}${c('Putri',d.putri)}${c('Aktif',d.aktif)}${c('Tes hari ini',d.hariIni)}${c('Total tes',d.tes)}${c('Rata-rata',Number(d.rata).toFixed(1))}${c('Kelulusan',d.tes?Math.round(d.lulus/d.tes*100)+'%':'0%')}</div>`+
  (d.belumPub?`<div class="note">${d.belumPub} hasil tes belum dipublikasikan ke santri. <button class="lnk" data-go="Riwayat">Buka Riwayat</button></div>`:'')+
  `<div class="grid2"><div class="box"><h3>Tes per hari (30 hari terakhir)</h3><canvas id="c1"></canvas></div><div class="box"><h3>Santri aktif per kelas</h3><canvas id="c2"></canvas></div><div class="box"><h3>Tes per guru</h3><canvas id="c3"></canvas></div><div class="box"><h3>Tes per jenis penilaian</h3><canvas id="c4"></canvas></div></div>
  <h3>Aktivitas terbaru</h3>${tbl(RH.slice(0,7),d.terbaru)}`;
  $('#view').onclick=e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go);};
  chart('c1','line',d.harian);chart('c2','bar',d.perKelas);chart('c3','bar',d.perGuru);chart('c4','bar',d.perJenis);},

async 'Nilai Guru'(){const view=$('#view');let tgl=today(),D,base={},ed={},rej=new Set(),kl='Semua',q='',inc=false;
  const key=(s,p)=>s+'|'+p,val=(s,p)=>{const k=key(s,p);return k in ed?ed[k]:(base[k]??'');};
  const load=async()=>{D=await api('tes.batch',{TANGGAL:tgl});base={};ed={};rej=new Set();D.rows.forEach(r=>base[key(r.ID_SANTRI,r.ID_PENILAIAN)]=String(r.NILAI));};
  await load();
  if(!D.santri.length||!D.penilaian.length){view.innerHTML=hd('Nilai Guru')+'<div class="box empty">Belum ada santri aktif atau jenis penilaian aktif. Tambahkan dulu di menu Santri / Penilaian.</div>';return;}
  dirty=()=>Object.keys(ed).length>0;
  const bad=v=>{const n=Number(v);return v!==''&&(isNaN(n)||n<D.min||n>D.max);};
  const cnt=s=>D.penilaian.filter(p=>val(s.ID,p.ID)!=='').length,full=s=>cnt(s)===D.penilaian.length;
  view.innerHTML=hd('Nilai Guru','Isi semua komponen untuk setiap santri. Tekan Enter untuk pindah ke kolom berikutnya.',`<label class="pill">Tanggal<input type="date" id="tg" value="${tgl}"></label>`)+
   `<div class="chips" id="kc"></div>
   <div class="chips"><span class="info">Nilai terendah <b>${D.min}</b></span><span class="info">Nilai tertinggi <b>${D.max}</b></span><span class="info">Isi angka ${D.min}–${D.max}; kosongkan kolom untuk menghapus nilai yang sudah tersimpan</span></div>
   <div class="prog"><div class="pr"><span>Santri yang semua komponennya sudah terisi</span><b id="pt"></b></div><div class="bar"><i id="pb"></i></div></div>
   <input id="q" class="srch" placeholder="Cari NIS atau nama…"><div class="row2"><label class="ck"><input type="checkbox" id="oi"> Hanya yang belum lengkap</label><span class="sub" id="shown"></span></div>
   <div id="list"></div><div class="savebar" id="sb" hidden><span id="sc"></span><button class="s" id="rv">Batalkan</button><button id="sv">Simpan nilai</button></div>`;
  const card=(s,n)=>`<div class="sc" data-s="${esc(s.ID)}"><div class="sh"><span class="no">${n}</span><div><b>${esc(s.NAMA)}</b><small>${esc(s.NIS)} · ${esc(s.KELAS)}</small></div><span class="bd2${full(s)?' full':''}">${cnt(s)}/${D.penilaian.length}</span></div>
    <div class="g3">${D.penilaian.map(p=>{const v=val(s.ID,p.ID),k=key(s.ID,p.ID);return `<label class="in"><span>${esc(p.NAMA)}</span><input class="nv${k in ed?' chg':''}${bad(v)||rej.has(k)?' bad':''}" inputmode="decimal" autocomplete="off" data-s="${esc(s.ID)}" data-p="${esc(p.ID)}" value="${esc(v)}" placeholder="${D.min}–${D.max}"></label>`;}).join('')}</div></div>`;
  const prog=()=>{const done=D.santri.filter(full).length,n=Object.keys(ed).length;$('#pt').textContent=done+' / '+D.santri.length;$('#pb').style.width=(done/D.santri.length*100)+'%';
    $('#sb').hidden=!n;$('#sc').textContent=n+' perubahan belum disimpan';};
  const draw=()=>{const c={};D.santri.forEach(s=>c[s.KELAS]=(c[s.KELAS]||0)+1);
    const ks=[...KELAS.filter(k=>c[k]),...Object.keys(c).filter(k=>!KELAS.includes(k))];
    $('#kc').innerHTML=[['Semua',D.santri.length,'Semua kelas'],...ks.map(k=>[k,c[k],k])].map(([k,n,t])=>`<button class="chip${k===kl?' on':''}" data-k="${esc(k)}"><b>${esc(t)}</b><small>${n} santri</small></button>`).join('');
    const v=D.santri.filter(s=>(kl==='Semua'||s.KELAS===kl)&&(!q||(s.NAMA+' '+s.NIS).toLowerCase().includes(q))&&(!inc||!full(s)));
    $('#shown').textContent=v.length+' santri ditampilkan';
    $('#list').innerHTML=v.map((s,i)=>card(s,i+1)).join('')||'<div class="box empty">Tidak ada santri yang cocok.</div>';prog();};
  draw();
  $('#kc').onclick=e=>{const b=e.target.closest('[data-k]');if(b){kl=b.dataset.k;draw();}};
  $('#q').oninput=e=>{q=e.target.value.trim().toLowerCase();draw();};
  $('#oi').onchange=e=>{inc=e.target.checked;draw();};
  $('#tg').onchange=async e=>{if(!e.target.value){e.target.value=tgl;return;}
    if(dirty()&&!confirm('Perubahan pada tanggal ini belum disimpan. Ganti tanggal?')){e.target.value=tgl;return;}
    tgl=e.target.value;try{await load();draw();}catch(x){toast(x.message,1);}};
  view.oninput=e=>{const i=e.target.closest('input.nv');if(!i)return;let v=i.value.replace(',','.').replace(/[^0-9.]/g,'');if(v!==i.value)i.value=v;
    const k=key(i.dataset.s,i.dataset.p);rej.delete(k);if(v===(base[k]??''))delete ed[k];else ed[k]=v;
    i.classList.toggle('chg',k in ed);i.classList.toggle('bad',bad(v));
    const sc=i.closest('.sc'),s=D.santri.find(x=>x.ID===i.dataset.s),bd=sc.querySelector('.bd2');bd.textContent=cnt(s)+'/'+D.penilaian.length;bd.classList.toggle('full',full(s));prog();};
  view.onfocusin=e=>{if(e.target.matches('input.nv'))e.target.select();};
  view.onkeydown=e=>{if(e.key!=='Enter'||!e.target.matches('input.nv'))return;e.preventDefault();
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

async Santri(){const l=await api('santri.list'),adm=S.user.role==='ADMIN',pick=new Set();let q='',kf='',sf='Aktif';
  $('#view').innerHTML=hd('Santri',adm?'Kelola data santri, impor massal, dan naik kelas.':'Daftar santri.')+(adm?
  `<details class="box" id="sd"><summary>Tambah atau ubah santri</summary><form class="f" id="sf"><input type="hidden" name="ID">${fld('NIS','<input name="NIS" required>')}${fld('Nama lengkap','<input name="NAMA" required>')}${fld('Jenis kelamin',sel('JK',['Putra','Putri']))}${fld('Kelas',sel('KELAS',KELAS))}${fld('Status',sel('STATUS',['Aktif','Nonaktif','Lulus']))}<button>Simpan santri</button><button type="button" class="s" id="sr" hidden>Batal ubah</button></form></details>
  <details class="box"><summary>Impor dari CSV</summary><div class="f"><p class="sub full">Kolom: NIS, NAMA, JK (Putra/Putri), KELAS. Baris pertama boleh judul kolom; pemisah koma, titik koma, atau tab.</p>${fld('File CSV','<input type="file" id="fi" accept=".csv,.txt">')}<div class="fld full"><span>Atau tempel data</span><textarea id="ta" rows="5" placeholder="NIS;Nama;JK;Kelas"></textarea></div><button id="imp">Impor</button><div class="full res" id="ir"></div></div></details>`:'')+
  `<div class="filters"><input class="q" id="q" placeholder="Cari nama atau NIS"><select id="kf"><option value="">Semua kelas</option>${opt(KELAS)}</select><select id="sf2">${opt(['Semua','Aktif','Nonaktif','Lulus'],'Aktif')}</select></div>`+
  (adm?`<div class="bulk"><button class="s sm" id="nk" disabled>Naikkan kelas terpilih</button><span id="pc">0 dipilih</span></div>`:'')+`<div id="tb"></div>`;
  const rows=()=>l.filter(s=>(!kf||s.KELAS===kf)&&(sf==='Semua'||s.STATUS===sf)&&(s.NAMA+' '+s.NIS).toLowerCase().includes(q));
  const upc=()=>{if(!adm)return;$('#pc').textContent=pick.size+' dipilih';$('#nk').disabled=!pick.size;};
  const draw=()=>{$('#tb').innerHTML=tbl([['NIS','NIS'],['Nama','NAMA'],['JK','JK'],['Kelas','KELAS'],['Status',r=>stB(r.STATUS)]],rows(),
    adm?{chk:r=>`<input type="checkbox" data-ck="${esc(r.ID)}"${pick.has(r.ID)?' checked':''} aria-label="Pilih ${esc(r.NAMA)}">`,act:{h:'Aksi',f:o=>`<button class="s sm" data-edit="${esc(o.ID)}">Ubah</button>`}}:null);upc();};
  draw();$('#q').oninput=e=>{q=e.target.value.toLowerCase();draw();};$('#kf').onchange=e=>{kf=e.target.value;draw();};$('#sf2').onchange=e=>{sf=e.target.value;draw();};
  if(!adm)return;
  $('#tb').onclick=e=>{const id=e.target.dataset.edit;if(!id)return;const s=l.find(x=>x.ID===id),f=$('#sf');
    ['ID','NIS','NAMA','JK','KELAS','STATUS'].forEach(k=>f.elements[k].value=s[k]);$('#sr').hidden=false;$('#sd').open=true;f.scrollIntoView({behavior:'smooth'});};
  $('#tb').onchange=e=>{const t=e.target;if(t.dataset.all!==undefined){rows().forEach(r=>t.checked?pick.add(r.ID):pick.delete(r.ID));draw();}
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
  tbl([['Nama','NAMA'],['KKM','KKM','num'],['Bobot','BOBOT','num'],['Status',o=>stB(o.AKTIF===true||String(o.AKTIF).toUpperCase()==='TRUE'?'Aktif':'Nonaktif')],['Urutan','URUTAN','num']],l,{act:{h:'Aksi',f:o=>`<button class="s sm" data-e="${esc(o.ID)}">Ubah</button>`}});
  $('#view').onclick=e=>{const id=e.target.dataset.e;if(!id)return;const p=l.find(x=>x.ID===id),f=$('#pf');
    ['ID','NAMA','KKM','BOBOT','URUTAN'].forEach(k=>f.elements[k].value=p[k]??'');f.elements.AKTIF.value=(p.AKTIF===true||String(p.AKTIF).toUpperCase()==='TRUE')?'true':'false';$('#pr').hidden=false;f.scrollIntoView({behavior:'smooth'});};
  $('#pr').onclick=re;
  $('#pf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('penilaian.save',Object.fromEntries(new FormData(e.target)));toast('Penilaian tersimpan');re();}catch(x){toast(x.message,1);b.disabled=false;}};},

async Riwayat(){const l=await api('tes.list'),role=S.user.role,adm=role==='ADMIN',san=role==='SANTRI',pick=new Set();let q='',fs='',fp='',a='',b='';
  const cols=san?[RH[0],RH[4],RH[5],RH[6],RH[7]]:RH;
  $('#view').innerHTML=hd('Riwayat',san?'Hasil tes yang sudah dipublikasikan.':'Seluruh hasil tes.',san?'':'<div class="tools noprint"><button class="s" id="ex">Ekspor CSV</button></div>')+
  `<div class="filters noprint"><input class="q" id="q" placeholder="Cari santri, tes, guru"><select id="fs"><option value="">Semua status</option><option>Lulus</option><option>Belum Lulus</option></select>${san?'':'<select id="fp"><option value="">Semua publikasi</option><option value="Sudah Dipublikasikan">Terbit</option><option value="Belum Dipublikasikan">Draft</option></select>'}<input type="date" id="da" aria-label="Dari tanggal"><input type="date" id="db" aria-label="Sampai tanggal"></div>`+
  (adm?`<div class="bulk noprint"><button class="s sm" id="bp" disabled>Publikasikan terpilih</button><button class="s sm" id="bt" disabled>Tarik terpilih</button><span id="pc">0 dipilih</span></div>`:'')+`<div id="tb"></div>`;
  const rows=()=>l.filter(r=>(!fs||r.STATUS===fs)&&(!fp||r.STATUS_PUBLIKASI===fp)&&(!a||r.TANGGAL>=a)&&(!b||r.TANGGAL<=b)&&(r.NAMA_SANTRI+' '+r.NAMA_PENILAIAN+' '+r.NAMA_GURU).toLowerCase().includes(q));
  const upc=()=>{if(!adm)return;$('#pc').textContent=pick.size+' dipilih';$('#bp').disabled=$('#bt').disabled=!pick.size;};
  const draw=()=>{const r=rows(),v=r.slice(0,300);$('#tb').innerHTML=tbl(cols,v,adm?{chk:o=>`<input type="checkbox" data-ck="${esc(o.ID_TES)}"${pick.has(o.ID_TES)?' checked':''} aria-label="Pilih">`,
    act:{h:'Aksi',f:o=>{const p=o.STATUS_PUBLIKASI==='Sudah Dipublikasikan';return `<button class="s sm" data-id="${esc(o.ID_TES)}" data-st="${p?'Belum Dipublikasikan':'Sudah Dipublikasikan'}">${p?'Tarik':'Publikasikan'}</button> <button class="dn sm" data-del="${esc(o.ID_TES)}">Hapus</button>`;}}}:null)+
    (r.length>300?`<p class="sub">Menampilkan 300 dari ${r.length} data. Persempit filter untuk melihat sisanya.</p>`:'');upc();};
  draw();
  const bind=(id,f)=>{const n=$(id);if(n)n.oninput=n.onchange=e=>{f(e.target.value);draw();};};
  bind('#q',v=>q=v.toLowerCase());bind('#fs',v=>fs=v);bind('#fp',v=>fp=v);bind('#da',v=>a=v);bind('#db',v=>b=v);
  const ex=$('#ex');if(ex)ex.onclick=()=>csv('riwayat-tes-'+today(),['Tanggal','NIS/Santri','Kelas','Guru','Tes','Nilai','KKM','Status','Catatan','Publikasi'],rows().map(r=>[r.TANGGAL,r.NAMA_SANTRI,r.KELAS,r.NAMA_GURU,r.NAMA_PENILAIAN,r.NILAI,r.KKM_SAAT_TES,r.STATUS,r.CATATAN,r.STATUS_PUBLIKASI]));
  if(!adm)return;
  const many=async st=>{try{const n=await api('tes.publishMany',{IDS:[...pick],STATUS:st});toast(n+(st==='Sudah Dipublikasikan'?' data dipublikasikan':' publikasi ditarik'));re();}catch(x){toast(x.message,1);}};
  $('#bp').onclick=()=>many('Sudah Dipublikasikan');$('#bt').onclick=()=>many('Belum Dipublikasikan');
  $('#tb').onchange=e=>{const t=e.target;if(t.dataset.all!==undefined){rows().slice(0,300).forEach(r=>t.checked?pick.add(r.ID_TES):pick.delete(r.ID_TES));draw();}
    else if(t.dataset.ck){t.checked?pick.add(t.dataset.ck):pick.delete(t.dataset.ck);upc();}};
  $('#tb').onclick=async e=>{const t=e.target.closest('button');if(!t)return;
    if(t.dataset.id){t.disabled=true;try{await api('tes.publish',{ID_TES:t.dataset.id,STATUS:t.dataset.st});toast(t.dataset.st==='Sudah Dipublikasikan'?'Dipublikasikan':'Publikasi ditarik');re();}catch(x){toast(x.message,1);t.disabled=false;}}
    else if(t.dataset.del){if(!confirm('Hapus hasil tes ini secara permanen?'))return;t.disabled=true;try{await api('tes.delete',{ID_TES:t.dataset.del});toast('Data dihapus');re();}catch(x){toast(x.message,1);t.disabled=false;}}};},

async Rekap(){const R=await api('tes.rekap');let kl='Semua',a='',b='',st='Aktif';
  $('#view').innerHTML=hd('Rekap','Rata-rata nilai per komponen dan peringkat santri (berbobot sesuai bobot penilaian).',`<div class="tools noprint"><button class="s" id="ex">Ekspor CSV</button><button class="s" id="pr">Cetak</button></div>`)+
  `<div class="filters noprint"><select id="kl"><option>Semua</option>${opt(KELAS)}</select><select id="st">${opt(['Aktif','Semua'])}</select><input type="date" id="da" aria-label="Dari tanggal"><input type="date" id="db" aria-label="Sampai tanggal"></div><div id="rk"></div>`;
  const calc=()=>{const acc={};R.tes.forEach(t=>{if((a&&t.TANGGAL<a)||(b&&t.TANGGAL>b))return;const n=Number(t.NILAI);if(isNaN(n))return;(acc[t.ID_SANTRI+'|'+t.ID_PENILAIAN]=acc[t.ID_SANTRI+'|'+t.ID_PENILAIAN]||[]).push(n);});
    const rs=R.santri.filter(s=>(kl==='Semua'||s.KELAS===kl)&&(st==='Semua'||s.STATUS==='Aktif')).map(s=>{let sw=0,w=0;
      const v=R.penilaian.map(p=>{const x=acc[s.ID+'|'+p.ID];if(!x)return null;const m=x.reduce((q,z)=>q+z,0)/x.length,bw=Number(p.BOBOT)||1;sw+=m*bw;w+=bw;return m;});return{s,v,avg:w?sw/w:null};});
    rs.sort((x,y)=>(y.avg??-1)-(x.avg??-1));let k=0;rs.forEach(r=>r.rank=r.avg===null?'':++k);return rs;};
  const f1=n=>n===null?'-':(Math.round(n*10)/10).toString();
  const draw=()=>{const rs=calc();$('#rk').innerHTML=`<div class="box"><table><tr><th>#</th><th>NIS</th><th>Nama</th><th>Kelas</th>${R.penilaian.map(p=>`<th>${esc(p.NAMA)}</th>`).join('')}<th>Rata-rata</th></tr>`+
    (rs.length?rs.map(r=>`<tr><td>${r.rank}</td><td>${esc(r.s.NIS)}</td><td>${esc(r.s.NAMA)}</td><td>${esc(r.s.KELAS)}</td>${r.v.map((x,i)=>`<td class="num${x!==null&&x<Number(R.penilaian[i].KKM)?' low':''}">${f1(x)}</td>`).join('')}<td class="num"><b>${f1(r.avg)}</b></td></tr>`).join(''):`<tr><td colspan="${5+R.penilaian.length}" class="empty">Tidak ada santri yang cocok</td></tr>`)+`</table></div><p class="sub">Angka merah berarti rata-rata komponen di bawah KKM.</p>`;};
  draw();$('#kl').onchange=e=>{kl=e.target.value;draw();};$('#st').onchange=e=>{st=e.target.value;draw();};$('#da').onchange=e=>{a=e.target.value;draw();};$('#db').onchange=e=>{b=e.target.value;draw();};
  $('#pr').onclick=()=>print();
  $('#ex').onclick=()=>csv('rekap-nilai-'+today(),['Peringkat','NIS','Nama','Kelas',...R.penilaian.map(p=>p.NAMA),'Rata-rata'],calc().map(r=>[r.rank,r.s.NIS,r.s.NAMA,r.s.KELAS,...r.v.map(f1),f1(r.avg)]));},

async Pengguna(){const l=await api('user.list');
  $('#view').innerHTML=hd('Pengguna','Akun admin, guru, dan santri.')+
  `<div class="box"><form class="f" id="uf">${fld('Username (NIS untuk santri)','<input name="USERNAME" required>')}${fld('Nama','<input name="NAMA" required>')}${fld('Password','<input name="PASSWORD" type="password" placeholder="Min 6; kosongkan jika tidak diubah" autocomplete="new-password">')}${fld('Role',sel('ROLE',['GURU','ADMIN','SANTRI']))}${fld('Status',sel('STATUS',['Aktif','Nonaktif']))}<div id="rf" hidden>${fld('ID santri (opsional)','<input name="REF_ID" placeholder="Kosong = otomatis dari NIS">')}</div><button>Simpan pengguna</button><button type="button" class="s" id="ur" hidden>Batal ubah</button></form></div>`+
  tbl([['Username','USERNAME'],['Nama','NAMA'],['Role','ROLE'],['Status',r=>stB(r.STATUS)]],l,{act:{h:'Aksi',f:o=>`<button class="s sm" data-u="${esc(o.USERNAME)}">Ubah</button>`}});
  const f=$('#uf'),rf=()=>$('#rf').hidden=f.elements.ROLE.value!=='SANTRI';f.elements.ROLE.onchange=rf;
  $('#view').onclick=e=>{const un=e.target.dataset.u;if(!un)return;const u=l.find(x=>String(x.USERNAME)===un);
    ['USERNAME','NAMA','ROLE','STATUS','REF_ID'].forEach(k=>f.elements[k].value=u[k]||'');f.elements.PASSWORD.value='';f.elements.USERNAME.readOnly=true;rf();$('#ur').hidden=false;f.scrollIntoView({behavior:'smooth'});};
  $('#ur').onclick=re;
  f.onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('user.save',Object.fromEntries(new FormData(f)));toast('Pengguna tersimpan');re();}catch(x){toast(x.message,1);b.disabled=false;}};},

async Pengaturan(){const c=await api('pengaturan.get');
  $('#view').innerHTML=hd('Pengaturan','Batas nilai, cadangan data, dan log aktivitas.')+
  `<div class="box"><h3>Batas nilai</h3><p class="sub">Berlaku untuk seluruh guru agar penilaian seimbang. Nilai di luar rentang ini ditolak.</p><form class="f" id="cf" style="margin-top:12px">${fld('Nilai terendah',`<input name="NILAI_MIN" type="number" min="0" max="100" step="any" value="${esc(c.NILAI_MIN)}" required>`)}${fld('Nilai tertinggi',`<input name="NILAI_MAX" type="number" min="0" max="100" step="any" value="${esc(c.NILAI_MAX)}" required>`)}<button>Simpan batas nilai</button></form></div>
  <div class="box"><h3>Cadangan data</h3><p class="sub">Membuat salinan spreadsheet di Google Drive pemilik skrip.</p><p style="margin-top:12px"><button id="bk">Buat cadangan sekarang</button></p><p class="res" id="br"></p></div>
  <div class="box"><h3>Log aktivitas</h3><p class="sub">300 aktivitas terakhir.</p><p style="margin-top:12px"><button class="s" id="lg">Muat log</button></p><div id="lt"></div></div>`;
  $('#cf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('pengaturan.save',Object.fromEntries(new FormData(e.target)));toast('Batas nilai tersimpan');}catch(x){toast(x.message,1);}b.disabled=false;};
  $('#bk').onclick=async e=>{e.target.disabled=true;try{const o=await api('backup.now');$('#br').innerHTML=`Tersimpan: <a href="${esc(o.url)}" target="_blank" rel="noopener">${esc(o.nama)}</a>`;toast('Cadangan dibuat');}catch(x){toast(x.message,1);}e.target.disabled=false;};
  $('#lg').onclick=async e=>{e.target.disabled=true;try{const l=await api('log.list');$('#lt').innerHTML=tbl([['Waktu','WAKTU'],['User','USER'],['Aksi','AKSI'],['Detail','DETAIL']],l);}catch(x){toast(x.message,1);}e.target.disabled=false;};}
};
if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js');
if(S)start();
