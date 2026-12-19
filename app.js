const API_URL='GANTI_DENGAN_https://script.google.com/macros/s/AKfycbzeGHvBH-JMBWhfatok7F1NHXmjbofjA-R2slDIc_8ASuOoBL-eeHmYbkNiQfI5LJKNOA/execURL_WEB_APP_APPS_SCRIPT';
let S=JSON.parse(sessionStorage.getItem('pbm')||'null'),charts=[];const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(m,bad){const t=$('#toast');t.textContent=m;t.style.background=bad?'#b00020':'#0f5132';t.style.display='block';setTimeout(()=>t.style.display='none',3000);}
async function api(action,data){if(!navigator.onLine)throw new Error('Tidak ada koneksi internet');
  const r=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({action,data,token:S&&S.token})}).then(r=>r.json());
  if(!r.ok){if(r.auth)logout();throw new Error(r.error);}return r.data;}
function logout(){sessionStorage.removeItem('pbm');location.reload();}
$('#lf').onsubmit=async e=>{e.preventDefault();try{const r=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({action:'login',data:{username:$('#un').value,password:$('#pw').value}})}).then(r=>r.json());
  if(!r.ok)throw new Error(r.error);S=r.data;sessionStorage.setItem('pbm',JSON.stringify(S));start();}catch(x){toast(x.message,1);}};
const MENU={ADMIN:['Dashboard','Santri','Input Tes','Riwayat','Penilaian','Pengguna'],GURU:['Input Tes','Riwayat','Santri'],SANTRI:['Riwayat']};
function start(){$('#login').hidden=true;$('#app').hidden=false;$('#who').textContent=S.user.nama+' ('+S.user.role+')';
  $('#nav').innerHTML='<b style="color:#d4af37">PBM</b>'+MENU[S.user.role].map(m=>`<button>${m}</button>`).join('')+'<button id="lo">Keluar</button>';
  $('#lo').onclick=logout;$('#nav').onclick=e=>{if(e.target.dataset||e.target.tagName==='BUTTON'&&e.target.id!=='lo')go(e.target.textContent)};go(MENU[S.user.role][0]);}
async function go(m){charts.forEach(c=>c.destroy());charts=[];$('#ttl').textContent=m;document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.textContent===m));
  try{await V[m]();}catch(x){toast(x.message,1);}}
