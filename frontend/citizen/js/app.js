(function(){
'use strict';

/* ===================================================================
   CONFIG
   =================================================================== */
const API_BASE = 'http://localhost:8082/api';

/* ===================================================================
   HELPERS
   =================================================================== */
function getToken(){return localStorage.getItem('crime_token')}
function getUser(){try{return JSON.parse(localStorage.getItem('crime_user')||'{}')}catch(e){return {}}}
function setToken(t){localStorage.setItem('crime_token',t)}
function setUser(u){localStorage.setItem('crime_user',JSON.stringify(u))}
function clearAuth(){localStorage.removeItem('crime_token');localStorage.removeItem('crime_user')}
function isLoggedIn(){return !!getToken()}

function apiUrl(path){return API_BASE+path}

function apiHeaders(extra){
  var h=Object.assign({'Content-Type':'application/json'},extra||{});
  var t=getToken();
  if(t)h['Authorization']='Bearer '+t;
  return h;
}

function apiFetch(path,opts){
  opts=opts||{};
  var url=apiUrl(path);
  var headers=apiHeaders(opts.headers);
  if(opts.body instanceof FormData){
    delete headers['Content-Type'];
  }else if(opts.body&&typeof opts.body==='object'&&!(opts.body instanceof FormData)){
    opts.body=JSON.stringify(opts.body);
  }
  return fetch(url,{
    method:opts.method||'GET',
    headers:headers,
    body:opts.body
  }).then(function(r){
    return r.json().then(function(d){
      if(!r.ok||!d.success){
        var msg=d.message||'Request failed';
        return Promise.reject(new Error(msg));
      }
      return d;
    }).catch(function(e){
      if(e instanceof SyntaxError){
        if(!r.ok)return Promise.reject(new Error('Server error ('+r.status+')'));
        return Promise.reject(new Error('Invalid server response'));
      }
      throw e;
    });
  });
}

function apiGet(path){return apiFetch(path,{method:'GET'})}

function apiPost(path,body){
  return apiFetch(path,{method:'POST',body:body});
}

function apiPut(path,body){
  return apiFetch(path,{method:'PUT',body:body});
}

function apiDelete(path){
  return apiFetch(path,{method:'DELETE'});
}

function serializeForm(form){
  var data={};
  var els=form.querySelectorAll('[name]');
  for(var i=0;i<els.length;i++){
    var el=els[i];
    if(el.type==='checkbox'){
      data[el.name]=el.checked;
    }else if(el.type==='radio'){
      if(el.checked)data[el.name]=el.value;
    }else if(el.type==='file'){
      // skip files — handled separately
    }else{
      data[el.name]=el.value;
    }
  }
  return data;
}

function escapeHtml(str){
  var d=document.createElement('div');
  d.textContent=str;
  return d.innerHTML;
}

function formatDate(iso){
  if(!iso)return'';
  var d=new Date(iso);
  return d.toLocaleDateString('en-KE',{
    year:'numeric',month:'short',day:'numeric',
    hour:'2-digit',minute:'2-digit'
  });
}

function formatDateShort(iso){
  if(!iso)return'';
  var d=new Date(iso);
  return d.toLocaleDateString('en-KE',{year:'numeric',month:'short',day:'numeric'});
}

/* ===================================================================
   TOAST SYSTEM
   =================================================================== */
function showToast(message,type){
  type=type||'info';
  var c=document.querySelector('.toast-container');
  if(!c){
    c=document.createElement('div');
    c.className='toast-container';
    document.body.appendChild(c);
  }
  var t=document.createElement('div');
  t.className='toast toast-'+type;
  var icons={success:'\u2713',error:'\u2717',info:'\u2139',warning:'\u26a0'};
  t.innerHTML='<span>'+escapeHtml(message)+'</span><button class="toast-close">&times;</button>';
  t.querySelector('.toast-close').addEventListener('click',function(){t.remove()});
  c.appendChild(t);
  setTimeout(function(){t.remove()},4000);
}

/* ===================================================================
   AUTH
   =================================================================== */
function showAuthError(msg){
  var el=document.querySelector('.auth-error');
  if(el){el.textContent=msg;el.style.display='block'}
}

function hideAuthError(){
  var el=document.querySelector('.auth-error');
  if(el){el.style.display='none'}
}

function showAuthSuccess(msg){
  var el=document.querySelector('.auth-success');
  if(el){el.textContent=msg;el.style.display='block'}
}

function hideAuthSuccess(){
  var el=document.querySelector('.auth-success');
  if(el){el.style.display='none'}
}

function doLogin(e){
  e.preventDefault();
  hideAuthError();hideAuthSuccess();
  var form=document.getElementById('loginForm');
  var data=serializeForm(form);
  var btn=form.querySelector('button[type="submit"]');
  btn.disabled=true;btn.textContent='Signing In...';
  apiPost('/auth/login',data).then(function(res){
    setToken(res.data.token);
    setUser(res.data.user);
    window.location.href='home.html';
  }).catch(function(err){
    showAuthError(err.message);
    btn.disabled=false;btn.textContent='Sign In';
  });
}

function doRegister(e){
  e.preventDefault();
  hideAuthError();hideAuthSuccess();
  var form=document.getElementById('registerForm');
  var data=serializeForm(form);
  if(data.password!==data.confirm_password){
    showAuthError('Passwords do not match');
    return;
  }
  if(data.password.length<6){
    showAuthError('Password must be at least 6 characters');
    return;
  }
  delete data.confirm_password;
  var btn=form.querySelector('button[type="submit"]');
  btn.disabled=true;btn.textContent='Creating Account...';
  apiPost('/auth/register',data).then(function(res){
    showAuthSuccess('Account created! Redirecting...');
    setToken(res.data.token);
    setUser(res.data.user);
    setTimeout(function(){window.location.href='home.html'},800);
  }).catch(function(err){
    showAuthError(err.message);
    btn.disabled=false;btn.textContent='Register';
  });
}

function doLogout(){
  clearAuth();
  window.location.href='index.html';
}

/* ===================================================================
   INDEX PAGE
   =================================================================== */
function initIndexPage(){
  if(isLoggedIn()){
    var u=getUser();
    if(u && u.role==='citizen'){window.location.href='home.html';return}
    clearAuth(); // stale police/admin token from another portal — drop it
  }
  var loginForm=document.getElementById('loginForm');
  var registerForm=document.getElementById('registerForm');
  var loginTab=document.getElementById('loginTab');
  var registerTab=document.getElementById('registerTab');
  var showRegister=document.getElementById('showRegister');
  var showLogin=document.getElementById('showLogin');

  if(loginForm)loginForm.addEventListener('submit',doLogin);
  if(registerForm)registerForm.addEventListener('submit',doRegister);

  function showLoginForm(){
    document.getElementById('loginPanel').classList.remove('hidden');
    document.getElementById('registerPanel').classList.add('hidden');
    document.getElementById('showLoginPanel').classList.add('hidden');
    document.getElementById('showRegisterPanel').classList.remove('hidden');
    if(loginTab)loginTab.classList.add('active');
    if(registerTab)registerTab.classList.remove('active');
    hideAuthError();hideAuthSuccess();
  }
  function showRegisterForm(){
    document.getElementById('loginPanel').classList.add('hidden');
    document.getElementById('registerPanel').classList.remove('hidden');
    document.getElementById('showLoginPanel').classList.remove('hidden');
    document.getElementById('showRegisterPanel').classList.add('hidden');
    if(loginTab)loginTab.classList.remove('active');
    if(registerTab)registerTab.classList.add('active');
    hideAuthError();hideAuthSuccess();
  }

  if(loginTab)loginTab.addEventListener('click',showLoginForm);
  if(registerTab)registerTab.addEventListener('click',showRegisterForm);
  if(showRegister)showRegister.addEventListener('click',function(e){e.preventDefault();showRegisterForm()});
  if(showLogin)showLogin.addEventListener('click',function(e){e.preventDefault();showLoginForm()});
}

/* ===================================================================
   HOME PAGE
   =================================================================== */
var AppState={
  currentTab:'report',
  incidentsPage:1,
  incidentsLastPage:1,
  trackedIncident:null,
  reportCoords:null,
  reportMap:null,
  reportMarker:null,
  offlineQueue:[],
  online:true
};

function protectPage(){
  if(!isLoggedIn()){window.location.href='index.html';return}
  var u=getUser();
  if(u.role==='police'||u.role==='admin'){
    // This portal is citizen-only. Clear the stale staff token and return to citizen login
    // instead of bouncing to the admin portal.
    clearAuth();
    window.location.href='index.html';
  }
}

function initHomePage(){
  protectPage();
  renderUserInfo();
  loadOfflineQueue();
  initTabs();
  initNotificationBell();
  initUserMenu();
  initOnlineDetection();
  initOfflineBanner();
  switchTab('report');
}

/* ---- User Info ---- */
function renderUserInfo(){
  var u=getUser();
  var nameEl=document.querySelector('.user-name');
  var avatarEl=document.querySelector('.user-avatar');
  var name=u.name||u.full_name||u.email||'User';
  if(nameEl)nameEl.textContent=name;
  if(avatarEl)avatarEl.textContent=name.charAt(0).toUpperCase();
}

/* ---- User Menu ---- */
function initUserMenu(){
  var avatar=document.querySelector('.user-avatar');
  var dropdown=document.querySelector('.user-dropdown');
  if(!avatar||!dropdown)return;
  avatar.addEventListener('click',function(e){
    e.stopPropagation();
    dropdown.classList.toggle('show');
  });
  document.addEventListener('click',function(){dropdown.classList.remove('show')});
  var logoutBtn=document.getElementById('logoutBtn');
  if(logoutBtn)logoutBtn.addEventListener('click',doLogout);
}

/* ---- Tabs ---- */
function initTabs(){
  var btns=document.querySelectorAll('.tab-btn');
  for(var i=0;i<btns.length;i++){
    btns[i].addEventListener('click',function(e){
      var tab=this.getAttribute('data-tab');
      if(tab)switchTab(tab);
    });
  }
}

function switchTab(tab){
  AppState.currentTab=tab;
  var contents=document.querySelectorAll('.tab-content');
  for(var i=0;i<contents.length;i++){
    contents[i].classList.remove('active');
  }
  var target=document.getElementById('tab-'+tab);
  if(target)target.classList.add('active');

  var btns=document.querySelectorAll('.tab-btn');
  for(var i=0;i<btns.length;i++){
    btns[i].classList.remove('active');
    if(btns[i].getAttribute('data-tab')===tab){
      btns[i].classList.add('active');
    }
  }

  switch(tab){
    case 'report':initReportTab();break;
    case 'mylist':initMyReportsTab();break;
    case 'track':initTrackTab();break;
    case 'profile':initProfileTab();break;
    case 'reports':initReportsTab();break;
  }
}

/* ---- Online Detection ---- */
function initOnlineDetection(){
  AppState.online=navigator.onLine;
  window.addEventListener('online',function(){
    AppState.online=true;
    document.getElementById('offlineBanner').classList.remove('show');
    syncOfflineQueue();
  });
  window.addEventListener('offline',function(){
    AppState.online=false;
    document.getElementById('offlineBanner').classList.add('show');
  });
}

function initOfflineBanner(){
  if(!AppState.online){
    document.getElementById('offlineBanner').classList.add('show');
  }
}

/* ---- Offline Queue ---- */
function loadOfflineQueue(){
  try{
    var q=localStorage.getItem('offlineQueue');
    AppState.offlineQueue=q?JSON.parse(q):[];
  }catch(e){AppState.offlineQueue=[]}
}

function saveOfflineQueue(){
  localStorage.setItem('offlineQueue',JSON.stringify(AppState.offlineQueue));
}

function queueReport(data){
  AppState.offlineQueue.push({
    id:Date.now(),
    data:data,
    timestamp:new Date().toISOString()
  });
  saveOfflineQueue();
  showToast('Report queued. Will sync when online.','warning');
}

function syncOfflineQueue(){
  if(!AppState.offlineQueue.length)return;
  showToast('Syncing queued reports...','info');
  var queue=[].concat(AppState.offlineQueue);
  AppState.offlineQueue=[];
  saveOfflineQueue();
  queue.forEach(function(item){
    apiPost('/incidents',item.data).then(function(res){
      showToast('Report '+res.data.incident_number+' submitted!','success');
    }).catch(function(err){
      showToast('Failed to sync: '+err.message,'error');
      AppState.offlineQueue.push(item);
      saveOfflineQueue();
    });
  });
}

/* ---- Notification Bell ---- */
function initNotificationBell(){
  var bell=document.querySelector('.notif-bell');
  var panel=document.getElementById('notifPanel');
  var overlay=document.getElementById('notifOverlay');
  var closeBtn=document.getElementById('notifClose');

  if(bell){
    bell.addEventListener('click',function(){
      openNotifPanel();
    });
  }
  if(closeBtn){
    closeBtn.addEventListener('click',closeNotifPanel);
  }
  if(overlay){
    overlay.addEventListener('click',closeNotifPanel);
  }
  var markAllBtn=document.getElementById('markAllReadBtn');
  if(markAllBtn)markAllBtn.addEventListener('click',markAllRead);
  loadNotifications();
}

function openNotifPanel(){
  document.getElementById('notifPanel').classList.add('open');
  document.getElementById('notifOverlay').classList.add('show');
  loadNotifications();
}

function closeNotifPanel(){
  document.getElementById('notifPanel').classList.remove('open');
  document.getElementById('notifOverlay').classList.remove('show');
}

function loadNotifications(){
  apiGet('/notifications').then(function(res){
    renderNotifications(res.data.notifications||[]);
    updateNotifBadge(res.data.unread_count||0);
  }).catch(function(){
    // silent
  });
}

function renderNotifications(list){
  var container=document.querySelector('.notif-list');
  if(!container)return;
  if(!list.length){
    container.innerHTML='<div class="notif-empty">No notifications yet</div>';
    return;
  }
  var html='';
  for(var i=0;i<list.length;i++){
    var n=list[i];
    html+='<div class="notif-item'+(n.is_read?'':' unread')+'" data-id="'+escapeHtml(n.id)+'">'+
      '<div class="notif-item-title">'+escapeHtml(n.title||'Notification')+'</div>'+
      '<div class="notif-item-msg">'+escapeHtml(n.message||'')+'</div>'+
      '<div class="notif-item-time">'+formatDate(n.created_at)+'</div>'+
      '</div>';
  }
  container.innerHTML=html;
  container.querySelectorAll('.notif-item.unread').forEach(function(el){
    el.addEventListener('click',function(){
      var id=this.getAttribute('data-id');
      markNotifRead(id);
    });
  });
}

function updateNotifBadge(count){
  var badge=document.querySelector('.notif-badge');
  if(!badge)return;
  if(count>0){
    badge.textContent=count>99?'99+':count;
    badge.style.display='flex';
  }else{
    badge.style.display='none';
  }
}

function markNotifRead(id){
  apiPut('/notifications/'+id+'/read').then(function(){
    loadNotifications();
  }).catch(function(){});
}

function markAllRead(){
  apiPut('/notifications/read-all').then(function(){
    loadNotifications();
  }).catch(function(){});
}

/* ===================================================================
   TAB: REPORT
   =================================================================== */
var reportInit=false;

function initReportTab(){
  if(reportInit)return;
  reportInit=true;

  var form=document.getElementById('reportForm');
  var gpsBtn=document.getElementById('gpsBtn');
  var fileInput=document.getElementById('evidenceFile');
  var fileList=document.getElementById('fileList');

  if(gpsBtn)gpsBtn.addEventListener('click',getGPS);
  if(fileInput)fileInput.addEventListener('change',function(){handleFileSelect(this)});
  var fileArea=document.getElementById('fileUploadArea');
  if(fileArea&&fileInput){
    fileArea.addEventListener('click',function(e){
      if(e.target!==fileInput)fileInput.click();
    });
  }
  if(form)form.addEventListener('submit',submitReport);

  initReportMap();
}

function initReportMap(){
  var mapEl=document.getElementById('report-map');
  if(!mapEl)return;
  if(AppState.reportMap)return;

  AppState.reportMap=L.map('report-map').setView([-1.2921,36.8219],13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    attribution:'&copy; OpenStreetMap contributors',
    maxZoom:18
  }).addTo(AppState.reportMap);

  AppState.reportMap.on('click',function(e){
    setReportCoords(e.latlng.lat,e.latlng.lng);
  });
}

function setReportCoords(lat,lng){
  AppState.reportCoords={lat:lat,lng:lng};
  var display=document.getElementById('coordsDisplay');
  if(display)display.textContent='Lat: '+lat.toFixed(6)+', Lng: '+lng.toFixed(6);

  if(AppState.reportMarker){
    AppState.reportMarker.setLatLng([lat,lng]);
  }else if(AppState.reportMap){
    AppState.reportMarker=L.marker([lat,lng],{draggable:true}).addTo(AppState.reportMap);
    AppState.reportMarker.on('dragend',function(e){
      var pos=e.target.getLatLng();
      setReportCoords(pos.lat,pos.lng);
    });
  }
  if(AppState.reportMap){
    AppState.reportMap.setView([lat,lng],15);
  }
}

function getGPS(){
  if(!navigator.geolocation){
    showToast('GPS not available on this device','error');
    return;
  }
  showToast('Getting location...','info');
  navigator.geolocation.getCurrentPosition(function(pos){
    setReportCoords(pos.coords.latitude,pos.coords.longitude);
    showToast('Location acquired','success');
  },function(err){
    var msgs={
      1:'Location permission denied',
      2:'Location unavailable',
      3:'Location request timed out'
    };
    showToast(msgs[err.code]||'GPS error','error');
  },{enableHighAccuracy:true,timeout:10000});
}

var selectedFiles=[];

function handleFileSelect(input){
  var files=input.files;
  if(!files.length)return;
  for(var i=0;i<files.length;i++){
    selectedFiles.push(files[i]);
  }
  renderFileList();
  input.value='';
}

function renderFileList(){
  var container=document.getElementById('fileList');
  if(!container)return;
  if(!selectedFiles.length){
    container.innerHTML='';
    return;
  }
  var html='';
  for(var i=0;i<selectedFiles.length;i++){
    var f=selectedFiles[i];
    var size=(f.size/1024).toFixed(1)+' KB';
    html+='<div class="file-item">'+
      '<span>'+escapeHtml(f.name)+' ('+size+')</span>'+
      '<span class="remove-file" data-idx="'+i+'">&times;</span>'+
      '</div>';
  }
  container.innerHTML=html;
  container.querySelectorAll('.remove-file').forEach(function(el){
    el.addEventListener('click',function(){
      var idx=parseInt(this.getAttribute('data-idx'));
      selectedFiles.splice(idx,1);
      renderFileList();
    });
  });
}

function submitReport(e){
  e.preventDefault();
  if(!AppState.online){
    showToast('You are offline. Report will be queued.','warning');
  }

  var form=document.getElementById('reportForm');
  var data=serializeForm(form);

  if(!data.category){showToast('Please select a category','error');return}
  if(!data.description||!data.description.trim()){showToast('Please describe the incident','error');return}
  if(!data.date_of_incident){showToast('Please select date of incident','error');return}

  if(AppState.reportCoords){
    data.latitude=AppState.reportCoords.lat;
    data.longitude=AppState.reportCoords.lng;
  }
  if(!data.location_name&&!data.latitude){
    showToast('Please add a location (GPS or place name)','error');
    return;
  }
  data.is_anonymous=data.is_anonymous||false;

  var btn=form.querySelector('button[type="submit"]');
  btn.disabled=true;btn.textContent='Submitting...';

  function resetReportForm(){
    form.reset();
    AppState.reportCoords=null;
    selectedFiles=[];
    renderFileList();
    if(AppState.reportMarker){
      AppState.reportMap.removeLayer(AppState.reportMarker);
      AppState.reportMarker=null;
    }
    var cd=document.getElementById('coordsDisplay');
    if(cd)cd.textContent='';
  }

  if(!AppState.online){
    queueReport(data);
    btn.disabled=false;btn.textContent='Submit Report';
    resetReportForm();
    return;
  }

  submitReportData(data).then(function(res){
    var incidentId=res.data.id;
    if(selectedFiles.length){
      return uploadEvidenceFiles(incidentId).then(function(){
        return res;
      });
    }
    return res;
  }).then(function(res){
    showToast('Report submitted! #'+res.data.incident_number,'success');
    btn.disabled=false;btn.textContent='Submit Report';
    resetReportForm();
  }).catch(function(err){
    showToast(err.message,'error');
    btn.disabled=false;btn.textContent='Submit Report';
  });
}

function submitReportData(data){
  return apiPost('/incidents',data);
}

function uploadEvidenceFiles(incidentId){
  if(!selectedFiles.length)return Promise.resolve();
  var chain=Promise.resolve();
  for(var i=0;i<selectedFiles.length;i++){
    chain=chain.then((function(file){
      return function(){
        var fd=new FormData();
        fd.append('evidence',file);
        return apiFetch('/incidents/'+incidentId+'/evidence',{method:'POST',body:fd});
      };
    })(selectedFiles[i]));
  }
  return chain;
}

/* ===================================================================
   TAB: MY REPORTS
   =================================================================== */
function initMyReportsTab(){
  AppState.incidentsPage=1;
  loadIncidents();
  loadMyStats();
}

function loadMyStats(){
  apiGet('/incidents?page=1&per_page=500').then(function(res){
    var data=res.data||[];
    var total=data.length;
    var pending=0,investigating=0,resolved=0;
    for(var i=0;i<data.length;i++){
      var s=data[i].status;
      if(s==='pending')pending++;
      else if(s==='investigating'||s==='assigned')investigating++;
      else if(s==='resolved'||s==='closed')resolved++;
    }
    var el;
    el=document.getElementById('myTotalReports');if(el)el.textContent=total;
    el=document.getElementById('myPendingReports');if(el)el.textContent=pending;
    el=document.getElementById('myInvestigatingReports');if(el)el.textContent=investigating;
    el=document.getElementById('myResolvedReports');if(el)el.textContent=resolved;
  }).catch(function(){});
}

function loadIncidents(){
  var container=document.getElementById('incidentList');
  if(!container)return;
  container.innerHTML='<div class="spinner"></div>';

  apiGet('/incidents?page='+AppState.incidentsPage).then(function(res){
    renderIncidents(res.data,res.meta||{});
  }).catch(function(err){
    container.innerHTML='<div class="empty-state"><p>Failed to load reports. '+escapeHtml(err.message)+'</p></div>';
  });
}

function renderIncidents(data,meta){
  var container=document.getElementById('incidentList');
  if(!container)return;
  if(!data||!data.length){
    container.innerHTML='<div class="empty-state"><div class="empty-icon">\ud83d\uded1</div><h3>No Reports Yet</h3><p>Submit your first crime report above.</p></div>';
    renderPagination(meta);
    return;
  }
  var html='';
  for(var i=0;i<data.length;i++){
    var inc=data[i];
    var status=(inc.status||'pending').toLowerCase();
    var priority=inc.priority||'medium';
    html+='<div class="incident-card '+status+'" data-id="'+escapeHtml(inc.id)+'">'+
      '<div class="incident-card-top">'+
      '<div><div class="incident-number">'+
      escapeHtml(inc.incident_number||'#')+'</div>'+
      '<div class="incident-category">'+escapeHtml(inc.category||'')+'</div></div>'+
      '<div><span class="badge badge-'+status+'">'+escapeHtml(status)+'</span></div>'+
      '</div>'+
      '<div class="incident-meta">'+
      '<span class="incident-date">\ud83d\udcc5 '+escapeHtml(formatDateShort(inc.date_of_incident||inc.created_at))+'</span>'+
      '<span>\ud83d\udccd '+escapeHtml(inc.location_name||'Nairobi')+'</span>'+
      '<span class="badge badge-'+priority+'">'+escapeHtml(priority)+'</span>'+
      '</div>'+
      '</div>';
  }
  container.innerHTML=html;
  container.querySelectorAll('.incident-card').forEach(function(el){
    el.addEventListener('click',function(){
      var id=this.getAttribute('data-id');
      showIncidentDetail(id);
    });
  });
  renderPagination(meta);
}

function renderPagination(meta){
  var container=document.getElementById('pagination');
  if(!container)return;
  if(!meta||meta.last_page<=1){
    container.innerHTML='';
    return;
  }
  var html='<button class="btn btn-outline btn-sm" id="prevPage" '+(AppState.incidentsPage<=1?'disabled':'')+'>&larr; Prev</button>'+
    '<span class="page-info">Page '+AppState.incidentsPage+' of '+meta.last_page+'</span>'+
    '<button class="btn btn-outline btn-sm" id="nextPage" '+(AppState.incidentsPage>=meta.last_page?'disabled':'')+'>Next &rarr;</button>';
  container.innerHTML=html;
  if(AppState.incidentsPage>1){
    document.getElementById('prevPage').addEventListener('click',function(){
      AppState.incidentsPage--;
      loadIncidents();
    });
  }
  if(AppState.incidentsPage<meta.last_page){
    document.getElementById('nextPage').addEventListener('click',function(){
      AppState.incidentsPage++;
      loadIncidents();
    });
  }
}

function showIncidentDetail(id){
  switchTab('track');
  var searchInput=document.getElementById('caseSearchInput');
  if(searchInput)searchInput.value=id;
  loadCaseDetail(id);
}

/* ===================================================================
   TAB: TRACK CASE
   =================================================================== */
function initTrackTab(){
  var searchBtn=document.getElementById('caseSearchBtn');
  var searchInput=document.getElementById('caseSearchInput');
  if(searchBtn)searchBtn.addEventListener('click',function(){
    var val=searchInput?searchInput.value.trim():'';
    if(!val){showToast('Enter an incident number or ID','error');return}
    // if it's a full ID (number), look it up, otherwise treat as number
    if(val.startsWith('CRM-')){
      loadCaseByNumber(val);
    }else{
      loadCaseDetail(val);
    }
  });
  if(searchInput){
    searchInput.addEventListener('keydown',function(e){
      if(e.key==='Enter'){
        searchBtn.click();
      }
    });
  }
  var evBtn=document.getElementById('evidenceUploadBtn');
  var evInput=document.getElementById('evidenceUploadInput');
  if(evBtn&&evInput){
    evBtn.addEventListener('click',function(){evInput.click()});
    evInput.addEventListener('change',function(){uploadEvidence(this)});
  }
}

function loadCaseByNumber(number){
  apiGet('/incidents?page=1&category=&status=').then(function(res){
    var data=res.data||[];
    var found=null;
    for(var i=0;i<data.length;i++){
      if(data[i].incident_number===number){
        found=data[i];break;
      }
    }
    if(found){
      loadCaseDetail(found.id);
    }else{
      showToast('Incident not found','error');
      document.getElementById('caseDetail').classList.add('hidden');
    }
  }).catch(function(err){
    showToast(err.message,'error');
  });
}

function loadCaseDetail(id){
  var container=document.getElementById('caseDetail');
  if(!container)return;
  container.classList.remove('hidden');
  container.innerHTML='<div class="spinner"></div>';

  apiGet('/incidents/'+id).then(function(res){
    renderCaseDetail(res.data);
  }).catch(function(err){
    container.innerHTML='<div class="empty-state"><p>'+escapeHtml(err.message)+'</p></div>';
  });
}

function renderCaseDetail(inc){
  if(!inc){
    document.getElementById('caseDetail').innerHTML='<div class="empty-state"><p>Incident not found</p></div>';
    return;
  }
  var status=(inc.status||'pending').toLowerCase();
  var html='<div class="incident-detail">'+
    '<div class="detail-header">'+
    '<h2>'+escapeHtml(inc.category||'Incident')+'</h2>'+
    '<span class="incident-number">'+escapeHtml(inc.incident_number||'')+'</span>'+
    ' <span class="badge badge-'+status+'">'+escapeHtml(status)+'</span>'+
    '</div>'+
    '<div class="detail-grid">'+
    '<div class="detail-field"><div class="detail-field-label">Category</div><div class="detail-field-value">'+escapeHtml(inc.category||'-')+'</div></div>'+
    '<div class="detail-field"><div class="detail-field-label">Priority</div><div class="detail-field-value"><span class="badge badge-'+(inc.priority||'medium')+'">'+escapeHtml(inc.priority||'medium')+'</span></div></div>'+
    '<div class="detail-field"><div class="detail-field-label">Date of Incident</div><div class="detail-field-value">'+escapeHtml(formatDateShort(inc.date_of_incident))+'</div></div>'+
    '<div class="detail-field"><div class="detail-field-label">Location</div><div class="detail-field-value">'+escapeHtml(inc.location_name||'Nairobi')+'</div></div>'+
    '<div class="detail-field"><div class="detail-field-label">Coordinates</div><div class="detail-field-value">'+(inc.latitude?inc.latitude.toFixed(4)+', '+inc.longitude.toFixed(4):'-')+'</div></div>'+
    '<div class="detail-field"><div class="detail-field-label">Reported On</div><div class="detail-field-value">'+escapeHtml(formatDate(inc.created_at))+'</div></div>'+
    '</div>'+
    '<div class="detail-field" style="margin-bottom:16px"><div class="detail-field-label">Description</div><div class="detail-field-value">'+escapeHtml(inc.description||'No description')+'</div></div>';

  // Timeline
  if(inc.case_status_history&&inc.case_status_history.length){
    html+='<h3 style="font-size:14px;font-weight:700;margin-bottom:8px;color:var(--gray-200)">Status Timeline</h3>'+
      '<div class="timeline">';
    for(var i=0;i<inc.case_status_history.length;i++){
      var h=inc.case_status_history[i];
      var isLast=(i===inc.case_status_history.length-1);
      html+='<div class="timeline-item'+(isLast?' current':'')+'">'+
        '<div class="timeline-status">'+escapeHtml(h.status||'')+'</div>'+
        (h.description?'<div class="timeline-desc">'+escapeHtml(h.description)+'</div>':'')+
        '<div class="timeline-date">'+escapeHtml(formatDate(h.created_at))+'</div>'+
        '</div>';
    }
    html+='</div>';
  }else{
    html+='<div class="timeline"><div class="timeline-item current"><div class="timeline-status">'+escapeHtml(inc.status||'Pending')+'</div><div class="timeline-desc">Report submitted</div><div class="timeline-date">'+escapeHtml(formatDate(inc.created_at))+'</div></div></div>';
  }

  // Evidence
  if(inc.evidence&&inc.evidence.length){
    html+='<h3 style="font-size:14px;font-weight:700;margin:16px 0 8px;color:var(--gray-200)">Evidence ('+inc.evidence.length+')</h3>'+
      '<div class="evidence-list">';
    for(var i=0;i<inc.evidence.length;i++){
      var ev=inc.evidence[i];
      var icon='\ud83d\udcc4';
      if(ev.file_type&&ev.file_type.startsWith('image/'))icon='\ud83d\udcf7';
      if(ev.file_type&&ev.file_type.startsWith('video/'))icon='\ud83c\udfa5';
      html+='<div class="evidence-item">'+
        '<span class="ev-icon">'+icon+'</span>'+
        '<span class="ev-name">'+escapeHtml(ev.file_name||'File')+'</span>'+
        '</div>';
    }
    html+='</div>';
  }

  html+='<div style="margin-top:16px">'+
    '<button class="btn btn-outline btn-block" id="evidenceUploadBtn">+ Add Evidence</button>'+
    '<input type="file" id="evidenceUploadInput" style="display:none" accept="image/*,.pdf,.doc,.docx">'+
    '</div>';

  html+='</div>';
  container.innerHTML=html;

  // Rebind evidence upload
  var evBtn=container.querySelector('#evidenceUploadBtn');
  var evInput=container.querySelector('#evidenceUploadInput');
  if(evBtn&&evInput){
    evBtn.addEventListener('click',function(){evInput.click()});
    evInput.addEventListener('change',function(){uploadEvidence(this,inc.id)});
  }
}

function uploadEvidence(input,incidentId){
  if(!incidentId){
    // Get from tracked detail
    incidentId=document.querySelector('#caseSearchInput')?.value?.trim();
    if(!incidentId){showToast('Search for an incident first','error');return}
  }
  var files=input.files;
  if(!files.length)return;
  var fd=new FormData();
  fd.append('evidence',files[0]);

  showToast('Uploading...','info');
  apiFetch('/incidents/'+incidentId+'/evidence',{method:'POST',body:fd}).then(function(res){
    showToast('Evidence uploaded','success');
    input.value='';
    loadCaseDetail(incidentId);
  }).catch(function(err){
    showToast(err.message,'error');
  });
}

/* ===================================================================
   TAB: PROFILE
   =================================================================== */
var profileInit=false;

function initProfileTab(){
  if(profileInit)return;
  profileInit=true;

  var form=document.getElementById('profileForm');
  var pwForm=document.getElementById('passwordForm');

  loadProfile();

  if(form)form.addEventListener('submit',updateProfile);
  if(pwForm)pwForm.addEventListener('submit',changePassword);
}

function loadProfile(){
  apiGet('/user/profile').then(function(res){
    var u=res.data;
    var nameEl=document.getElementById('profileName');
    var emailEl=document.getElementById('profileEmail');
    var phoneEl=document.getElementById('profilePhone');
    var avatarEl=document.getElementById('profileAvatar');
    var roleEl=document.getElementById('profileRole');
    var infoId=document.getElementById('profileIdNumber');
    var infoJoined=document.getElementById('profileJoined');

    if(nameEl)nameEl.value=u.full_name||'';
    if(emailEl)emailEl.value=u.email||'';
    if(phoneEl)phoneEl.value=u.phone||'';
    if(avatarEl)avatarEl.textContent=(u.full_name||'U').charAt(0).toUpperCase();
    if(roleEl)roleEl.textContent=u.role||'citizen';
    if(infoId)infoId.textContent=u.id_number||'-';
    if(infoJoined)infoJoined.textContent=formatDate(u.created_at)||'-';
  }).catch(function(err){
    showToast('Failed to load profile: '+err.message,'error');
  });
}

function updateProfile(e){
  e.preventDefault();
  var form=document.getElementById('profileForm');
  var data=serializeForm(form);
  var btn=form.querySelector('button[type="submit"]');
  btn.disabled=true;btn.textContent='Saving...';

  apiPut('/user/profile',data).then(function(res){
    showToast('Profile updated','success');
    if(res.data&&res.data.user)setUser(res.data.user);
    renderUserInfo();
    btn.disabled=false;btn.textContent='Save Changes';
  }).catch(function(err){
    showToast(err.message,'error');
    btn.disabled=false;btn.textContent='Save Changes';
  });
}

function changePassword(e){
  e.preventDefault();
  var form=document.getElementById('passwordForm');
  var data=serializeForm(form);
  if(data.new_password!==data.confirm_password){
    showToast('Passwords do not match','error');
    return;
  }
  if(data.new_password.length<8){
    showToast('Password must be at least 8 characters','error');
    return;
  }
  var btn=form.querySelector('button[type="submit"]');
  btn.disabled=true;btn.textContent='Changing...';

  apiPut('/user/profile',{password:data.new_password}).then(function(res){
    showToast('Password changed','success');
    form.reset();
    btn.disabled=false;btn.textContent='Change Password';
  }).catch(function(err){
    showToast(err.message,'error');
    btn.disabled=false;btn.textContent='Change Password';
  });
}

/* ===================================================================
   REPORTS TAB — CSV-like printable incident reports
   =================================================================== */
var allMyIncidents=[];

function initReportsTab(){
  loadAllMyIncidents();
  var printBtn=document.getElementById('printReportsBtn');
  var csvBtn=document.getElementById('exportCsvBtn');
  if(printBtn)printBtn.onclick=printReports;
  if(csvBtn)csvBtn.onclick=exportCsv;
}

function loadAllMyIncidents(){
  var container=document.getElementById('reportsContainer');
  container.innerHTML='<div class="loading-text">Loading reports...</div>';
  apiGet('/incidents?page=1&per_page=500').then(function(res){
    allMyIncidents=res.data||[];
    renderReportsTable(allMyIncidents);
  }).catch(function(err){
    container.innerHTML='<div class="empty-state">Failed to load reports: '+escapeHtml(err.message)+'</div>';
  });
}

function renderReportsTable(incidents){
  var container=document.getElementById('reportsContainer');
  if(!incidents||incidents.length===0){
    container.innerHTML='<div class="empty-state">No reports found.</div>';
    return;
  }

  var categoryLabels={
    theft:'Theft',assault:'Assault',burglary:'Burglary',robbery:'Robbery',
    vandalism:'Vandalism',fraud:'Fraud',drug_offence:'Drug Offence',
    domestic_violence:'Domestic Violence',traffic_offence:'Traffic Offence',
    missing_person:'Missing Person',homicide:'Homicide',other:'Other'
  };
  var statusColors={
    pending:'#f59e0b',investigating:'#3b82f6',assigned:'#8b5cf6',
    resolved:'#10b981',closed:'#6b7280'
  };

  var html='<div class="report-table-wrap">';
  html+='<table class="report-table">';
  html+='<thead><tr>';
  html+='<th>#</th>';
  html+='<th>Incident No.</th>';
  html+='<th>Category</th>';
  html+='<th>Date Reported</th>';
  html+='<th>Location</th>';
  html+='<th>Status</th>';
  html+='<th>Priority</th>';
  html+='</tr></thead><tbody>';

  for(var i=0;i<incidents.length;i++){
    var inc=incidents[i];
    var sc=statusColors[inc.status]||'#6b7280';
    html+='<tr>';
    html+='<td>'+(i+1)+'</td>';
    html+='<td class="mono">'+escapeHtml(inc.incident_number)+'</td>';
    html+='<td>'+escapeHtml(categoryLabels[inc.category]||inc.category)+'</td>';
    html+='<td>'+formatDate(inc.date_of_incident)+'</td>';
    html+='<td>'+escapeHtml(inc.location_name||'-')+'</td>';
    html+='<td><span class="status-pill" style="background:'+sc+'">'+escapeHtml(inc.status)+'</span></td>';
    html+='<td>'+escapeHtml(inc.priority)+'</td>';
    html+='</tr>';
  }
  html+='</tbody></table>';
  html+='<div class="report-footer">';
  html+='<p>Total incidents: <strong>'+incidents.length+'</strong></p>';
  html+='<p>Generated: '+new Date().toLocaleString('en-KE')+'</p>';
  html+='<p>Crime Tracker — Nairobi County</p>';
  html+='</div></div>';

  container.innerHTML=html;
}

function printReports(){
  var content=document.getElementById('reportsContainer').innerHTML;
  var win=window.open('','','width=900,height=700');
  win.document.write('<html><head><title>Crime Tracker Report</title>');
  win.document.write('<style>');
  win.document.write('body{font-family:Arial,sans-serif;padding:20px;font-size:12px}');
  win.document.write('h2{text-align:center;margin-bottom:4px}');
  win.document.write('.report-header{text-align:center;margin-bottom:16px;border-bottom:2px solid #333;padding-bottom:8px}');
  win.document.write('table{width:100%;border-collapse:collapse;margin-top:8px}');
  win.document.write('th,td{border:1px solid #333;padding:6px 8px;text-align:left;font-size:11px}');
  win.document.write('th{background:#f0f0f0;font-weight:bold}');
  win.document.write('tr:nth-child(even){background:#f9f9f9}');
  win.document.write('.status-pill{padding:2px 8px;border-radius:10px;color:white;font-size:10px}');
  win.document.write('.mono{font-family:monospace}');
  win.document.write('.report-footer{margin-top:16px;border-top:1px solid #ccc;padding-top:8px;font-size:10px;color:#666}');
  win.document.write('.report-footer p{margin:2px 0}');
  win.document.write('.no-print{display:none}');
  win.document.write('</style></head><body>');
  win.document.write('<div class="report-header"><h2>Crime Tracker — Nairobi County</h2>');
  win.document.write('<p>Incident Report | Generated: '+new Date().toLocaleString('en-KE')+'</p></div>');
  win.document.write(content);
  win.document.write('</body></html>');
  win.document.close();
  win.print();
}

function exportCsv(){
  if(!allMyIncidents||allMyIncidents.length===0){
    showToast('No data to export','error');
    return;
  }
  var headers=['#','Incident Number','Category','Description','Date of Incident','Location','Latitude','Longitude','Status','Priority','Anonymous'];
  var rows=[];
  rows.push(headers.join(','));
  for(var i=0;i<allMyIncidents.length;i++){
    var inc=allMyIncidents[i];
    var row=[
      i+1,
      '"'+(inc.incident_number||'')+'"',
      '"'+(inc.category||'')+'"',
      '"'+(inc.description||'').replace(/"/g,'""')+'"',
      '"'+(inc.date_of_incident||'')+'"',
      '"'+(inc.location_name||'')+'"',
      inc.latitude||'',
      inc.longitude||'',
      '"'+(inc.status||'')+'"',
      '"'+(inc.priority||'')+'"',
      inc.is_anonymous?'Yes':'No'
    ];
    rows.push(row.join(','));
  }
  var csv='\uFEFF'+rows.join('\n');
  var blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');
  a.href=url;
  a.download='crime_tracker_reports_'+new Date().toISOString().slice(0,10)+'.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exported','success');
}

/* ===================================================================
   INIT — Decide which page we're on
   =================================================================== */
document.addEventListener('DOMContentLoaded',function(){
  var body=document.body;
  if(body.classList.contains('page-auth')){
    initIndexPage();
  }else if(body.classList.contains('page-home')){
    initHomePage();
  }
});

})();
