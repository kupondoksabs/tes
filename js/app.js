const API_URL='https://script.google.com/macros/s/AKfycbzeGHvBH-JMBWhfatok7F1NHXmjbofjA-R2slDIc_8ASuOoBL-eeHmYbkNiQfI5LJKNOA/exec';
const KELAS=['Pegon Bacaan','Lambatan','Cepatan','Pra-Saringan','Saringan'];
let S=null;try{S=JSON.parse(sessionStorage.getItem('pbm')||'null');}catch(e){}
let charts=[],tt;const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// tanggal lokal perangkat (toISOString memakai UTC -> salah hari jam 00-07 WIB)
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
function toast(m,bad){const t=$('#toast');t.textContent=m;t.style.background=bad?'#b00020':'#0f5132';t.style.display='block';clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',3500);}
async function post(body){
  if(!navigator.onLine)throw new Error('Tidak ada koneksi internet');
  let res;try{res=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(body)});}
  catch(e){throw new Error('Gagal menghubungi server. Cek API_URL dan akses deployment Apps Script (harus "Anyone").');}
  const t=await res.text();
  try{return JSON.parse(t);}catch(e){throw new Error('Respons server bukan JSON. Pastikan deployment: Execute as Me, akses Anyone, dan sudah New version.');}
}
async function api(action,data){const r=await post({action,data,token:S&&S.token});if(!r.ok){if(r.auth)logout();throw new Error(r.error);}return r.data;}
function logout(){sessionStorage.removeItem('pbm');location.reload();}
$('#lf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{const r=await post({action:'login',data:{username:$('#un').value,password:$('#pw').value}});
    if(!r.ok)throw new Error(r.error);S=r.data;sessionStorage.setItem('pbm',JSON.stringify(S));start();}
  catch(x){toast(x.message,1);}finally{b.disabled=false;}};
const MENU={ADMIN:['Dashboard','Santri','Input Tes','Riwayat','Penilaian','Pengguna'],GURU:['Input Tes','Riwayat','Santri'],SANTRI:['Riwayat']};
function start(){if(!S||!S.user||!MENU[S.user.role])return logout();
  $('#login').hidden=true;$('#login').style.display='none';$('#app').hidden=false;$('#app').style.display='flex';$('#who').textContent=S.user.nama+' ('+S.user.role+')';
  $('#nav').innerHTML='<b style="color:#d4af37">PBM</b>'+MENU[S.user.role].map(m=>`<button>${m}</button>`).join('')+'<button id="lo">Keluar</button>';
  $('#lo').onclick=logout;
  $('#nav').onclick=e=>{const b=e.target.closest('button');if(b&&b.id!=='lo')go(b.textContent);};
  go(MENU[S.user.role][0]);}
async function go(m){charts.forEach(c=>c.destroy());charts=[];$('#view').onclick=null;$('#ttl').textContent=m;
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.textContent===m));
  try{await V[m]();}catch(x){toast(x.message,1);}}