const tbl=(h,r)=>`<div class="box"><table><tr>${h.map(x=>`<th>${x[0]}</th>`).join('')}</tr>${r.map(o=>`<tr>${h.map(x=>`<td>${esc(o[x[1]])}</td>`).join('')}</tr>`).join('')}</table></div>`;
const chart=(id,type,obj)=>charts.push(new Chart($('#'+id),{type,data:{labels:Object.keys(obj),datasets:[{data:Object.values(obj),backgroundColor:'#0f5132'}]},options:{plugins:{legend:{display:false}}}}));
const RH=[['Tanggal','TANGGAL'],['Santri','NAMA_SANTRI'],['Guru','NAMA_GURU'],['Tes','NAMA_PENILAIAN'],['Nilai','NILAI'],['Status','STATUS'],['Catatan','CATATAN'],['Publikasi','STATUS_PUBLIKASI']];
const V={
async Dashboard(){const d=await api('dashboard');const c=(a,b)=>`<div class="card">${a}<b>${b}</b></div>`;
  $('#view').innerHTML=`<div class="cards">${c('Santri',d.santri)}${c('Putra',d.putra)}${c('Putri',d.putri)}${c('Aktif',d.aktif)}${c('Tes hari ini',d.hariIni)}${c('Total tes',d.tes)}${c('Rata-rata',d.rata.toFixed(1))}${c('Kelulusan',d.tes?Math.round(d.lulus/d.tes*100)+'%':'0%')}</div>
  <div class="cards"><div class="box"><canvas id="c1"></canvas></div><div class="box"><canvas id="c2"></canvas></div><div class="box"><canvas id="c3"></canvas></div><div class="box"><canvas id="c4"></canvas></div></div><h3>Aktivitas terbaru</h3>${tbl(RH.slice(0,6),d.terbaru)}`;
  chart('c1','line',d.harian);chart('c2','bar',d.perKelas);chart('c3','bar',d.perGuru);chart('c4','bar',d.perJenis);},
async Santri(){const l=await api('santri.list'),adm=S.user.role==='ADMIN';
  $('#view').innerHTML=(adm?`<div class="box"><form class="f" id="sf"><input name="NIS" placeholder="Nomor induk" required><input name="NAMA" placeholder="Nama lengkap" required><select name="JK"><option>Putra<option>Putri</select><select name="KELAS"><option>Pegon Bacaan<option>Lambatan<option>Cepatan<option>Pra-Saringan<option>Saringan</select><button>Tambah Santri</button></form></div>`:'')+`<input id="q" placeholder="Cari nama / NIS" style="margin-bottom:8px;width:100%"><div id="tb"></div>`;
  const draw=()=>{const q=$('#q').value.toLowerCase();$('#tb').innerHTML=tbl([['NIS','NIS'],['Nama','NAMA'],['JK','JK'],['Kelas','KELAS'],['Status','STATUS']],l.filter(s=>(s.NAMA+s.NIS).toLowerCase().includes(q)));};draw();$('#q').oninput=draw;
  if(adm)$('#sf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{await api('santri.save',Object.fromEntries(new FormData(e.target)));toast('Tersimpan');V.Santri();}catch(x){toast(x.message,1);b.disabled=false;}};},
async 'Input Tes'(){const [sn,pn]=await Promise.all([api('santri.list'),api('penilaian.list')]);let key=crypto.randomUUID();
  $('#view').innerHTML=`<div class="box"><form class="f" id="tf"><input type="date" name="TANGGAL" value="${new Date().toISOString().slice(0,10)}"><select name="ID_SANTRI" required><option value="">-- pilih santri --</option>${sn.filter(s=>s.STATUS==='Aktif').map(s=>`<option value="${s.ID}">${esc(s.NIS)} - ${esc(s.NAMA)} (${esc(s.KELAS)})</option>`).join('')}</select>
  <select name="ID_PENILAIAN" required>${pn.map(p=>`<option value="${p.ID}">${esc(p.NAMA)} (KKM ${p.KKM})</option>`).join('')}</select><input type="number" name="NILAI" min="0" max="100" step="0.1" placeholder="Nilai 0-100" required><textarea name="CATATAN" placeholder="Catatan guru"></textarea><button>Simpan Hasil Tes</button></form></div>`;
  $('#tf').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const r=await api('tes.save',{...Object.fromEntries(new FormData(e.target)),KEY:key});toast('Tersimpan: '+r.STATUS);key=crypto.randomUUID();e.target.NILAI.value='';e.target.CATATAN.value='';}catch(x){toast(x.message,1);}b.disabled=false;};},
async Riwayat(){const l=await api('tes.list'),adm=S.user.role==='ADMIN';
  $('#view').innerHTML=`<div class="box"><table><tr>${RH.map(h=>`<th>${h[0]}</th>`).join('')}${adm?'<th>Aksi</th>':''}</tr>${l.map(o=>`<tr>${RH.map(h=>`<td>${esc(o[h[1]])}</td>`).join('')}${adm?`<td><button class="s" data-id="${o.ID_TES}">Publikasikan</button></td>`:''}</tr>`).join('')}</table></div>`;
  $('#view').onclick=async e=>{const id=e.target.dataset.id;if(id){await api('tes.publish',{ID_TES:id});toast('Dipublikasikan');V.Riwayat();}};},
async Penilaian(){const l=await api('penilaian.list');$('#view').innerHTML=`<div class="box"><form class="f" id="pf"><input name="NAMA" placeholder="Nama penilaian" required><input name="KKM" type="number" placeholder="KKM" required><input name="BOBOT" type="number" step="0.1" value="1"><input name="URUTAN" type="number" placeholder="Urutan"><button>Tambah</button></form></div>`+tbl([['Nama','NAMA'],['KKM','KKM'],['Bobot','BOBOT'],['Aktif','AKTIF'],['Urutan','URUTAN']],l);
  $('#pf').onsubmit=async e=>{e.preventDefault();await api('penilaian.save',Object.fromEntries(new FormData(e.target)));toast('Tersimpan');V.Penilaian();};},
async Pengguna(){const l=await api('user.list');$('#view').innerHTML=`<div class="box"><form class="f" id="uf"><input name="USERNAME" placeholder="Username (NIS untuk santri)" required><input name="NAMA" placeholder="Nama" required><input name="PASSWORD" type="password" placeholder="Password" required><select name="ROLE"><option>GURU<option>ADMIN<option>SANTRI</select><input name="REF_ID" placeholder="ID_SANTRI (khusus santri)"><button>Simpan</button></form></div>`+tbl([['Username','USERNAME'],['Nama','NAMA'],['Role','ROLE'],['Status','STATUS']],l);
  $('#uf').onsubmit=async e=>{e.preventDefault();try{await api('user.save',Object.fromEntries(new FormData(e.target)));toast('Tersimpan');V.Pengguna();}catch(x){toast(x.message,1);}};}};
if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js');
if(S)start();
