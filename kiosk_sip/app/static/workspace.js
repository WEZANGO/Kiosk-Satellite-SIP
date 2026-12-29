'use strict';
const $=id=>document.getElementById(id);
const csrf=document.querySelector('meta[name="csrf-token"]').content;
const pages={
 overview:{label:'Overview',icon:'grid',description:'Your telephony. One clear place for every part.'},
 accounts:{label:'SIP Accounts',icon:'shield',description:'Providers, servers, and credentials for your phone lines.'},
 numbers:{label:'Phone Numbers',icon:'phone',description:'Assign numbers and choose where incoming calls ring.'},
 devices:{label:'Kiosks & Devices',icon:'devices',description:'Each device with its own extension and connection details.'},
 contacts:{label:'Contacts',icon:'users',description:'The phonebook for the web phone page.'},
 network:{label:'Network',icon:'network',description:'Addresses, ports, and access for this telephony system.'},
 diagnostics:{label:'Diagnostics',icon:'pulse',description:'Connection status and configuration in one place.'}
};
const paths={
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 shield:'M12 3l8 3v6c0 5-8 9-8 9S4 17 4 12V6z M8 12l3 3 5-6',
 phone:'M6 3l4 1-1 5c2 3 3 4 6 6l5-1 1 4c-1 4-5 3-8 1C7 16 3 12 3 7c0-2 1-3 3-4z',
 devices:'M7 3h10v18H7z M11 18h2 M3 8v8 M21 8v8',
 users:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-3c0-5 14-5 14 0v3 M17 4c5 0 5 7 0 7 M19 15c3 0 3 3 3 6',
 network:'M8 3h8v6H8z M3 17h6v4H3z M15 17h6v4h-6z M12 9v4 M6 17v-4h12v4',
 pulse:'M2 12h5l3-8 4 16 3-8h5',
 plus:'M12 5v14 M5 12h14',
 arrow:'M5 12h14 M14 7l5 5-5 5',
 check:'M5 12l4 4L19 6',
 edit:'M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3',
 trash:'M4 7h16 M9 3h6l1 4 M6 7l1 14h10l1-14 M10 11v6 M14 11v6',
 export:'M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6',
 server:'M3 4h18v6H3z M3 14h18v6H3z M7 7h1 M7 17h1 M16 7h2 M16 17h2',
 info:'M12 8h.01 M12 11v6 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
 star:'M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'
};
function icon(name){return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[name]||paths.grid)+'"/></svg>';}
function e(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function uid(prefix){return prefix+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function badge(label,kind=''){return '<span class="badge '+kind+'"><span class="badge-dot"></span>'+e(label)+'</span>';}
function action(label,kind,id,extra=''){return '<button class="button '+extra+'" data-action="'+kind+'" data-id="'+e(id||'')+'">'+e(label)+'</button>';}
function addButton(label,kind){return '<button class="button primary" data-action="add-'+kind+'">'+icon('plus')+e(label)+'</button>';}
function editButton(kind,id){return '<button class="icon-button" aria-label="Edit" data-action="edit-'+kind+'" data-id="'+e(id)+'">'+icon('edit')+'</button>';}
function deleteButton(kind,id){return '<button class="icon-button danger" aria-label="Remove" data-action="delete-'+kind+'" data-id="'+e(id)+'">'+icon('trash')+'</button>';}
function row(label,value){return '<div class="key-value"><span>'+e(label)+'</span><strong>'+e(value)+'</strong></div>';}
function tile(name,cls=''){return '<span class="icon-tile '+cls+'">'+icon(name)+'</span>';}
function field(name,label,value='',opt={}){
 let input='';
 const attrs=' name="'+e(name)+'" id="f_'+e(name)+'" aria-label="'+e(label)+'"'+(opt.required?' required':'')+(opt.max?' maxlength="'+opt.max+'"':'')+(opt.minLength?' minlength="'+opt.minLength+'"':'')+(opt.readonly?' readonly':'')+(opt.placeholder?' placeholder="'+e(opt.placeholder)+'"':'');
 if(opt.options)input='<select'+attrs+'>'+opt.options.map(o=>'<option value="'+e(o.value)+'"'+(String(value)===String(o.value)?' selected':'')+(o.disabled?' disabled':'')+'>'+e(o.label)+'</option>').join('')+'</select>';
 else if(opt.type==='textarea')input='<textarea'+attrs+' rows="3">'+e(value)+'</textarea>';
 else input='<input type="'+(opt.type||'text')+'"'+attrs+(opt.type==='password'?' autocomplete="new-password"':'')+(opt.type==='number'?' min="'+(opt.min||1024)+'" max="'+(opt.maxNumber||65535)+'"':'')+' value="'+e(value)+'">';
 return '<label class="form-field'+(opt.full?' full':'')+'">'+e(label)+input+(opt.help?'<span class="form-help">'+e(opt.help)+'</span>':'')+'</label>';
}
function switchField(name,label,checked,help=''){return '<label class="switch-row"><span><strong>'+e(label)+'</strong><small>'+e(help)+'</small></span><input type="checkbox" name="'+e(name)+'" aria-label="'+e(label)+'"'+(checked?' checked':'')+'></label>';}
function empty(title,description,kind,label){return '<div class="card empty-state">'+tile(pages[kind]?.icon||'phone')+'<h2>'+e(title)+'</h2><p>'+e(description)+'</p>'+addButton(label,kind)+'</div>';}
let state=null,draft=null,providers={},live={},page='overview',busy=false,editor=null,previousFocus=null,formDirty=false,toastTimer;
async function api(path,body){
 const options=body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)};
 const response=await fetch(path,options);
 let data;try{data=await response.json();}catch{throw new Error('Could not read response. Reload the page.');}
 if(!response.ok||data.ok===false)throw new Error(data.error||'Request failed.');
 return data;
}
function toast(message,error=false){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').className='toast'+(error?' error':'');$('toast').hidden=false;$('toast').setAttribute('role',error?'alert':'status');toastTimer=setTimeout(()=>$('toast').hidden=true,error?10000:5000);}
function clean(value){return JSON.parse(JSON.stringify(value),(key,item)=>key.endsWith('_set')?undefined:item);}
function adopt(data){state={...state,...data};draft=data.draft;if(data.status)live=data.status;formDirty=false;render();}
async function save(next){if(busy)return false;busy=true;setBusy();try{adopt(await api('api/setup/workspace',{draft:clean(next),revision:state.revision}));toast('Draft saved. Click Apply changes to activate.');return true;}catch(error){toast(error.message,true);return false;}finally{busy=false;setBusy();}}
function setBusy(){$('applyButton').disabled=busy||!state;$('saveEntity').disabled=busy;}
function account(id){return draft.connections.find(c=>c.id===id);}
function numberStatus(n){const c=account(n.connection_id);if(!c?.enabled)return badge('Disabled');if(!live.asterisk_running)return badge('Not active yet');const s=(live.lines||[]).find(l=>l.id===n.id);return s?.registered?badge('Registered','good'):badge(s?.state==='abgelehnt'||s?.state==='rejected'?'Rejected':'Waiting','warn');}
function connectionStatus(c){const n=draft.numbers.find(n=>n.connection_id===c.id);return n?numberStatus(n):badge('Unassigned');}
function deviceStatus(d){if(!d.enabled)return badge('Disabled');if(!live.asterisk_running)return badge('Not active yet');return (live.devices||[]).some(s=>s.extension===d.extension&&s.registered)?badge('Connected','good'):badge('Not registered','warn');}
function targetNames(n){if(!n.incoming_devices.length)return ['All active kiosks'];return n.incoming_devices.map(ext=>draft.devices.find(d=>d.extension===ext)?.name||(ext==='100'?'Phone 100':ext));}
function renderNav(){
 $('navigation').innerHTML=Object.entries(pages).map(([key,p],i)=>(i===5?'<div class="nav-divider"></div>':'')+'<a class="nav-link'+(page===key?' active':'')+'" href="#'+key+'"'+(page===key?' aria-current="page"':'')+'>'+icon(p.icon)+'<span>'+p.label+'</span>'+(key==='accounts'?'<span class="nav-count">'+draft.connections.length+'</span>':key==='devices'?'<span class="nav-count">'+draft.devices.length+'</span>':'')+'</a>').join('');
}
function renderBar(){
 const pending=state.applied.revision!==state.revision;
 $('saveDot').className='save-dot'+(pending?' pending':'');
 $('saveState').textContent=pending?'Draft saved · not yet applied':'Configuration applied';
 $('applyHint').textContent=draft.demo?'Sample data · not live telephony':draft.runtime_enabled?'Apply restarts the phone server with the saved draft.':'Phone server disabled.';
 $('applyButton').innerHTML=(pending?'Apply changes':'Apply again')+' <span aria-hidden="true">↗</span>';
}
function render(){
 if(!draft)return;
 renderNav();renderBar();
 const p=pages[page];$('pageTitle').textContent=p.label;$('pageDescription').textContent=p.description;
 $('eyebrow').textContent=page==='overview'?'YOUR TELEPHONY WORKSPACE':'TELEPHONY / '+p.label.toUpperCase();
 $('sampleBanner').innerHTML=draft.demo?'<div class="notice sample">'+icon('info')+'<div><strong>You are viewing sample data.</strong><p>Explore the layout. This sample data is not used for live calls or registrations.</p></div>'+action('Start own configuration','reset-blank','','quiet')+'</div>':'';
 $('pageActions').innerHTML=({overview:(!draft.connections.length&&!draft.devices.length&&!draft.runtime_enabled? action('View sample data','reset-sample','','secondary'):''),accounts:addButton('Add SIP account','accounts'),numbers:addButton('Add phone number','numbers'),devices:addButton('Add kiosk','devices'),contacts:addButton('Add contact','contacts'),network:'',diagnostics:action('Refresh status','refresh','','secondary')})[page];
 $('pageContent').innerHTML=({overview:overview,accounts:accountsPage,numbers:numbersPage,devices:devicesPage,contacts:contactsPage,network:networkPage,diagnostics:diagnosticsPage})[page]();
}
function overview(){
 const connected=draft.devices.filter(d=>(live.devices||[]).some(s=>s.extension===d.extension&&s.registered)).length;
 const stats=[['SIP Accounts',draft.connections.length,'accounts','shield','Providers & credentials'],['Phone Numbers',draft.numbers.length,'numbers','phone','Inbound & outbound'],['Kiosks & Devices',draft.devices.length,'devices','devices',connected+' connected now']];
 const steps=[['accounts','Add SIP account','Your provider and its login credentials.',draft.connections.length>0],['numbers','Assign phone number','A line, a number, and its ring targets.',draft.numbers.length>0],['devices','Connect kiosks','A separate extension for each device.',draft.devices.length>0||draft.audio.phone_password_set],['network','Configure network','Server address and SIP ports.',!!draft.network.listen_address]];
 const done=steps.filter(s=>s[3]).length;
 return '<div class="stats-grid">'+stats.map((s,i)=>'<a class="card stat-card" href="#'+s[2]+'"><div><div class="stat-label">'+s[0]+'</div><div class="stat-number">'+s[1]+'</div><div class="stat-footer">'+s[4]+'</div></div>'+tile(s[3],i===1?'blue':i===2?'amber':'')+'</a>').join('')+'</div>'+
 '<div class="dashboard-grid"><div class="stack"><section class="card"><div class="card-header"><div><h2>Ready to set up your line?</h2><p class="muted">Four building blocks, clearly separated.</p></div>'+badge(done+' / 4',done===4?'good':'')+'</div><div class="card-body"><div class="setup-progress"><span class="progress-'+done+'"></span></div>'+steps.map((s,i)=>'<div class="check-row"><span class="check-step'+(s[3]?' done':'')+'">'+(s[3]?icon('check'):i+1)+'</span><div><h3>'+s[1]+'</h3><p>'+s[2]+'</p></div><a class="text-link" href="#'+s[0]+'">'+(s[3]?'Open':'Set up')+icon('arrow')+'</a></div>').join('')+'</div></section>'+
 '<section class="card"><div class="card-header"><div><h2>How the sections connect</h2><p class="muted">Credentials live on the SIP account. Ring targets live on the number.</p></div></div><div class="card-body"><div class="flow"><div class="flow-node">'+tile('shield')+'SIP Account<small>Provider registration</small></div><span class="flow-arrow">→</span><div class="flow-node">'+tile('phone','blue')+'Phone Number<small>Number & call rules</small></div><span class="flow-arrow">→</span><div class="flow-node">'+tile('devices','amber')+'Kiosks<small>Microphone & speaker</small></div></div></div></section></div>'+
 '<div class="stack"><section class="card"><div class="card-header"><h2>Phone Server</h2>'+badge(live.asterisk_running?'Active':'Off',live.asterisk_running?'good':'')+'</div><div class="card-body"><div class="server-state"><span class="server-indicator">'+icon('server')+'</span><div><strong>'+(live.asterisk_running?'Ready for connections':'Not running yet')+'</strong><p class="muted">'+(live.asterisk_running?'Asterisk is handling SIP connections.':'You can edit drafts before enabling it.')+'</p></div></div>'+row('SIP Address',(draft.network.listen_address||'Not set yet')+':'+draft.network.sip_port)+row('RTP Range','30000–30100 / UDP')+row('Configuration','Draft '+state.revision)+'<p class="inline-info">Saved accounts and devices are managed by this gateway.</p><a class="text-link" href="#network">Server settings '+icon('arrow')+'</a></div></section>'+
 '<section class="card"><div class="card-header"><h2>Your Numbers</h2><a class="text-link" href="#numbers">All '+icon('arrow')+'</a></div><div class="card-body">'+(draft.numbers.length?draft.numbers.slice(0,3).map(n=>'<div class="key-value"><div><strong>'+e(n.name)+'</strong><div class="muted small">'+e(n.number)+'</div></div>'+numberStatus(n)+'</div>').join(''):'<p class="empty-inline">No phone number added yet.</p>')+'</div></section></div></div>';
}
function accountsPage(){
 if(!draft.connections.length)return empty('Your line starts here.','Create your SIP account first. Then assign numbers and kiosks in their own sections.','accounts','Add SIP account');
 return '<div class="content-toolbar"><p class="muted">'+draft.connections.length+' account'+(draft.connections.length===1?'':'s')+' · Passwords are hidden after saving.</p></div><div class="record-grid">'+draft.connections.map(c=>'<article class="card record-card"><div class="record-top">'+tile('shield')+'<div><span class="record-title">'+e(c.name)+'</span><div class="record-subtitle">'+e(providers[c.provider]?.name||c.provider)+'</div></div>'+connectionStatus(c)+'</div><div class="record-details"><div><span>Registrar</span><strong>'+e(c.registrar||providers[c.provider]?.registrar||'Not set yet')+'</strong></div><div><span>Login</span><strong>'+e(c.auth_mode==='access'?'Line-based':c.auth_username||'Not set yet')+'</strong></div><div><span>Phone number</span><strong>'+e(draft.numbers.find(n=>n.connection_id===c.id)?.number||'Unassigned')+'</strong></div></div><div class="record-footer"><span class="small muted">'+(c.auth_password_set?'Password saved':c.auth_mode==='access'?'No SIP password':'Password not set')+'</span><div class="record-actions">'+editButton('accounts',c.id)+deleteButton('accounts',c.id)+'</div></div></article>').join('')+'</div>';
}
function numbersPage(){
 if(!draft.numbers.length)return empty('Where should calls ring?','A phone number links your SIP account to the right kiosks. Credentials stay in SIP Accounts.','numbers','Add phone number');
 return '<div class="content-toolbar"><p class="muted">'+draft.numbers.length+' number'+(draft.numbers.length===1?'':'s')+'</p><label class="form-field small">Default outbound<select id="outboundSelect" aria-label="Default outbound number"><option value="">No outbound calls</option>'+draft.numbers.filter(n=>n.incoming_mode==='normal').map(n=>'<option value="'+e(n.id)+'"'+(draft.outbound_number===n.id?' selected':'')+'>'+e(n.name+' · '+n.number)+'</option>').join('')+'</select></label></div><div class="card table-wrap"><table><thead><tr><th>PHONE NUMBER</th><th>SIP ACCOUNT</th><th>RING TARGETS</th><th>STATUS</th><th><span class="muted">ACTIONS</span></th></tr></thead><tbody>'+draft.numbers.map(n=>'<tr><td><strong>'+e(n.name)+'</strong>'+(draft.outbound_number===n.id?' <span class="badge good">Default</span>':'')+'<small class="number-text">'+e(n.number)+'</small></td><td>'+e(account(n.connection_id)?.name||'Unassigned')+'<small>'+e(n.incoming_mode==='announcement'?'Announcement':n.incoming_mode==='reject'?'Reject calls':'Normal calls')+'</small></td><td><div class="target-chips">'+targetNames(n).map(name=>'<span class="target-chip">'+e(name)+'</span>').join('')+'</div></td><td>'+numberStatus(n)+'</td><td><div class="record-actions">'+editButton('numbers',n.id)+deleteButton('numbers',n.id)+'</div></td></tr>').join('')+'</tbody></table></div>';
}
function devicesPage(){
 const intro='<div class="notice">'+icon('info')+'<div><strong>One extension per kiosk.</strong><p>Enter the PBX address, SIP port, extension, and device password in the native Kiosk Satellite SIP plugin.</p></div></div>';
 const cards=draft.devices.length?'<div class="record-grid">'+draft.devices.map(d=>'<article class="card record-card"><div class="record-top">'+tile('devices','amber')+'<div><span class="record-title">'+e(d.name)+'</span><div class="record-subtitle">'+e(d.room||'No room assigned')+'</div></div>'+deviceStatus(d)+'</div><div class="record-details"><div><span>Extension</span><strong class="mono">'+e(d.extension)+'</strong></div><div><span>Device IP</span><strong>'+e(d.address||'Not set')+'</strong></div><div><span>Rings for</span><strong>'+e(draft.numbers.filter(n=>!n.incoming_devices.length||n.incoming_devices.includes(d.extension)).map(n=>n.name).join(', ')||'No number yet')+'</strong></div></div><div class="record-footer"><button class="text-link" data-action="connect-device" data-id="'+e(d.id)+'">Connection details '+icon('arrow')+'</button><div class="record-actions">'+editButton('devices',d.id)+deleteButton('devices',d.id)+'</div></div></article>').join('')+'</div>':empty('Your first kiosk is waiting.','Add a tablet or SIP device. It gets its own numeric extension.','devices','Add kiosk');
 return intro+cards+'<div class="content-toolbar extra-top"><p class="muted">Legacy single device or Intercom bridge?</p>'+action('Other audio targets','audio-settings','','quiet')+'</div>';
}
function contactsPage(){
 if(!draft.contacts.length)return empty('People instead of numbers.','Store frequent contacts for the web phone page. Manage devices and extensions under Kiosks & Devices.','contacts','Add contact');
 return '<div class="card table-wrap"><table><thead><tr><th>CONTACT</th><th>PHONE NUMBER</th><th>ROOM / NOTE</th><th>ACTIONS</th></tr></thead><tbody>'+draft.contacts.map(c=>'<tr><td><strong>'+e(c.name)+'</strong>'+(c.favorite?' <span class="badge good">Favorite</span>':'')+'</td><td class="number-text">'+e(c.number)+'</td><td>'+e(c.room||'—')+'</td><td><div class="record-actions">'+editButton('contacts',c.id)+deleteButton('contacts',c.id)+'</div></td></tr>').join('')+'</tbody></table></div>';
}
function networkPage(){
 const n=draft.network,w=draft.web;
 return '<form id="networkForm"><section class="card form-card"><div class="form-card-header">'+tile('network')+'<div><h2>Server & Home Network</h2><p class="muted">The address where your kiosks reach the phone server.</p></div></div><div class="form-grid">'+field('listen_address','HAOS IPv4 address',n.listen_address,{placeholder:'Local HAOS IP',help:'The static LAN address of your Home Assistant system.'})+field('local_network','Local network (CIDR)',n.local_network,{placeholder:'Local IPv4 network / prefix',help:'Use the subnet mask from Home Assistant or your router.'})+field('sip_port','Phone server SIP port',n.sip_port,{type:'number',help:'Default 5070. Use a free port on your LAN.'})+field('external_address','Public IPv4 address (optional)',n.external_address,{help:'Only enter if required for NAT audio.'})+'</div>'+row('RTP Audio','30000–30100 / UDP')+row('Local AMI','127.0.0.1:5038')+'</section>'+
 '<section class="card form-card"><div class="form-card-header">'+tile('server','blue')+'<div><h2>Phone Server</h2><p class="muted">Draft configuration and live telephony are separate.</p></div></div>'+switchField('runtime_enabled','Enable phone server',draft.runtime_enabled,'Starts only after clicking "Apply changes". Requires configured accounts and devices.')+'<p class="inline-info">Apply activates the saved draft and restarts the phone server. Provider credentials stay on this gateway.</p></section>'+
 '<section class="card form-card"><div class="form-card-header">'+tile('shield')+'<div><h2>Web Phone Page on LAN</h2><p class="muted">Administration stays exclusively inside Home Assistant.</p></div></div>'+switchField('lan_enabled','Allow web phone page on local network',w.lan_enabled,'Requires a separate web username and password.')+'<div class="form-grid">'+field('web_username','Web username',w.web_username,{max:40})+field('web_password','Web password','',{type:'password',minLength:12,max:256,placeholder:w.web_password_set?'Saved · leave blank to keep':'At least 12 characters'})+'</div>'+row('Web port',state.gateway_port)+'<p class="inline-info">Restart the add-on after changing LAN access settings.</p></section><div class="form-footer"><button class="button primary" type="submit">Save network draft</button></div></form>';
}
function diagnosticsPage(){
 const items=[['Phone Server',live.asterisk_running?'Asterisk running':'Off',live.asterisk_running?'good':''],...draft.connections.map(c=>{const n=draft.numbers.find(n=>n.connection_id===c.id);const s=(live.lines||[]).find(s=>s.id===n?.id);return [c.name,s?.registered?'Registered':c.enabled?'Not registered yet':'Disabled',s?.registered?'good':''];}),...draft.devices.map(d=>[d.name+' · '+d.extension,(live.devices||[]).some(s=>s.extension===d.extension&&s.registered)?'Connected':'Not registered',''])];
 return '<div class="dashboard-grid"><section class="card"><div class="card-header"><h2>Connections</h2>'+badge('Live status')+'</div>'+items.map(i=>'<div class="diagnostic-row"><div><strong>'+e(i[0])+'</strong></div>'+badge(i[1],i[2])+'</div>').join('')+(live.startup_error?'<div class="diagnostic-row"><p class="danger">'+e(live.startup_error)+'</p></div>':'')+'</section><div class="stack"><section class="card"><div class="card-header"><h2>Configuration</h2></div><div class="card-body">'+row('Draft',state.revision)+row('Last applied',state.applied.revision<0?'Not yet':state.applied.revision)+row('Environment','SIP Phone · 26.10.18-local.1')+'<p class="inline-info">Exports exclude passwords, keys, and PINs.</p>'+action('Export configuration','export','','secondary')+'</div></section><section class="card"><div class="card-header"><h2>Test Audio</h2></div><div class="card-body"><p class="muted small">On a registered native kiosk, dial <strong>600</strong>. The echo test stays local to the phone server.</p><p class="inline-info">Test the alternative Intercom bridge here once configured and applied.</p><div class="settings-tabs">'+action('Check bridge','probe','','secondary')+action('Bridge echo','echo','','secondary')+'</div></div></section></div></div>';
}
function openEditor(kind,item=null){
 previousFocus=document.activeElement;editor={kind,id:item?.id||null,original:item};
 $('editorEyebrow').textContent=({accounts:'SIP ACCOUNT',numbers:'PHONE NUMBER',devices:'KIOSK / DEVICE',contacts:'PHONEBOOK',audio:'OTHER AUDIO TARGETS',connect:'CONNECTION DETAILS'})[kind];
 $('editorTitle').textContent=kind==='audio'?'Other Audio Targets':kind==='connect'?item.name:item?'Edit Entry':({accounts:'Add SIP Account',numbers:'Add Phone Number',devices:'Add Kiosk',contacts:'Add Contact'})[kind];
 $('editorBody').innerHTML=({accounts:accountEditor,numbers:numberEditor,devices:deviceEditor,contacts:contactEditor,audio:audioEditor,connect:connectEditor})[kind](item||{});
 $('saveEntity').textContent=kind==='connect'?'Done':'Save draft';
 $('editorBackdrop').hidden=false;document.body.classList.add('modal-open');
 if(kind==='accounts')updateAuthVisibility();
 if(kind==='numbers')updateNumberVisibility();
 if(kind==='audio')updateAudioVisibility();
 const first=$('editorBody').querySelector('input:not([type=checkbox]),select,button');if(first)first.focus();
}
function closeEditor(){$('editorBackdrop').hidden=true;$('editorBody').replaceChildren();document.body.classList.remove('modal-open');editor=null;if(previousFocus?.isConnected)previousFocus.focus();else $('main').focus();}
function accountEditor(c){
 return field('name','SIP account name',c.name||'',{required:true,max:80,placeholder:'e.g. Linphone'})+
 field('provider','Provider',c.provider||'custom',{options:Object.entries(providers).map(([value,p])=>({value,label:p.name}))})+
 '<p id="providerHint" class="inline-info">'+e(providers[c.provider||'custom']?.hint||'')+'</p>'+
 field('auth_mode','Authentication',c.auth_mode||'password',{options:[{value:'password',label:'SIP username and password'},{value:'access',label:'Line-based (Telekom residential)'}]})+
 '<div id="authFields"><div class="form-grid">'+field('auth_username','SIP username / Auth ID',c.auth_username||'',{max:120})+field('auth_password','SIP password','',{type:'password',max:256,placeholder:c.auth_password_set?'Saved · leave blank to keep':'SIP account password'})+'</div><p class="inline-info">Re-enter the password if you change login details. It is hidden after saving.</p></div>'+
 '<div class="form-grid">'+field('registrar','Registrar',c.registrar||'',{placeholder:'sip.linphone.org'})+field('domain','SIP domain',c.domain||'',{placeholder:'sip.linphone.org'})+'</div>'+
 '<details class="details"><summary>Advanced SIP settings</summary><div class="form-grid">'+['client_user','contact_user','from_user','realm','outbound_proxy','stun_server'].map((key,i)=>field(key,['Client user (login ID)','Contact user (inbound ID)','From user (caller ID)','Realm','Outbound proxy','STUN server'][i],c[key]||'')).join('')+'</div>'+field('transport','Transport',c.transport||'udp',{options:[{value:'udp',label:'UDP'},{value:'tcp',label:'TCP'},{value:'tls',label:'TLS (SRTP)'}]})+'</details>'+
 switchField('enabled','Register when applied',c.enabled===true,'Saving a draft does not connect to the provider yet.');
}
function numberEditor(n){
 const used=draft.numbers.filter(x=>x.id!==n.id).map(x=>x.connection_id);
 return field('name','Line name',n.name||'',{required:true,max:80,placeholder:'e.g. Main line'})+
 field('number','Phone number',n.number||'',{type:'tel',required:true,max:16,placeholder:'+country code and number'})+
 field('connection_id','SIP account',n.connection_id||draft.connections.find(c=>!used.includes(c.id))?.id||'',{required:true,options:[{value:'',label:'Select SIP account'},...draft.connections.map(c=>({value:c.id,label:c.name+(used.includes(c.id)?' · already assigned':''),disabled:used.includes(c.id)}))],help:'This gateway supports one number per SIP login.'})+
 field('incoming_mode','Incoming calls',n.incoming_mode||'normal',{options:[{value:'normal',label:'Ring on kiosks'},{value:'reject',label:'Reject'},{value:'announcement',label:'Announcement from allowed callers'}]})+
 '<div id="ringFields"><div class="editor-section"><h3>Ring targets</h3>'+field('ring_mode','Ring on',(n.incoming_devices||[]).length?'selected':'all',{options:[{value:'all',label:'All active kiosks'},{value:'selected',label:'Selected kiosks'}]})+'<div class="targets-grid" id="targetOptions">'+draft.devices.filter(d=>d.enabled).map(d=>'<label class="check-option"><input type="checkbox" name="targets" value="'+e(d.extension)+'"'+((n.incoming_devices||[]).includes(d.extension)?' checked':'')+'>'+e(d.name)+'<small>'+e(d.extension)+'</small></label>').join('')+(draft.audio.phone_password_set&&!draft.devices.some(d=>d.extension==='100')?'<label class="check-option"><input type="checkbox" name="targets" value="100"'+((n.incoming_devices||[]).includes('100')?' checked':'')+'>Phone 100<small>100</small></label>':'')+'</div><p class="inline-info">Once one kiosk answers, the others stop ringing.</p></div></div>'+
 '<div id="announcementFields" class="editor-section"><h3>Announcement</h3>'+field('announcement_callers','Allowed callers',(n.announcement_callers||[]).join('\n'),{type:'textarea',help:'One international number per line. Hidden and unlisted callers are rejected.'})+field('announcement_pin','Optional PIN','',{type:'password',max:6,minLength:6,placeholder:n.announcement_pin_set?'PIN saved · leave blank to keep':'Six digits'})+switchField('announcement_clear_pin','Remove stored PIN',false)+field('announcement_max_seconds','Max duration (seconds)',n.announcement_max_seconds||180,{type:'number',min:10,maxNumber:600})+switchField('announcement_auto_answer','Request auto-answer',n.announcement_auto_answer===true,'For announcements only; the SIP target must support it.')+'</div>';
}
function deviceEditor(d){
 const used=new Set(draft.devices.map(x=>x.extension));let ext=101;while(used.has(String(ext))||ext===600)ext++;
 return '<div class="form-grid">'+field('name','Kiosk name',d.name||'',{required:true,max:80,placeholder:'e.g. Kitchen'})+field('room','Room',d.room||'',{max:80,placeholder:'Optional'})+'</div>'+
 field('address','Kiosk IPv4 address',d.address||'',{placeholder:'Optional · device IP',help:'Stored for reference only. Registration happens over SIP.'})+
 '<div class="editor-section"><h3>Device Registration</h3><div class="form-grid">'+field('extension','Extension',d.extension||String(ext),{required:true,max:79,readonly:d.extension==='100',help:d.extension==='100'?'Legacy extension · existing registration preserved':'1 to 79 digits · 100 and 600 are reserved'})+field('password','Device SIP password','',{type:'password',minLength:12,max:256,placeholder:d.password_set?'Saved · leave blank to keep':'At least 12 characters'})+'</div><p class="inline-info">Enter this extension and device password in the kiosk\'s native SIP plugin. Provider credentials stay on the SIP account.</p></div>'+
 switchField('enabled','Enable kiosk',d.enabled!==false,'Can receive calls after applying.');
}
function contactEditor(c){return field('name','Contact name',c.name||'',{required:true,max:80})+field('number','Phone number',c.number||'',{required:true,type:'tel',max:20})+field('kind','Display as',c.kind||'phone',{options:[{value:'phone',label:'Phone contact'},{value:'kiosk',label:'Kiosk / Room card'}]})+field('room','Room / Note',c.room||'',{max:80})+switchField('favorite','Show as favorite',c.favorite===true);}
function audioEditor(){
 const a=draft.audio;
 return '<p class="inline-info">Native kiosks use their own extensions. Legacy single-device and Intercom bridge settings are here.</p>'+
 field('audio_target','Audio target',a.audio_target,{options:[{value:'sip',label:'Native SIP devices'},{value:'kiosk',label:'Alternative KS Intercom bridge'}]})+
 (draft.devices.some(d=>d.extension==='100')?'<p class="inline-info">Legacy extension 100 is managed under Kiosks & Devices.</p>':field('phone_password','Password for single device 100','',{type:'password',minLength:12,max:256,placeholder:a.phone_password_set?'Saved · leave blank to keep':'Optional when using additional kiosks'}))+
 '<div id="bridgeFields" class="editor-section"><h3>Intercom Bridge</h3><div class="form-grid">'+field('kiosk_address','Kiosk address',a.kiosk_address)+field('kiosk_port','Remote admin / identity port',a.kiosk_port,{type:'number'})+'</div>'+field('intercom_key','Shared intercom key','',{type:'password',minLength:16,max:256,placeholder:a.intercom_key_set?'Saved · leave blank to keep':'Key from KS'})+field('intercom_port','Intercom callback port',a.intercom_port,{type:'number',help:'Default 8090. Must differ from SIP and web ports.'})+'</div>';
}
function connectEditor(d){
 return '<div class="notice">'+icon('info')+'<div>Enter these values in the <strong>SIP Phone for Kiosk Satellite</strong> plugin on the kiosk.</div></div>'+
 row('PBX address',draft.network.listen_address||'Configure network first')+row('PBX SIP port',draft.network.sip_port)+row('Device extension',d.extension)+row('Device SIP password',d.password_set?'The password assigned to this kiosk':'No device password saved yet')+
 '<p class="inline-info">After clicking "Apply changes" and successful registration, the plugin shows "Ready". Dial 600 for the local echo test.</p>';
}
function formValue(form,key){const el=form.elements.namedItem(key);return el?.type==='checkbox'?el.checked:el?.type==='password'?el.value:(el?.value||'').trim();}
function updateAuthVisibility(){const form=$('editorForm');$('authFields').hidden=formValue(form,'auth_mode')==='access';}
function updateNumberVisibility(){const form=$('editorForm');$('ringFields').hidden=formValue(form,'incoming_mode')!=='normal';$('announcementFields').hidden=formValue(form,'incoming_mode')!=='announcement';$('targetOptions').hidden=formValue(form,'ring_mode')==='all';}
function updateAudioVisibility(){$('bridgeFields').hidden=formValue($('editorForm'),'audio_target')!=='kiosk';}
async function saveEditor(event){
 event.preventDefault();if(!editor)return;if(editor.kind==='connect'){closeEditor();return;}
 const next=structuredClone(draft),form=$('editorForm'),kind=editor.kind;
 let value={...(editor.original||{}),id:editor.id||uid(kind[0])};
 if(kind==='accounts'){
  for(const key of ['name','provider','auth_mode','auth_username','auth_password','registrar','domain','client_user','contact_user','from_user','realm','outbound_proxy','transport','stun_server','enabled'])value[key]=formValue(form,key);
 }else if(kind==='numbers'){
  for(const key of ['name','number','connection_id','incoming_mode','announcement_pin','announcement_clear_pin','announcement_auto_answer'])value[key]=formValue(form,key);
  value.number=value.number.replace(/\s/g,'');value.announcement_callers=formValue(form,'announcement_callers').split(/[\n,]/).map(x=>x.trim()).filter(Boolean);
  value.announcement_max_seconds=Number(formValue(form,'announcement_max_seconds'));
  value.incoming_devices=formValue(form,'ring_mode')==='all'?[]:[...form.querySelectorAll('input[name="targets"]:checked')].map(el=>el.value);
  if(formValue(form,'incoming_mode')==='normal'&&formValue(form,'ring_mode')==='selected'&&!value.incoming_devices.length){toast('Select at least one kiosk or choose "All active kiosks".',true);return;}
  if(!next.outbound_number&&value.incoming_mode==='normal')next.outbound_number=value.id;
 }else if(kind==='devices'){
  for(const key of ['name','room','address','extension','password','enabled'])value[key]=formValue(form,key);
 }else if(kind==='contacts'){
  for(const key of ['name','number','room','favorite','kind'])value[key]=formValue(form,key);
  value.number=value.number.replace(/\s/g,'');
 }else if(kind==='audio'){
  for(const key of ['phone_password','audio_target','kiosk_address','intercom_key'])next.audio[key]=formValue(form,key);
  for(const key of ['kiosk_port','intercom_port'])next.audio[key]=Number(formValue(form,key));
 }
 if(kind!=='audio'){const listKey=kind==='accounts'?'connections':kind;const index=next[listKey].findIndex(i=>i.id===value.id);if(index<0)next[listKey].push(value);else next[listKey][index]=value;}
 if(await save(next))closeEditor();
}
async function remove(kind,id){
 const listKey=kind==='accounts'?'connections':kind;const item=draft[listKey].find(x=>x.id===id);
 if(kind==='accounts'&&draft.numbers.some(n=>n.connection_id===id)){toast('Unassign this SIP account from its phone number or remove the number first.',true);return;}
 if(kind==='devices'&&draft.numbers.some(n=>n.incoming_devices.includes(item.extension))){toast('Remove this kiosk from phone number ring targets first.',true);return;}
 if(!confirm('Remove "'+item.name+'" from the draft? The running configuration only changes after applying.'))return;
 const next=structuredClone(draft);next[listKey]=next[listKey].filter(x=>x.id!==id);
 if(kind==='numbers'&&next.outbound_number===id)next.outbound_number='';
 await save(next);
}
async function reset(sample){
 if((draft.connections.length||draft.devices.length||draft.numbers.length)&&!confirm('Replace the saved draft with '+(sample?'sample data':'a blank configuration')+'? The running configuration stays active until applied.'))return;
 try{adopt(await api('api/setup/workspace/reset',{revision:state.revision,sample}));toast(sample?'Sample data loaded. No live connections are made.':'Blank configuration ready.');}catch(error){toast(error.message,true);}
}
async function refreshStatus(showToast=false){
 try{const response=await api('api/status');live=response;if(!editor&&!formDirty)render();if(showToast)toast('Status refreshed.');}catch(error){if(showToast)toast(error.message,true);}
}
async function handleAction(button){
 const actionName=button.dataset.action,id=button.dataset.id;
 if(actionName?.startsWith('add-')){
  const kind=actionName.slice(4);
  if(kind==='numbers'&&!draft.connections.length){toast('Create a SIP account first.',true);openEditor('accounts');return;}
  openEditor(kind);return;
 }
 if(actionName?.startsWith('edit-')){const kind=actionName.slice(5);openEditor(kind,draft[kind==='accounts'?'connections':kind].find(x=>x.id===id));return;}
 if(actionName?.startsWith('delete-')){await remove(actionName.slice(7),id);return;}
 if(actionName==='connect-device')openEditor('connect',draft.devices.find(d=>d.id===id));
 if(actionName==='audio-settings')openEditor('audio');
 if(actionName==='reset-sample')await reset(true);
 if(actionName==='reset-blank')await reset(false);
 if(actionName==='refresh')await refreshStatus(true);
 if(actionName==='export'){
  const blob=new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='sip-phone-workspace-without-secrets.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 if(actionName==='probe'||actionName==='echo'){
  if(!live.media_bridge){toast('Configure and apply the Intercom bridge first.',true);return;}
  if(actionName==='echo'&&!confirm('Start local echo test on the configured kiosk?'))return;
  try{const data=await api(actionName==='probe'?'api/intercom/probe':'api/intercom/test',{});toast(data.message);await refreshStatus();}catch(error){toast(error.message,true);}
 }
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(button&&!busy)handleAction(button).catch(error=>toast(error.message,true));});
$('editorForm').addEventListener('submit',saveEditor);
$('closeEditor').addEventListener('click',closeEditor);$('cancelEditor').addEventListener('click',closeEditor);
$('editorBackdrop').addEventListener('click',event=>{if(event.target===$('editorBackdrop'))closeEditor();});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&editor)closeEditor();
 if(event.key==='Tab'&&editor){const items=[...$('editorBackdrop').querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea')].filter(el=>el.getClientRects().length);const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}
});
$('editorForm').addEventListener('change',event=>{
 if(!editor)return;const form=$('editorForm');
 if(editor.kind==='accounts'&&event.target.name==='provider'){
  const p=providers[event.target.value]||{};
  for(const key of ['registrar','domain','realm','stun_server','outbound_proxy','client_user','contact_user','from_user'])form.elements.namedItem(key).value=p[key]||'';
  if(form.elements.namedItem('transport'))form.elements.namedItem('transport').value=p.transport||'udp';
  form.elements.namedItem('auth_mode').value=p.auth_mode||'password';form.elements.namedItem('auth_username').value=p.auth_mode==='access'?'anonymous@t-online.de':'';
  form.elements.namedItem('auth_password').value='';form.elements.namedItem('auth_password').placeholder='Password for the new SIP account';$('providerHint').textContent=p.hint||'';updateAuthVisibility();
 }
 if(editor.kind==='accounts'&&event.target.name==='auth_mode')updateAuthVisibility();
 if(editor.kind==='numbers')updateNumberVisibility();
 if(editor.kind==='audio')updateAudioVisibility();
});
document.addEventListener('submit',async event=>{
 if(event.target.id!=='networkForm')return;event.preventDefault();
 const form=event.target,next=structuredClone(draft);
 for(const key of ['listen_address','local_network','external_address'])next.network[key]=formValue(form,key);
 next.network.sip_port=Number(formValue(form,'sip_port'));next.runtime_enabled=formValue(form,'runtime_enabled');
 for(const key of ['lan_enabled','web_username','web_password'])next.web[key]=formValue(form,key);
 await save(next);
});
document.addEventListener('input',event=>{if(event.target.closest('#networkForm'))formDirty=true;});
document.addEventListener('change',async event=>{
 if(event.target.id==='outboundSelect'){const next=structuredClone(draft);next.outbound_number=event.target.value;await save(next);}
 if(event.target.closest('#networkForm'))formDirty=true;
});
function navigate(){
 const desired=location.hash.slice(1);const next=pages[desired]?desired:'overview';
 if(formDirty&&next!==page&&!confirm('Discard unsaved network changes?')){history.replaceState(null,'','#'+page);return;}
 page=next;formDirty=false;$('sidebar')?.classList.remove('open');document.querySelector('.sidebar').classList.remove('open');render();
}
window.addEventListener('hashchange',navigate);
window.addEventListener('beforeunload',event=>{if(formDirty){event.preventDefault();event.returnValue='';}});
$('menuToggle').addEventListener('click',()=>document.querySelector('.sidebar').classList.toggle('open'));
$('themeToggle').addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('sip-phone-workspace-theme',next);}catch{}});
try{document.documentElement.dataset.theme=localStorage.getItem('sip-phone-workspace-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}catch{}
$('applyButton').addEventListener('click',async()=>{
 if(formDirty){toast('Save the network changes as a draft first.',true);return;}
 if(draft.demo){toast('Sample data cannot be activated. Start your own configuration.',true);return;}
 if(draft.runtime_enabled&&!confirm('Apply configuration and restart the phone server?'))return;
 busy=true;setBusy();try{const result=await api('api/setup/workspace/apply',{revision:state.revision});adopt(result);toast(result.message);}catch(error){toast(error.message,true);}finally{busy=false;setBusy();}
});
async function load(){try{const result=await api('api/setup/workspace');providers=result.providers;state=result;draft=result.draft;live=result.status;navigate();setBusy();}catch(error){$('pageContent').innerHTML='<div class="card empty-state"><h2>Connection unavailable</h2><p>'+e(error.message)+'</p><button class="button" data-action="reload">Retry</button></div>';toast(error.message,true);}}
document.addEventListener('click',event=>{if(event.target.closest('[data-action="reload"]'))load();});
setInterval(()=>{if(state)refreshStatus();},15000);
load();