const tbl=(h,r,x)=>`<div class="box"><table><tr>${h.map(y=>`<th>${y[0]}</th>`).join('')}${x?`<th>${x.h}</th>`:''}</tr>${r.length?r.map(o=>`<tr>${h.map(y=>`<td>${esc(o[y[1]])}</td>`).join('')}${x?`<td>${x.f(o)}</td>`:''}</tr>`).join(''):`<tr><td colspan="${h.length+(x?1:0)}">Belum ada data</td></tr>`}</table></div>`;
const chart=(id,type,obj)=>{if(typeof Chart==='undefined')return;charts.push(new Chart($('#'+id),{type,data:{labels:Object.keys(obj),datasets:[{data:Object.values(obj),backgroundColor:'#0f5132',borderColor:'#0f5132'}]},options:{plugins:{legend:{display:false}}}}));};
const sel=(n,a)=>`<select name="${n}">${a.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`;
const RH=[['Tanggal','TANGGAL'],['Santri','NAMA_SANTRI'],['Guru','NAMA_GURU'],['Tes','NAMA_PENILAIAN'],['Nilai','NILAI'],['Status','STATUS'],['Catatan','CATATAN'],['Publikasi','STATUS_PUBLIKASI']];
const V={
async Dashboard(){const d=await api('dashboard');const c=(a,b)=>`<div class="card">${a}<b>${b}</b></div>`;
  $('#view').innerHTML=`<div class="cards">${c('Santri',d.santri)}${c('Putra',d.putra)}${c('Putri',d.putri)}${c('Aktif',d.aktif)}${c('Tes hari ini',d.hariIni)}${c('Total tes',d.tes)}${c('Rata-rata',Number(d.rata).toFixed(1))}${c('Kelulusan',d.tes?Math.round(d.lulus/d.tes*100)+'%':'0%')}</div>
  <div class="cards"><div class="box"><canvas id="c1"></canvas></div><div class="box"><canvas id="c2"></canvas></div><div class="box"><canvas id="c3"></canvas></div><div class="box"><canvas id="c4"></canvas></div></div><h3>Aktivitas terbaru</h3>${tbl(RH.slice(0,6),d.terbaru)}`;
  chart('c1','line',d.harian);chart('c2','bar',d.perKelas);chart('c3','bar',d.perGuru);chart('c4','bar',d.perJenis);},
async Santri(){const l=await api('santri.list'),adm=S.user.role==='ADMIN';
  $('#view').innerHTML=(adm?`<div class="box"><form class="f" id="sf"><input type="hidden" name="ID"><input name="NIS" placeholder="Nomor induk" required><input name="NAMA" placeholder="Nama lengkap" required>${sel('JK',['Putra','Putri'])}${sel('KELAS',KELAS)}${sel('STATUS',['Aktif','Nonaktif'])}<button>Simpan Santri</button><button type="button" class="s" id="sr" hidden>Batal ubah</button></form></div>`:'')+`<input id="q" placeholder="Cari nama / NIS" style="margin-bottom:8px;width:100%"><div id="tb"></div>`;
  const draw=()=>{const q=$('#q').value.toLowerCase();
    $('#tb').innerHTML=tbl([['NIS','NIS'],['Nama','NAMA'],['JK','JK'],['Kelas','KELAS'],['Status','STATUS']],l.filter(s=>(s.NAMA+' '+s.NIS).toLowerCase().includes(q)),adm?{h:'Aksi',f:o=>`<button class="s" data-edit="${esc(o.ID)}">Ubah</button>`}:null);};
  draw();$('#q').oninput=draw;
  if(adm){
    $('#tb').onclick=e=>{const id=e.target.dataset.edit;if(!id)return;const s=l.find(x=>x.ID===id),f=$('#sf');
      ['ID','NIS','NAMA','JK','KELAS','STATUS'].forEach(k=>f.elements[k].value=s[k]);$('#sr').hidden=false;f.scrollIntoView({behavior:'smooth'});};
    $('#sr').onclick=()=>V.Santri();
    $('#sf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
      try{await api('santri.save',Object.fromEntries(new FormData(e.target)));toast('Tersimpan');V.Santri();}catch(x){toast(x.message,1);b.disabled=false;}};}},
async 'Input Tes'(){const [sn,pn]=await Promise.all([api('santri.list'),api('penilaian.list')]);let key=crypto.randomUUID();
  const aktif=sn.filter(s=>s.STATUS==='Aktif');
  if(!aktif.length||!pn.length){$('#view').innerHTML='<div class="box">Belum ada santri aktif atau jenis penilaian aktif. Tambahkan dulu di menu Santri / Penilaian.</div>';return;}
  $('#view').innerHTML=`<div class="box"><form class="f" id="tf"><input type="date" name="TANGGAL" value="${today()}" required><select name="ID_SANTRI" required><option value="">-- pilih santri --</option>${aktif.map(s=>`<option value="${esc(s.ID)}">${esc(s.NIS)} - ${esc(s.NAMA)} (${esc(s.KELAS)})</option>`).join('')}</select>
  <select name="ID_PENILAIAN" required>${pn.map(p=>`<option value="${esc(p.ID)}">${esc(p.NAMA)} (KKM ${esc(p.KKM)})</option>`).join('')}</select><input type="number" name="NILAI" min="0" max="100" step="0.1" placeholder="Nilai 0-100" required><textarea name="CATATAN" placeholder="Catatan guru"></textarea><button>Simpan Hasil Tes</button></form></div>`;
  $('#tf').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;
    try{const r=await api('tes.save',{...Object.fromEntries(new FormData(f)),KEY:key});toast('Tersimpan: '+r.STATUS);key=crypto.randomUUID();f.NILAI.value='';f.CATATAN.value='';}
    catch(x){toast(x.message,1);}b.disabled=false;};},
