function saveQuickTask(title,space,project,start=todayCancun(),end=start,assigneeId=currentUserId){
 if(!title||title.length>120)return 'Escribe un título de 1 a 120 caracteres.';
 if(!space?.projects.includes(project)||!clientSpaceAccess(currentUser(),space))return 'No puedes crear una tarea en este proyecto.';
 if(!start||!end||start>end)return 'La fecha de entrega debe ser igual o posterior a la de elaboración.';
 const assignee=data.users.find(user=>user.id===assigneeId&&clientEligibleOwner(user,space));
 if(!assignee)return 'Selecciona un responsable con acceso a este espacio.';
 const id=Math.max(Date.now(),...data.tasks.map(t=>t.id+1));
 const task={id,title,project,workspaceId:space.id,createdBy:currentUserId,parentId:null,notes:[],owner:assignee.name,assigneeIds:[assignee.id],status:'Pendiente',priority:'Media',start,end};
 if(!persistChange(()=>data.tasks.push(task)))return 'No se pudo agregar la tarea. Revisa el estado de sincronización.';
 event(`Se creó «${title}» · ${ownerLabel(task)}.`,space.id);
 return '';
}
let quickTaskWorkspace=null,quickTaskBoard=null;
function renderQuickTaskForm(){
 const form=$('#quick-task-form'),select=$('#quick-task-project'),space=workspace();
 const visible=view==='list'&&space.projects.length>0&&nav!=='Resumen'&&nav!=='Actividad';
 form.hidden=!visible;
 if(!visible)return;
 const previous=select.value;
 const defaultProject=space.projects.includes(nav)?nav:null;
 select.innerHTML=space.projects.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join('');
 select.value=quickTaskWorkspace===workspaceId&&quickTaskBoard===nav&&space.projects.includes(previous)?previous:defaultProject||space.projects[0];
 select.hidden=space.projects.length===1;
 quickTaskWorkspace=workspaceId;
 quickTaskBoard=nav;
}
$('#add').onclick=()=>{
 const space=workspace();
 if(!space.projects.length){toast('Primero crea una actividad o proyecto en este espacio.');return}
 if(nav==='Resumen'||nav==='Actividad')nav=space.projects[0];
 view='list';
 render();
 $('#quick-task-title').focus();
};
$('#quick-task-form').onsubmit=e=>{
 e.preventDefault();
 const input=$('#quick-task-title'),error=$('#quick-task-error'),title=input.value.trim(),project=$('#quick-task-project').value;
 const message=saveQuickTask(title,workspace(),project);
 error.textContent=message;
 error.hidden=!message;
 if(message)return;
 input.value='';
 nav=project;
 $('#search').value='';
 $('#person').value='';
 render();
 input.focus();
};
function inlineTaskField(t,field){
 if(!canEditTask(t))return field==='priority'?`<span class="${esc(t.priority)}"><span class="dot"></span>${esc(t.priority)}</span>`:esc(date(t[field]));
 const label={priority:'Prioridad',start:'Inicio',end:'Entrega'}[field];
 const attrs=`data-task-field="${field}" data-field-task="${t.id}" aria-label="${label} de ${esc(t.title)}"`;
 if(field==='priority')return `<select class="inline-task-field" ${attrs}>${['Baja','Media','Alta','Urgente'].map(p=>`<option ${p===t.priority?'selected':''}>${p}</option>`).join('')}</select>`;
 return `<input class="inline-task-field" type="date" value="${esc(t[field])}" ${attrs}>`;
}
document.addEventListener('change',e=>{
 const field=e.target.closest('[data-task-field]');
 if(!field)return;
 const task=data.tasks.find(t=>t.id===Number(field.dataset.fieldTask)),key=field.dataset.taskField,value=field.value;
 if(!task||!canEditTask(task)||!['priority','start','end'].includes(key))return;
 if(key==='priority'?!['Baja','Media','Alta','Urgente'].includes(value):!value||(key==='start'?value>task.end:value<task.start)){
  field.value=task[key];
  toast('La fecha de inicio debe ser anterior o igual a la de entrega.');
  return;
 }
 if(!persistChange(()=>{task[key]=value})){field.value=task[key];return}
 render();
 if(typeof personalHomeOpen!=='undefined'&&personalHomeOpen)renderPersonalHome();
});
let counterRefreshSequence=0;
async function refreshListCounters(){const sequence=++counterRefreshSequence;try{const records=await allUpdateRecords();if(sequence!==counterRefreshSequence)return;listUpdateCounts.clear();for(const t of data.tasks)listUpdateCounts.set(t.id,0);for(const u of records)if(!u.deletedAt&&listUpdateCounts.has(u.taskId))listUpdateCounts.set(u.taskId,listUpdateCounts.get(u.taskId)+1);listCountersUnavailable=false}catch{if(sequence!==counterRefreshSequence)return;listUpdateCounts.clear();listCountersUnavailable=true}document.querySelectorAll('[data-counter-task]').forEach(button=>{const task=data.tasks.find(t=>t.id===+button.dataset.counterTask);if(!task)return;const count=taskUpdateCount(task);button.textContent='◷ '+count;button.setAttribute('aria-label',`${count} comentarios y actualizaciones de ${task.title}. Abrir historial`);button.title=listCountersUnavailable?'No se pudo consultar el historial de actualizaciones. El número conocido corresponde a notas anteriores.':`${count} comentarios y actualizaciones publicadas. Los adjuntos de una publicación cuentan dentro de esa misma actualización.`})}
function setTaskAssignees(taskId,userIds){const task=data.tasks.find(t=>t.id===taskId);if(!canEditTask(task)){toast('Solo el creador o un administrador pueden cambiar los responsables.');return false}const ids=[...new Set(userIds)],allowed=new Set(allowedOwners(data.workspaces.find(w=>w.id===task.workspaceId)).map(name=>data.users.find(u=>u.name===name)?.id));if(!ids.length||ids.some(id=>!allowed.has(id))){toast('Selecciona al menos un usuario con acceso a este espacio.');return false}if(!persistChange(()=>{task.assigneeIds=ids;task.owner=data.users.find(u=>u.id===ids[0]).name}))return false;event(`Responsables actualizados en «${task.title}»: ${ownerLabel(task)}.`,task.workspaceId);render();if(typeof personalHomeOpen!=='undefined'&&personalHomeOpen)renderPersonalHome();toast('Responsables actualizados');return true}
document.addEventListener('click',e=>{const button=e.target.closest('[data-save-assignees]');if(!button)return;const id=+button.dataset.saveAssignees,panel=button.closest('[data-assignees-panel]'),ids=[...panel.querySelectorAll('[data-inline-owner]:checked')].map(input=>input.value);setTaskAssignees(id,ids)});
document.addEventListener('change',e=>{const select=e.target.closest('[data-inline-status]');if(!select)return;state(+select.dataset.inlineStatus,select.value)});
const counterAwareRenderUpdates=renderUpdates;renderUpdates=async function(){await counterAwareRenderUpdates();await refreshListCounters()};
const counterAwareChangeUpdate=changeUpdate;changeUpdate=async function(id,change){const result=await counterAwareChangeUpdate(id,change);if(result)await refreshListCounters();return result};
render();
