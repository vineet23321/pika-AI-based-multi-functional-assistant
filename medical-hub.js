(function(){
'use strict';

// Tabs
const T=['dashboard','profile','symptoms','history','hospitals','doctors','emergency','medicine','reports','diet','fitness','mental','bmi','water','sleep','face_login','tips','records','family','language','settings'];

// Data cache
const D={conditions:null,diet_plans:null,fitness:null,meditation:null,followup:null,health_tips:null,doctors:null,hospitals:null,i18n:null};

// State
let ct='dashboard';
let cl=localStorage.getItem('hh_lang')||'en';
let cp=null;
let sh=[];
let mr=[];
let wt={g:8,c:0,d:new Date().toDateString()};
let sl=[];
let mdr=[];
let fp=[];
let dm=localStorage.getItem('hh_dark')!=='false';

// Face API state
let faceModelsLoaded=false;
let faceVideoStream=null;
let faceTrackingInterval=null;
let faceCanvasCtx=null;

// Global current user for voice integration
window.currentUser=null;

// Sync localStorage to JSON file
async function syncFaceUsers() {
  try {
    const users = JSON.parse(localStorage.getItem('hh_face_users') || '[]');
    await fetch('./data/face-users.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profiles: users, version: '1.0' })
    });
  } catch(e) { console.error('Sync failed', e); }
}

// Init
async function init(){
  await ld();
  applyTheme();
  re();
}

// Load data
async function ld(){
  try{
    const condRes=await fetch('./data/medical_conditions.json');
    const condData=await condRes.json();
    D.conditions=condData.conditions;

    D.diet_plans=await fetch('./data/diet_plans.json').then(r=>r.json());
    D.fitness=await fetch('./data/fitness.json').then(r=>r.json());
    D.meditation=await fetch('./data/meditation.json').then(r=>r.json());
    D.followup=await fetch('./data/followup_questions.json').then(r=>r.json());
    D.health_tips=await fetch('./data/health_tips.json').then(r=>r.json());
    D.doctors=await fetch('./data/doctors.json').then(r=>r.json());
    D.hospitals=await fetch('./data/hospitals.json').then(r=>r.json());
    D.i18n=await fetch('./data/i18n_medical.json').then(r=>r.json());
  }catch(e){console.error('Data load error:',e);}
  ldLS();
}

// Load localStorage
function ldLS(){
  try{cp=JSON.parse(localStorage.getItem('hh_profile')||'null');}catch{cp=null;}
  try{sh=JSON.parse(localStorage.getItem('hh_history')||'[]');}catch{sh=[];}
  try{mr=JSON.parse(localStorage.getItem('hh_reminders')||'[]');}catch{mr=[];}
  try{wt=JSON.parse(localStorage.getItem('hh_water')||JSON.stringify({g:8,c:0,d:new Date().toDateString()}));}catch{wt={g:8,c:0,d:new Date().toDateString()};}
  try{sl=JSON.parse(localStorage.getItem('hh_sleep')||'[]');}catch{sl=[];}
  try{mdr=JSON.parse(localStorage.getItem('hh_records')||'[]');}catch{mdr=[];}
  try{fp=JSON.parse(localStorage.getItem('hh_family')||'[]');}catch{fp=[];}
}

// Save localStorage
function sv(k,v){localStorage.setItem('hh_'+k,JSON.stringify(v));}

// Translation
function tr(k){const l=D.i18n?.[cl]||D.i18n?.en||{};return l[k]||k;}

// Get input value
function gv(id){const el=document.getElementById(id);return el?el.value.trim():'';}

// Icon map
function ic(x){
  const m={dashboard:'📊',profile:'👤',symptoms:'🔍',history:'📋',hospitals:'🏥',doctors:'👨‍⚕️',emergency:'🚨',medicine:'💊',reports:'📄',diet:'🥗',fitness:'💪',mental:'🧠',bmi:'⚖️',water:'💧',sleep:'😴',face_login:'📷',tips:'💡',records:'📁',family:'👨‍👩‍👧‍👦',language:'🌐',settings:'⚙️'};
  return '<span style="width:20px;display:inline-block;">'+(m[x]||'')+'</span>';
}

// Render nav + stage
function re(){
  const n=document.getElementById('medHubNav');
  const s=document.getElementById('medHubStage');
  if(!n||!s)return;
  n.innerHTML=T.map(x=>'<button class="med-hub-tab '+(x===ct?'active':'')+'" data-tab="'+x+'">'+ic(x)+tr('tab_'+x)+'</button>').join('');
  rt(ct);
  n.querySelectorAll('.med-hub-tab').forEach(b=>{b.onclick=function(){st(this.dataset.tab);};});
}

// Switch tab
function st(x){ct=x;re();}

// Render tab
function rt(x){
  const s=document.getElementById('medHubStage');
  if(!s)return;
  s.innerHTML='<h3 class="med-section-title">'+tr('tab_'+x)+'</h3>'+(rf[x]?rf[x]():'');
  if(at[x])at[x]();
}

// ============ RENDER FUNCTIONS ============

const rf={

dashboard:function(){
  const today=new Date().toDateString();
  if(wt.d!==today){wt.d=today;wt.c=0;sv('water',wt);}
  const hs=cp?Math.min(100,Math.max(20,70+(cp.age?30-Math.abs(25-cp.age):0))):0;
  const dt=D.health_tips?.daily_tips?.[Math.floor(Math.random()*((D.health_tips?.daily_tips?.length)||1))]||'Stay healthy!';
  let html='<div class="med-dashboard-grid">';
  html+='<div class="med-dash-card"><h4>'+tr('health_score')+'</h4><div class="value">'+hs+'</div><div class="sub">/ 100</div>';
  html+='<div class="med-dash-card"><h4>'+tr('daily_tip')+'</h4><div class="sub">'+dt+'</div>';
  html+='<div class="med-dash-card"><h4>Water Today</h4><div class="value">'+wt.c+'</div><div class="sub">/ '+wt.g+' '+tr('glasses')+'</div>';
  html+='<div class="med-dash-card"><h4>Sleep Last Night</h4><div class="value">'+(sl.length?sl[sl.length-1].h:'--')+'</div><div class="sub">'+tr('sleep_hours')+'</div>';
  html+='</div>';
  html+='<div class="med-card"><h4>Profile Summary</h4><p>'+(cp?'<strong>'+(cp.full_name||'')+'</strong> | '+(cp.age||'')+' yrs | '+(cp.blood_group||''):'No profile. Create one in Profile tab.')+'</p><p>'+(cp?.allergies?'Allergies: '+cp.allergies:'')+'</p></div>';
  if(sh.length){
    html+='<div class="med-card"><h4>Recent Symptoms</h4><ul class="med-list">'+sh.slice(-3).reverse().map(h=>'<li><strong>'+h.date+'</strong> - '+h.symptom+' ('+h.status+')</li>').join('')+'</ul></div>';
  }
  return html;
},

profile:function(){
  return '<div class="med-form-grid" id="pfForm">'+
  '<div class="med-field"><label>'+tr('full_name')+'</label><input id="p_name" value="'+(cp?.full_name||'')+'"></div>'+
  '<div class="med-field"><label>'+tr('age')+'</label><input id="p_age" type="number" value="'+(cp?.age||'')+'"></div>'+
  '<div class="med-field"><label>'+tr('gender')+'</label><select id="p_gender"><option '+(cp?.gender==='Male'?'selected':'')+'>Male</option><option '+(cp?.gender==='Female'?'selected':'')+'>Female</option><option '+(cp?.gender==='Other'?'selected':'')+'>Other</option></select></div>'+
  '<div class="med-field"><label>'+tr('blood_group')+'</label><select id="p_bg"><option '+(cp?.blood_group==='A+'?'selected':'')+'>A+</option><option '+(cp?.blood_group==='A-'?'selected':'')+'>A-</option><option '+(cp?.blood_group==='B+'?'selected':'')+'>B+</option><option '+(cp?.blood_group==='B-'?'selected':'')+'>B-</option><option '+(cp?.blood_group==='O+'?'selected':'')+'>O+</option><option '+(cp?.blood_group==='O-'?'selected':'')+'>O-</option><option '+(cp?.blood_group==='AB+'?'selected':'')+'>AB+</option><option '+(cp?.blood_group==='AB-'?'selected':'')+'>AB-</option></select></div>'+
  '<div class="med-field"><label>'+tr('mobile')+'</label><input id="p_mobile" value="'+(cp?.mobile||'')+'"></div>'+
  '<div class="med-field"><label>'+tr('emergency_contact')+'</label><input id="p_ec" value="'+(cp?.emergency_contact||'')+'"></div>'+
  '<div class="med-field" style="grid-column:1/-1"><label>'+tr('address')+'</label><input id="p_addr" value="'+(cp?.address||'')+'"></div>'+
  '<div class="med-field"><label>'+tr('allergies')+'</label><textarea id="p_all">'+(cp?.allergies||'')+'</textarea></div>'+
  '<div class="med-field"><label>'+tr('existing_diseases')+'</label><textarea id="p_dis">'+(cp?.existing_diseases||'')+'</textarea></div>'+
  '<div class="med-field"><label>'+tr('medical_history')+'</label><textarea id="p_hist">'+(cp?.medical_history||'')+'</textarea></div>'+
  '<div class="med-field"><label>'+tr('previous_surgeries')+'</label><textarea id="p_surg">'+(cp?.previous_surgeries||'')+'</textarea></div>'+
  '<div class="med-field"><label>'+tr('current_medications')+'</label><textarea id="p_med">'+(cp?.current_medications||'')+'</textarea></div>'+
  '<div style="display:flex;gap:10px;margin-top:12px;">'+
  '<button class="med-btn" onclick="window.hh.saveProfile()">'+tr('save_profile')+'</button>'+
  '<button class="med-btn secondary" onclick="window.hh.loadProfile()">'+tr('load_profile')+'</button>'+
  '<button class="med-btn danger" onclick="window.hh.clearProfile()">'+tr('logout')+'</button>'+
  '</div>';
},

symptoms:function(){
  if(!D.conditions)return'<p class="med-muted">Loading...</p>';
  return '<div class="med-field"><label>'+tr('symptoms_placeholder')+'</label><input type="text" id="sSearch" placeholder="e.g. fever, cough"></div>'+
  '<button class="med-btn" onclick="window.hh.sp()">'+tr('predict')+'</button>'+
  '<div id="sRes"></div>'+
  '<h4>'+tr('followup_title')+'</h4><ul class="med-list">'+(D.followup?.questions||[]).map(q=>'<li>'+q+'</li>').join('')+'</ul>';
},

history:function(){
  return '<div class="med-field"><label>'+tr('symptom')+'</label><input id="h_sym"></div>'+
  '<div class="med-field"><label>'+tr('diagnosed_condition')+'</label><input id="h_cond"></div>'+
  '<div class="med-field"><label>'+tr('suggested_treatment')+'</label><input id="h_treat"></div>'+
  '<div class="med-field"><label>'+tr('recovery_status')+'</label><select id="h_stat"><option>'+tr('pending')+'</option><option>'+tr('ongoing')+'</option><option>'+tr('recovered')+'</option></select></div>'+
  '<button class="med-btn" onclick="window.hh.addHist()">'+tr('add_reminder')+'</button>'+
  '<h4 style="margin-top:16px">'+tr('tab_history')+'</h4>'+
  '<table class="med-table"><thead><tr><th>'+tr('symptom')+'</th><th>'+tr('diagnosed_condition')+'</th><th>'+tr('recovery_status')+'</th><th>Date</th><th></th></tr></thead><tbody>'+
  sh.map((h,i)=>'<tr><td>'+h.symptom+'</td><td>'+h.condition+'</td><td>'+h.status+'</td><td>'+h.date+'</td><td><button class="med-btn danger small" onclick="window.hh.delHist('+i+')">Del</button></td></tr>').join('')+
  '</tbody></table>';
},

hospitals:function(){
  if(!D.hospitals)return'<p>Loading...</p>';
  const em=D.hospitals.hospitals.filter(h=>h.emergency_level>=4).sort((a,b)=>a.distance_km-b.distance_km);
  const cl=D.hospitals.hospitals.filter(h=>h.type==='clinic').sort((a,b)=>a.distance_km-b.distance_km);
  const ph=D.hospitals.hospitals.filter(h=>h.type==='pharmacy').sort((a,b)=>a.distance_km-b.distance_km);
  let html='<div class="med-emergency-banner"><h3>🚨 '+tr('nearby_hospitals')+'</h3><p>Based on emergency level, nearest hospitals shown first.</p></div>';
  html+='<h4>🏥 Emergency Hospitals</h4>'+em.map(h=>hhCard(h)).join('');
  html+='<h4>🏨 '+tr('nearby_clinics')+'</h4>'+cl.map(h=>hhCard(h)).join('');
  html+='<h4>💊 '+tr('nearby_pharmacies')+'</h4>'+ph.map(h=>hhCard(h)).join('');
  html+='<h4>🚑 '+tr('ambulance')+'</h4><div class="med-grid-2">'+D.hospitals.ambulance_contacts.map(a=>'<a href="tel:'+a.number+'" class="med-btn danger">'+a.name+': '+a.number+'</a>').join('')+'</div>';
  return html;
},

doctors:function(){
  if(!D.doctors)return'<p>Loading...</p>';
  return '<div class="med-field"><label>Filter by symptom</label><input id="dSym" placeholder="e.g. chest pain"></div>'+
  '<button class="med-btn" onclick="window.hh.fDoc()">Find Doctors</button>'+
  '<div id="dRes">'+D.doctors.specialties.map(s=>docCard(s)).join('')+'</div>';
},

emergency:function(){
  return '<div class="med-emergency-banner"><h3>🚨 '+tr('emergency_detected')+'</h3><p>If you have any of these symptoms, seek immediate help.</p></div>'+
  '<div class="med-grid-2">'+
  '<div class="med-card" style="border-color:rgba(255,77,77,0.4)"><h4>⚠️ Chest Pain</h4><p>Could indicate heart attack. Call emergency immediately.</p><button class="med-btn danger" onclick="window.hh.emPop(\'Chest Pain\')">Get Help</button></div>'+
  '<div class="med-card" style="border-color:rgba(255,77,77,0.4)"><h4>⚠️ Breathing Difficulty</h4><p>Sit upright, stay calm. Use inhaler if asthmatic. Call 108.</p><button class="med-btn danger" onclick="window.hh.emPop(\'Breathing Difficulty\')">Get Help</button></div>'+
  '<div class="med-card" style="border-color:rgba(255,77,77,0.4)"><h4>⚠️ Severe Bleeding</h4><p>Apply direct pressure. Elevate wound. Call emergency.</p><button class="med-btn danger" onclick="window.hh.emPop(\'Severe Bleeding\')">Get Help</button></div>'+
  '<div class="med-card" style="border-color:rgba(255,77,77,0.4)"><h4>⚠️ High Fever</h4><p>Above 103F / 39.4C. Cool compress, fluids, see doctor.</p><button class="med-btn danger" onclick="window.hh.emPop(\'High Fever\')">Get Help</button></div>'+
  '<div class="med-card" style="border-color:rgba(255,77,77,0.4)"><h4>⚠️ Unconsciousness</h4><p>Check breathing. Recovery position. Call 108 immediately.</p><button class="med-btn danger" onclick="window.hh.emPop(\'Unconsciousness\')">Get Help</button></div>'+
  '<div class="med-card" style="border-color:rgba(255,77,77,0.4)"><h4>⚠️ Severe Weakness</h4><p>Could be stroke. Note time of onset. Rush to hospital.</p><button class="med-btn danger" onclick="window.hh.emPop(\'Severe Weakness\')">Get Help</button></div>'+
  '</div>'+
  '<div class="med-card" style="margin-top:14px"><h4>'+tr('first_aid')+'</h4><ul class="med-list"><li>Stay calm. Do not panic.</li><li>Call emergency: <a href="tel:112" class="med-btn danger small">112</a> <a href="tel:108" class="med-btn danger small">108</a></li><li>Keep patient comfortable.</li><li>Do not give food/drink if unconscious.</li><li>Note symptoms and timing.</li></ul></div>';
},

medicine:function(){
  return '<div class="med-form-grid">'+
  '<div class="med-field"><label>'+tr('medicine_name')+'</label><input id="m_name"></div>'+
  '<div class="med-field"><label>'+tr('dosage')+'</label><input id="m_dose" placeholder="e.g. 1 tablet"></div>'+
  '<div class="med-field"><label>'+tr('time')+'</label><input id="m_time" type="time"></div>'+
  '<div class="med-field"><label>Type</label><select id="m_type"><option>Medicine</option><option>'+tr('water_reminder')+'</option><option>'+tr('appointment_reminder')+'</option></select></div>'+
  '</div>'+
  '<button class="med-btn" onclick="window.hh.addMed()" style="margin-top:10px">'+tr('add_reminder')+'</button>'+
  '<h4 style="margin-top:16px">Active Reminders</h4>'+
  '<table class="med-table"><thead><tr><th>'+tr('medicine_name')+'</th><th>'+tr('dosage')+'</th><th>'+tr('time')+'</th><th>Type</th><th></th></tr></thead><tbody>'+
  mr.map((m,i)=>'<tr><td>'+m.name+'</td><td>'+m.dose+'</td><td>'+m.time+'</td><td>'+m.type+'</td><td><button class="med-btn danger small" onclick="window.hh.delMed('+i+')">Del</button></td></tr>').join('')+
  '</tbody></table>';
},

reports:function(){
  return '<div class="med-form-grid">'+
  '<button class="med-btn" onclick="window.hh.genRep(\'symptom\')">Symptom Report</button>'+
  '<button class="med-btn" onclick="window.hh.genRep(\'diagnosis\')">Diagnosis Report</button>'+
  '<button class="med-btn" onclick="window.hh.genRep(\'treatment\')">Treatment Summary</button>'+
  '<button class="med-btn" onclick="window.hh.genRep(\'medicine\')">Medicine Report</button>'+
  '<button class="med-btn" onclick="window.hh.genRep(\'history\')">Health History</button>'+
  '</div>'+
  '<div id="rOut"></div>';
},

diet:function(){
  if(!D.diet_plans)return'<p>Loading...</p>';
  return Object.entries(D.diet_plans).map(([k,v])=>'<div class="med-card"><h4>'+v.title+'</h4><ul class="med-list">'+
  Object.entries(v).filter(([kk])=>kk!=='title'&&kk!=='note').map(([kk,vv])=>'<li><strong>'+kk+':</strong> '+vv+'</li>').join('')+
  '</ul><p class="med-muted">'+(v.note||'')+'</p></div>').join('');
},

fitness:function(){
  if(!D.fitness)return'<p>Loading...</p>';
  let h='<div class="med-dashboard-grid"><div class="med-dash-card"><h4>'+tr('walking_goal')+'</h4><div class="value">'+D.fitness.steps_goal+'</div><div class="sub">steps/day</div></div>';
  h+='<h4>Workouts</h4>'+D.fitness.workouts.map(w=>'<div class="med-card"><h4>'+w.name+' ('+w.minutes+' min)</h4><ol>'+w.steps.map(s=>'<li>'+s+'</li>').join('')+'</ol></div>').join('');
  h+='<h4>Yoga & Stretching</h4><div class="med-card"><ul class="med-list"><li>Cat-Cow Stretch: 5 min</li><li>Child\'s Pose: 3 min</li><li>Downward Dog: 3 min</li><li>Tree Pose: 2 min each side</li><li>Savasana: 5 min</li></ul></div>';
  h+='<h4>Home Workout</h4><div class="med-card"><ul class="med-list"><li>Jumping jacks: 30 sec</li><li>Push-ups: 10 reps x 2</li><li>Squats: 15 reps x 2</li><li>Plank: 30 sec x 2</li><li>Lunges: 10 each leg</li></ul></div>';
  h+='<h4>Stress Relief</h4><div class="med-card"><ul class="med-list"><li>Neck rolls: 1 min</li><li>Shoulder shrugs: 1 min</li><li>Deep breathing: 3 min</li><li>Progressive muscle relaxation: 5 min</li></ul></div>';
  return h;
},

mental:function(){
  if(!D.meditation)return'<p>Loading...</p>';
  return '<div class="med-dashboard-grid">'+
  '<div class="med-dash-card"><h4>'+tr('mood_tracker')+'</h4><div class="med-grid-3"><button class="med-btn" onclick="window.hh.mood(1)">😢</button><button class="med-btn" onclick="window.hh.mood(2)">😟</button><button class="med-btn" onclick="window.hh.mood(3)">😐</button><button class="med-btn" onclick="window.hh.mood(4)">🙂</button><button class="med-btn" onclick="window.hh.mood(5)">😄</button></div><div id="moodRes" class="sub"></div>'+
  '<div class="med-dash-card"><h4>'+tr('stress_checker')+'</h4><p class="sub">Rate your stress 1-10</p><input type="range" min="1" max="10" id="stressR" oninput="window.hh.stress(this.value)"><div id="stressRes" class="sub"></div>'+
  '</div>'+
  '<div class="med-card"><h4>'+tr('positive_tips')+'</h4><ul class="med-list">'+D.meditation.stress_tips.map(t=>'<li>'+t+'</li>').join('')+'</ul></div>'+
  '<div class="med-card"><h4>'+tr('meditation')+'</h4><ul class="med-list">'+D.meditation.meditation_short.map(m=>'<li>'+m+'</li>').join('')+'</ul></div>'+
  '<div class="med-card"><h4>'+tr('anxiety_support')+'</h4><p>'+D.meditation.disclaimer+'</p><ul class="med-list">'+D.meditation.mood_prompts.map(p=>'<li>'+p+'</li>').join('')+'</ul></div>';
},

bmi:function(){
  return '<div class="med-form-grid">'+
  '<div class="med-field"><label>'+tr('weight')+'</label><input type="number" id="b_w" placeholder="kg"></div>'+
  '<div class="med-field"><label>'+tr('height')+'</label><input type="number" id="b_h" placeholder="cm"></div>'+
  '</div>'+
  '<button class="med-btn" onclick="window.hh.bmi()" style="margin-top:10px">'+tr('calculate')+'</button>'+
  '<div id="bmiRes" style="margin-top:14px"></div>';
},

water:function(){
  const pct=Math.min(100,Math.round((wt.c/wt.g)*100));
  return '<div class="med-dash-card"><h4>'+tr('water_intake')+'</h4><div class="value">'+wt.c+'</div><div class="sub">/ '+wt.g+' '+tr('glasses')+'</div>'+
  '<div class="med-progress-wrap"><div class="med-progress"><i style="width:'+pct+'%"></i></div>'+
  '<div style="display:flex;gap:10px;margin-top:10px;">'+
  '<button class="med-btn" onclick="window.hh.addWater(1)">+1 Glass</button>'+
  '<button class="med-btn secondary" onclick="window.hh.addWater(-1)">-1</button>'+
  '<button class="med-btn secondary" onclick="window.hh.resetWater()">Reset</button>'+
  '</div>'+
  '<p class="med-muted">Drink water every 2 hours for optimal hydration.</p></div>';
},

sleep:function(){
  return '<div class="med-form-grid">'+
  '<div class="med-field"><label>'+tr('sleep_hours')+'</label><input type="number" id="s_h" step="0.5" placeholder="e.g. 7.5"></div>'+
  '<div class="med-field"><label>'+tr('sleep_quality')+'</label><select id="s_q"><option>'+tr('poor')+'</option><option>'+tr('average')+'</option><option>'+tr('good')+'</option><option>'+tr('excellent')+'</option></select></div>'+
  '</div>'+
  '<button class="med-btn" onclick="window.hh.addSleep()" style="margin-top:10px">'+tr('save_vitals')+'</button>'+
  '<h4 style="margin-top:16px">Sleep Log</h4>'+
  '<table class="med-table"><thead><tr><th>Date</th><th>'+tr('sleep_hours')+'</th><th>'+tr('sleep_quality')+'</th><th></th></tr></thead><tbody>'+
  sl.map((s,i)=>'<tr><td>'+s.date+'</td><td>'+s.h+'</td><td>'+s.q+'</td><td><button class="med-btn danger small" onclick="window.hh.delSleep('+i+')">Del</button></td></tr>').join('')+
  '</tbody></table>'+
  '<div class="med-card" style="margin-top:14px"><h4>Sleep Suggestions</h4><ul class="med-list"><li>Maintain consistent sleep schedule</li><li>Avoid screens 1 hour before bed</li><li>Keep room cool and dark</li><li>No caffeine after 4 PM</li><li>Read or meditate before sleep</li></ul></div>';
},

face_login:function(){
  return '<div class="med-grid-2">'+
  '<video id="faceVideo" class="face-video" width="320" height="240" autoplay muted playsinline></video>'+
  '<canvas id="faceCanvas" width="320" height="240" style="border:1px solid var(--border);border-radius:8px;"></canvas>'+
  '</div>'+
  '<div class="med-field"><label>Action</label><select id="fAct"><option value="detect">Detect Face</option><option value="register">Register New</option><option value="recognize">Recognize</option><option value="emotion">Emotion Detection</option></select></div>'+
  '<div class="med-field"><input id="fName" placeholder="Name"><textarea id="fData" placeholder="Health notes" rows="2"></textarea></div>'+
  '<button class="med-btn" onclick="window.hh.faceRun()">Run</button>'+
  '<div id="fStat" class="pill" style="margin-top:10px">Ready</div>'+
  '<div id="fRes"></div>'+
  '<div id="fProfiles" style="margin-top:14px"></div>';
},

tips:function(){
  if(!D.health_tips)return'<p>Loading...</p>';
  const s=new Date().getMonth();const season=s>=2&&s<=4?'summer':s>=5&&s<=7?'monsoon':'winter';
  return '<div class="med-card"><h4>💡 '+tr('daily_tip')+'</h4><ul class="med-list">'+D.health_tips.daily_tips.map(t=>'<li>'+t+'</li>').join('')+'</ul></div>'+
  '<div class="med-card"><h4>🌡️ '+tr('seasonal_prevention')+' ('+season+')</h4><ul class="med-list">'+D.health_tips.seasonal_prevention[season].map(t=>'<li>'+t+'</li>').join('')+'</ul></div>'+
  '<div class="med-card"><h4>🛡️ '+tr('immunity_boosting')+'</h4><ul class="med-list">'+D.health_tips.immunity_boosting.map(t=>'<li>'+t+'</li>').join('')+'</ul></div>'+
  '<div class="med-card"><h4>🔬 '+tr('preventive_care')+'</h4><ul class="med-list">'+D.health_tips.preventive_care.map(t=>'<li>'+t+'</li>').join('')+'</ul></div>';
},

records:function(){
  return '<div class="med-field"><label>'+tr('prescriptions')+' / '+tr('test_results')+' / '+tr('doctor_notes')+'</label><textarea id="r_text" rows="3" placeholder="Enter record details..."></textarea></div>'+
  '<div class="med-field"><label>Record Type</label><select id="r_type"><option>'+tr('prescriptions')+'</option><option>'+tr('test_results')+'</option><option>'+tr('doctor_notes')+'</option><option>'+tr('medicine_history')+'</option></select></div>'+
  '<button class="med-btn" onclick="window.hh.addRec()">'+tr('save_vitals')+'</button>'+
  '<h4 style="margin-top:16px">Stored Records</h4>'+
  '<table class="med-table"><thead><tr><th>Type</th><th>Details</th><th>Date</th><th></th></tr></thead><tbody>'+
  mdr.map((r,i)=>'<tr><td>'+r.type+'</td><td>'+(r.text.substring(0,40)+'...')+'</td><td>'+r.date+'</td><td><button class="med-btn danger small" onclick="window.hh.delRec('+i+')">Del</button></td></tr>').join('')+
  '</tbody></table>';
},

family:function(){
  return '<div class="med-form-grid">'+
  '<div class="med-field"><label>Name</label><input id="f_p_name"></div>'+
  '<div class="med-field"><label>Relation</label><select id="f_p_rel"><option>Parent</option><option>Child</option><option>Spouse</option><option>Other</option></select></div>'+
  '<div class="med-field"><label>'+tr('age')+'</label><input type="number" id="f_p_age"></div>'+
  '<div class="med-field"><label>'+tr('blood_group')+'</label><select id="f_p_bg"><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>O+</option><option>O-</option><option>AB+</option><option>AB-</option></select></div>'+
  '<div class="med-field" style="grid-column:1/-1"><label>'+tr('medical_history')+'</label><textarea id="f_p_hist" rows="2"></textarea></div>'+
  '</div>'+
  '<button class="med-btn" onclick="window.hh.addFam()" style="margin-top:10px">Add Family Member</button>'+
  '<h4 style="margin-top:16px">Family Members</h4>'+
  '<div class="med-grid-2">'+fp.map((f,i)=>'<div class="med-card"><h4>'+f.name+' ('+f.relation+')</h4><p>'+f.age+' yrs | '+f.blood_group+'</p><p class="med-muted">'+(f.history||'')+'</p><button class="med-btn danger small" onclick="window.hh.delFam('+i+')">Remove</button></div>').join('')+'</div>';
},

language:function(){
  return '<div class="med-card"><h4>Select Language</h4>'+
  '<div style="display:flex;gap:12px;flex-wrap:wrap;">'+
  '<button class="med-btn '+(cl==='en'?'active':'')+'" onclick="window.hh.setLang(\'en\')">English</button>'+
  '<button class="med-btn '+(cl==='hi'?'active':'')+'" onclick="window.hh.setLang(\'hi\')">हिन्दी (Hindi)</button>'+
  '</div>'+
  '<p class="med-muted">Current: '+(cl==='hi'?'हिन्दी':'English')+'</p></div>';
},

settings:function(){
  return '<div class="med-card"><h4>Theme</h4>'+
  '<div class="med-toggle" onclick="window.hh.toggleDark()">'+
  '<div class="med-toggle-switch '+(dm?'on':'')+'"></div>'+
  '<span>'+(dm?tr('dark_mode'):tr('light_mode'))+'</span>'+
  '</div></div>'+
  '<div class="med-card"><h4>Data Management</h4>'+
  '<button class="med-btn" onclick="window.hh.exportData()">'+tr('export_data')+'</button>'+
  '<button class="med-btn secondary" onclick="window.hh.importData()">'+tr('import_data')+'</button>'+
  '<input type="file" id="impFile" style="display:none" onchange="window.hh.doImport(this)">'+
  '</div>'+
  '<div class="med-card"><h4>Browser '+tr('notifications')+'</h4>'+
  '<button class="med-btn" onclick="window.hh.reqNotify()">Request Permission</button>'+
  '</div>';
}
};

// Helper: hospital card
function hhCard(h){
  return '<div class="med-place-card"><div><h5>'+h.name+'</h5><div class="meta">'+h.address+'<br>📞 '+h.phone+'<br>⏰ '+(h.open_24h?'24/7':'Day hours')+' | 🚗 '+h.distance_km+'km</div></div><span class="badge '+(h.emergency_level>=4?'emergency':'')+'">'+h.type.toUpperCase()+'</span></div>';
}

// Helper: doctor specialty card
function docCard(s){
  return '<div class="med-card"><h4>'+s.name+' / '+s.hi_name+'</h4><p class="med-muted">Symptoms: '+s.symptoms.join(', ')+'</p><div class="med-grid-2">'+s.doctors.map(d=>'<div class="med-place-card"><div><h5>'+d.name+'</h5><div class="meta">'+d.clinic+'<br>'+d.address+'<br>📞 '+d.phone+'<br>⏰ '+d.timing+'</div></div><span class="badge">⭐ '+d.rating+'</span></div>').join('')+'</div></div>';
}

// After-render attach events
const at={
  symptoms:function(){var el=document.getElementById('sSearch');if(el)el.addEventListener('keypress',function(e){if(e.key==='Enter')window.hh.sp();});},
  reports:function(){},
  face_login:function(){initFaceVideo();setTimeout(renderFaceProfiles,500);}
};

// ============ ACTION FUNCTIONS ============

window.hh={

// Profile
saveProfile:function(){
  cp={full_name:gv('p_name'),age:gv('p_age'),gender:gv('p_gender'),blood_group:gv('p_bg'),mobile:gv('p_mobile'),emergency_contact:gv('p_ec'),address:gv('p_addr'),allergies:gv('p_all'),existing_diseases:gv('p_dis'),medical_history:gv('p_hist'),previous_surgeries:gv('p_surg'),current_medications:gv('p_med')};
  sv('profile',cp);
  alert('Profile saved!');
  rt('profile');
},
loadProfile:function(){ldLS();rt('profile');},
clearProfile:function(){if(confirm('Clear profile?')){localStorage.removeItem('hh_profile');cp=null;rt('profile');}},

// Symptoms
sp:function(){
  var q=gv('sSearch').toLowerCase();
  var r=D.conditions?D.conditions.filter(function(c){return c.name.toLowerCase().includes(q)||c.symptoms.some(function(s){return s.toLowerCase().includes(q);});}):[];
  var d=document.getElementById('sRes');
  if(!d)return;
  if(r.length){
    d.innerHTML=r.slice(0,8).map(function(c){
      return '<div class="med-card"><strong>'+c.name+'</strong> '+(c.emergency?'<span style="color:red">EMERGENCY</span>':'')+'<ul>'+c.symptoms.map(function(s){return '<li>'+s+'</li>';}).join('')+'</ul><p><strong>Causes:</strong> '+c.causes.join(', ')+'</p><p><strong>Treatment:</strong> '+c.treatment.join(', ')+'</p><p><strong>Advice:</strong> '+c.advice.join(', ')+'</p></div>';
    }).join('');
  }else{
    d.innerHTML='<p class="med-muted">No matching conditions found. Try different keywords.</p>';
  }
},

// History
addHist:function(){
  var sym=gv('h_sym'),cond=gv('h_cond'),treat=gv('h_treat'),stat=gv('h_stat');
  if(!sym)return alert('Enter symptom');
  sh.push({symptom:sym,condition:cond,treatment:treat,status:stat,date:new Date().toLocaleDateString()});
  sv('history',sh);
  rt('history');
},
delHist:function(i){sh.splice(i,1);sv('history',sh);rt('history');},

// Doctors
fDoc:function(){
  var q=gv('dSym').toLowerCase();
  var res=D.doctors?D.doctors.specialties.filter(function(s){return s.symptoms.some(function(sym){return sym.toLowerCase().includes(q);})||s.name.toLowerCase().includes(q);}):[];
  var d=document.getElementById('dRes');
  if(d)d.innerHTML=res.length?res.map(docCard).join(''):'<p class="med-muted">No matching specialties. Try symptoms like chest pain, fever, headache.</p>';
},

// Emergency
emPop:function(type){
  var overlay=document.getElementById('medicalEmergency');
  if(!overlay)return;
  overlay.removeAttribute('hidden');
  var note=overlay.querySelector('.med-em-note');
  if(note)note.textContent='Emergency: '+type+' - Seek immediate medical attention!';
},

// Medicine
addMed:function(){
  var name=gv('m_name'),dose=gv('m_dose'),time=gv('m_time'),type=gv('m_type');
  if(!name||!time)return alert('Enter medicine name and time');
  mr.push({name:name,dose:dose,time:time,type:type});
  sv('reminders',mr);
  rt('medicine');
},
delMed:function(i){mr.splice(i,1);sv('reminders',mr);rt('medicine');},

// Reports
genRep:function(type){
  var out=document.getElementById('rOut');
  if(!out)return;
  var html='<div class="med-rx-print" style="margin-top:12px;padding:16px;border:1px dashed rgba(255,255,255,0.2);border-radius:12px;background:#fff;color:#111;font-family:Georgia,serif;">';
  html+='<h3>Health Report - '+type.toUpperCase()+'</h3>';
  html+='<p><strong>Date:</strong> '+new Date().toLocaleString()+'</p>';
  html+='<p><strong>Patient:</strong> '+(cp?cp.full_name:'N/A')+'</p>';
  if(type==='symptom'){
    html+='<h4>Symptoms</h4><ul>'+sh.map(function(h){return '<li>'+h.symptom+' ('+h.status+') - '+h.date+'</li>';}).join('')+'</ul>';
  }else if(type==='diagnosis'){
    html+='<h4>Diagnoses</h4><ul>'+sh.map(function(h){return '<li>'+h.condition+' - '+h.symptom+'</li>';}).join('')+'</ul>';
  }else if(type==='treatment'){
    html+='<h4>Treatments</h4><ul>'+sh.map(function(h){return '<li>'+h.treatment+' for '+h.symptom+'</li>';}).join('')+'</ul>';
  }else if(type==='medicine'){
    html+='<h4>Medicines</h4><ul>'+mr.map(function(m){return '<li>'+m.name+' '+m.dose+' at '+m.time+' ('+m.type+')</li>';}).join('')+'</ul>';
  }else if(type==='history'){
    html+='<h4>Full History</h4>'+sh.map(function(h){return '<p><strong>'+h.date+'</strong><br>Symptom: '+h.symptom+'<br>Condition: '+h.condition+'<br>Treatment: '+h.treatment+'<br>Status: '+h.status+'</p>';}).join('<hr>');
  }
  html+='<p style="font-size:11px;color:#666;margin-top:16px;">Disclaimer: This is an educational report, not a medical diagnosis.</p>';
  html+='<button class="med-btn" onclick="window.hh.printRep()">Print / Save PDF</button>';
  html+='</div>';
  out.innerHTML=html;
},
printRep:function(){
  window.print();
},

// BMI
bmi:function(){
  var w=parseFloat(gv('b_w')),h=parseFloat(gv('b_h'));
  if(!w||!h)return alert('Enter weight and height');
  var bmi=(w/((h/100)*(h/100))).toFixed(1);
  var cat=bmi<18.5?tr('underweight'):bmi<25?tr('normal'):bmi<30?tr('overweight'):tr('obese');
  var color=bmi<18.5?'#f59e0b':bmi<25?'#34d399':bmi<30?'#f97316':'#ef4444';
  document.getElementById('bmiRes').innerHTML='<div class="med-dash-card"><div class="value" style="color:'+color+'">'+bmi+'</div><div class="sub">'+cat+'</div></div>';
},

// Water
addWater:function(n){
  wt.c=Math.max(0,wt.c+n);
  sv('water',wt);
  rt('water');
},
resetWater:function(){
  wt.c=0;
  sv('water',wt);
  rt('water');
},

// Sleep
addSleep:function(){
  var h=gv('s_h'),q=gv('s_q');
  if(!h)return alert('Enter sleep hours');
  sl.push({h:h,q:q,date:new Date().toLocaleDateString()});
  sv('sleep',sl);
  rt('sleep');
},
delSleep:function(i){sl.splice(i,1);sv('sleep',sl);rt('sleep');},

// Mental health
mood:function(n){
  var msgs=['Very sad. Consider talking to someone.','Feeling down. Take a short walk.','Neutral. Practice gratitude.','Good mood! Keep it up.','Excellent! Share your positivity!'];
  var el=document.getElementById('moodRes');
  if(el)el.innerHTML='<p style="color:var(--medical-accent);margin-top:8px;">'+msgs[n-1]+'</p>';
},
stress:function(v){
  var el=document.getElementById('stressRes');
  if(!el)return;
  var msg=v<4?'Low stress - great!':v<7?'Moderate stress. Try breathing exercises.':'High stress! Take a break, meditate, or talk to someone.';
  el.innerHTML='<p style="color:'+(v<4?'#34d399':v<7?'#f59e0b':'#ef4444')+'">Level '+v+': '+msg+'</p>';
},

// Records
addRec:function(){
  var text=gv('r_text'),type=gv('r_type');
  if(!text)return alert('Enter record details');
  mdr.push({text:text,type:type,date:new Date().toLocaleDateString()});
  sv('records',mdr);
  rt('records');
},
delRec:function(i){mdr.splice(i,1);sv('records',mdr);rt('records');},

// Family
addFam:function(){
  var name=gv('f_p_name'),rel=gv('f_p_rel'),age=gv('f_p_age'),bg=gv('f_p_bg'),hist=gv('f_p_hist');
  if(!name)return alert('Enter name');
  fp.push({name:name,relation:rel,age:age,blood_group:bg,history:hist});
  sv('family',fp);
  rt('family');
},
delFam:function(i){fp.splice(i,1);sv('family',fp);rt('family');},

// Language
setLang:function(l){
  cl=l;
  localStorage.setItem('hh_lang',cl);
  re();
},

// Theme
toggleDark:function(){
  dm=!dm;
  localStorage.setItem('hh_dark',dm);
  applyTheme();
  rt('settings');
},

// Data export/import
exportData:function(){
  var data={profile:cp,history:sh,reminders:mr,water:wt,sleep:sl,records:mdr,family:fp,lang:cl,dark:dm};
  var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='health-hub-backup-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();
},
importData:function(){
  document.getElementById('impFile').click();
},
doImport:function(input){
  var file=input.files[0];
  if(!file)return;
  var reader=new FileReader();
  reader.onload=function(e){
    try{
      var data=JSON.parse(e.target.result);
      if(data.profile!==undefined){cp=data.profile;sv('profile',cp);}
      if(data.history!==undefined){sh=data.history;sv('history',sh);}
      if(data.reminders!==undefined){mr=data.reminders;sv('reminders',mr);}
      if(data.water!==undefined){wt=data.water;sv('water',wt);}
      if(data.sleep!==undefined){sl=data.sleep;sv('sleep',sl);}
      if(data.records!==undefined){mdr=data.records;sv('records',mdr);}
      if(data.family!==undefined){fp=data.family;sv('family',fp);}
      if(data.lang){cl=data.lang;localStorage.setItem('hh_lang',cl);}
      if(data.dark!==undefined){dm=data.dark;localStorage.setItem('hh_dark',dm);applyTheme();}
      ldLS();
      alert('Data imported successfully!');
      re();
    }catch(err){alert('Import failed: invalid file');}
  };
  reader.readAsText(file);
  input.value='';
},

// Notifications
reqNotify:function(){
  if(!('Notification' in window)){alert('Notifications not supported');return;}
  Notification.requestPermission().then(function(p){alert('Notification permission: '+p);});
},

// Face recognition
faceRun:function(){
  var act=gv('fAct');
  var stat=document.getElementById('fStat');
  var res=document.getElementById('fRes');
  if(stat)stat.textContent='Processing...';
  if(act==='detect'){
    detectFace().then(function(r){if(res)res.innerHTML='<p>'+JSON.stringify(r)+'</p>';if(stat)stat.textContent='Done';});
  }else if(act==='register'){
    registerFace().then(function(r){if(res)res.innerHTML='<p>Registered: '+r+'</p>';if(stat)stat.textContent='Done';renderFaceProfiles();});
  }else if(act==='recognize'){
    recognizeFace().then(function(r){if(res)res.innerHTML='<p>Recognized: '+(r?r.name:'No match')+'</p>';if(stat)stat.textContent='Done';});
  }else if(act==='emotion'){
    detectEmotion().then(function(r){if(res)res.innerHTML='<p>Emotions: '+(r?r.map(function(e){return e.expression+':'+(e.probability*100).toFixed(0)+'%';}).join(', '):'None')+'</p>';if(stat)stat.textContent='Done';});
  }
}
};

// ============ FACE API HELPERS ============

function initFaceVideo(){
  var video=document.getElementById('faceVideo');
  if(!video)return;
  if(faceVideoStream){video.srcObject=faceVideoStream;startFaceTracking();return;}
  navigator.mediaDevices.getUserMedia({video:true}).then(function(stream){
    faceVideoStream=stream;
    video.srcObject=stream;
    startFaceTracking();
  }).catch(function(e){console.log('Face camera denied',e);});
}

function stopFaceVideo(){
  stopFaceTracking();
}

async function loadFaceModels(){
  if(faceModelsLoaded)return;
  try{
    var base='https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
    await faceapi.nets.tinyFaceDetector.loadFromUri(base);
    await faceapi.nets.faceLandmark68Net.loadFromUri(base);
    await faceapi.nets.faceRecognitionNet.loadFromUri(base);
    await faceapi.nets.faceExpressionNet.loadFromUri(base);
    faceModelsLoaded=true;
    console.log('Face models loaded');
  }catch(e){console.error('Face model load failed',e);}
}

function startFaceTracking(){
  if(faceTrackingInterval)return;
  var video=document.getElementById('faceVideo');
  var canvas=document.getElementById('faceCanvas');
  if(!video||!canvas)return;
  faceCanvasCtx=canvas.getContext('2d');
  function loop(){
    if(!faceTrackingInterval)return;
    faceTrackingInterval=requestAnimationFrame(loop);
    if(video.paused||video.ended||!faceModelsLoaded)return;
    detectAndDraw(video,canvas);
  }
  faceTrackingInterval=requestAnimationFrame(loop);
}

function stopFaceTracking(){
  if(faceTrackingInterval){
    cancelAnimationFrame(faceTrackingInterval);
    faceTrackingInterval=null;
  }
}

async function detectAndDraw(video,canvas){
  if(!faceModelsLoaded)return;
  try{
    var detections=await faceapi.detectAllFaces(video,new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceExpressions();
    var dims=faceapi.matchDimensions(canvas,{width:video.videoWidth||320,height:video.videoHeight||240},true);
    var resized=faceapi.resizeResults(detections,dims);
    faceCanvasCtx.clearRect(0,0,canvas.width,canvas.height);
    faceapi.draw.drawDetections(canvas,resized);
    faceapi.draw.drawFaceLandmarks(canvas,resized);
    faceapi.draw.drawFaceExpressions(canvas,resized,0.4);
  }catch(e){/* silent */}
}

async function detectFace(){
  await loadFaceModels();
  var video=document.getElementById('faceVideo');
  if(!video||!faceModelsLoaded)return null;
  var detections=await faceapi.detectAllFaces(video,new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks();
  return detections;
}

async function registerFace(){
  await loadFaceModels();
  var video=document.getElementById('faceVideo');
  var canvas=document.getElementById('faceCanvas');
  var name=gv('fName')||'Unknown';
  var data=gv('fData');
  if(!video||!faceModelsLoaded)return 'Models not loaded';
  try {
    var detection=await faceapi.detectSingleFace(video,new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
    if(!detection)return 'No face detected';
    var users=JSON.parse(localStorage.getItem('hh_face_users')||'[]');
    var image=null;
    if(canvas){
      var temp=document.createElement('canvas');
      temp.width=video.videoWidth||320;
      temp.height=video.videoHeight||240;
      temp.getContext('2d').drawImage(video,0,0,temp.width,temp.height);
      image=temp.toDataURL('image/jpeg',0.7);
    }
    var user={name:name,descriptor:Array.from(detection.descriptor),data:data,image:image,ts:Date.now()};
    users.push(user);
    localStorage.setItem('hh_face_users',JSON.stringify(users));
    syncFaceUsers();
    window.currentUser=user;
    return name;
  } catch(e) {
    console.error('Register error', e);
    return 'Detection failed';
  }
}

async function recognizeFace(){
  await loadFaceModels();
  var video=document.getElementById('faceVideo') || document.getElementById('camera');
  if(!video||!faceModelsLoaded)return null;
  try {
    var users=JSON.parse(localStorage.getItem('hh_face_users')||'[]');
    if(!users.length)return null;
    var detection=await faceapi.detectSingleFace(video,new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
    if(!detection)return null;
    var best=null,bestDist=Infinity;
    var desc=new Float32Array(detection.descriptor);
    users.forEach(function(u){
      var d=euclideanDistance(desc,new Float32Array(u.descriptor));
      if(d<bestDist){bestDist=d;best=u;}
    });
    if(bestDist<0.5){
      window.currentUser=best;
      syncFaceUsers();
      return best;
    }
    return null;
  } catch(e) {
    console.error('Recognize error', e);
    return null;
  }
}

async function detectEmotion(){
  await loadFaceModels();
  var video=document.getElementById('faceVideo');
  if(!video||!faceModelsLoaded)return null;
  var detection=await faceapi.detectSingleFace(video,new faceapi.TinyFaceDetectorOptions()).withFaceExpressions();
  if(!detection||!detection.expressions)return null;
  return faceapi.utils.extractResults(detection.expressions);
}

function euclideanDistance(a,b){
  var sum=0;
  for(var i=0;i<a.length;i++)sum+=Math.pow(a[i]-b[i],2);
  return Math.sqrt(sum);
}

// ============ AUTO FACE SCAN (startup + medical hub) ============

window.autoFaceScan=async function(callback){
  if(!callback)callback=function(){};
  try{
    await loadFaceModels();
    var video=document.getElementById('faceVideo');
    var fallback=document.getElementById('camera');
    var target=video||fallback;
    if(!target||!target.srcObject){
      console.log('AutoFaceScan: no video available');
      callback(null);
      return;
    }
    var detection=await faceapi.detectSingleFace(target,new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
    if(!detection){
      callback(null);
      return;
    }
    var users=JSON.parse(localStorage.getItem('hh_face_users')||'[]');
    if(!users.length){
      callback(null);
      return;
    }
    var best=null,bestDist=Infinity;
    var desc=new Float32Array(detection.descriptor);
    users.forEach(function(u){
      var d=euclideanDistance(desc,new Float32Array(u.descriptor));
      if(d<bestDist){bestDist=d;best=u;}
    });
    if(bestDist<0.6){
      window.currentUser=best;
      var greeting='Hello welcome back '+best.name;
      if(window.__PIKA_API__&&window.__PIKA_API__.speak){
        window.__PIKA_API__.speak(greeting);
      }else if(window.speechSynthesis){
        var u=new SpeechSynthesisUtterance(greeting);
        u.rate=1.0;u.pitch=1.0;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
      callback(best);
    }else{
      callback(null);
    }
  }catch(e){
    console.error('Auto face scan error:',e);
    callback(null);
  }
};

// ============ PROFILE MANAGEMENT ============

function getFaceUsers(){
  try{return JSON.parse(localStorage.getItem('hh_face_users')||'[]');}catch{return [];}
}

function renderFaceProfiles(){
  var container=document.getElementById('fProfiles');
  if(!container)return;
  var users=getFaceUsers();
  if(!users.length){
    container.innerHTML='<p class="med-muted">No registered faces.</p>';
    return;
  }
  container.innerHTML='<h4>Saved Profiles</h4>'+users.map(function(u,i){
    return '<div class="med-profile-row">'+
      '<span><strong>'+u.name+'</strong> <small>'+new Date(u.ts).toLocaleDateString()+'</small></span>'+
      '<div>'+
      '<button class="med-btn small" onclick="window.hh.viewFaceProfile('+i+')">View</button> '+
      '<button class="med-btn danger small" onclick="window.hh.delFaceProfile('+i+')">Del</button>'+
      '</div></div>';
  }).join('');
}

window.hh.viewFaceProfile=function(i){
  var users=getFaceUsers();
  var u=users[i];
  if(!u)return;
  var res=document.getElementById('fRes');
  if(!res)return;
  var html='<div class="med-card">';
  html+='<h4>'+u.name+'</h4>';
  if(u.image)html+='<img src="'+u.image+'" style="max-width:120px;border-radius:8px;margin:8px 0;">';
  if(u.data)html+='<p><strong>Health Data:</strong> '+u.data+'</p>';
  html+='<p class="med-muted">Registered: '+new Date(u.ts).toLocaleString()+'</p>';
  html+='</div>';
  res.innerHTML=html;
};

window.hh.delFaceProfile=function(i){
  var users=getFaceUsers();
  if(!confirm('Delete profile for '+users[i].name+'?'))return;
  users.splice(i,1);
  localStorage.setItem('hh_face_users',JSON.stringify(users));
  if(window.currentUser&&window.currentUser.name===users[i]?.name)window.currentUser=null;
  renderFaceProfiles();
};

// ============ THEME ============

function applyTheme(){
  if(dm)document.body.classList.remove('light-mode');
  else document.body.classList.add('light-mode');
}

// ============ INIT ============

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',init);
}else{
  init();
}

})();