async Riwayat(){const l=await api('tes.list'),adm=S.user.role==='ADMIN';
  $('#view').innerHTML=tbl(RH,l,adm?{h:'Aksi',f:o=>{const p=o.STATUS_PUBLIKASI==='Sudah Dipublikasikan';
    return `<button class="s" data-id="${esc(o.ID_TES)}" data-st="${p?'Belum Dipublikasikan':'Sudah Dipublikasikan'}">${p?'Tarik':'Publikasikan'}</button>`;}}:null);
  if(adm)$('#view').onclick=async e=>{const b=e.target.closest('button[data-id]');if(!b)return;b.disabled=true;
    try{await api('tes.publish',{ID_TES:b.dataset.id,STATUS:b.dataset.st});toast(b.dataset.st==='Sudah Dipublikasikan'?'Dipublikasikan':'Publikasi ditarik');V.Riwayat();}
    catch(x){toast(x.message,1);b.disabled=false;}};},
async Penilaian(){const l=await api('penilaian.list');
  $('#view').innerHTML=`<div class="box"><form class="f" id="pf"><input name="NAMA" placeholder="Nama penilaian" required><input name="KKM" type="number" min="0" max="100" placeholder="KKM" required><input name="BOBOT" type="number" step="0.1" min="0.1" value="1" placeholder="Bobot"><input name="URUTAN" type="number" placeholder="Urutan (kosong = terakhir)"><button>Tambah</button></form></div>`+tbl([['Nama','NAMA'],['KKM','KKM'],['Bobot','BOBOT'],['Aktif','AKTIF'],['Urutan','URUTAN']],l);
  $('#pf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('penilaian.save',Object.fromEntries(new FormData(e.target)));toast('Tersimpan');V.Penilaian();}catch(x){toast(x.message,1);b.disabled=false;}};},
async Pengguna(){const l=await api('user.list');
  $('#view').innerHTML=`<div class="box"><form class="f" id="uf"><input name="USERNAME" placeholder="Username (NIS untuk santri)" required><input name="NAMA" placeholder="Nama" required><input name="PASSWORD" type="password" placeholder="Password (min 6; kosongkan jika tidak diubah)" autocomplete="new-password">${sel('ROLE',['GURU','ADMIN','SANTRI'])}${sel('STATUS',['Aktif','Nonaktif'])}<input name="REF_ID" placeholder="ID_SANTRI (santri: kosongkan, otomatis dari NIS)"><button>Simpan</button><button type="button" class="s" id="ur" hidden>Batal ubah</button></form></div><div id="ut">${tbl([['Username','USERNAME'],['Nama','NAMA'],['Role','ROLE'],['Status','STATUS']],l,{h:'Aksi',f:o=>`<button class="s" data-u="${esc(o.USERNAME)}">Ubah</button>`})}</div>`;
  $('#ut').onclick=e=>{const un=e.target.dataset.u;if(!un)return;const u=l.find(x=>String(x.USERNAME)===un),f=$('#uf');
    ['USERNAME','NAMA','ROLE','STATUS','REF_ID'].forEach(k=>f.elements[k].value=u[k]||'');f.elements.PASSWORD.value='';f.elements.USERNAME.readOnly=true;$('#ur').hidden=false;f.scrollIntoView({behavior:'smooth'});};
  $('#ur').onclick=()=>V.Pengguna();
  $('#uf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
    try{await api('user.save',Object.fromEntries(new FormData(e.target)));toast('Tersimpan');V.Pengguna();}catch(x){toast(x.message,1);b.disabled=false;}};}};
if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js');
if(S)start();
