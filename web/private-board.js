
const privateBoardButton = $('#private-board-button');
const privateBoardDialog = $('#private-board-dialog');
const privateBoardError = $('#private-board-error');
const privateTaskList = $('#private-task-list');

function syncPrivateBoardAccess() {
  privateBoardButton.hidden = !canOperate();
  if (!canOperate() && privateBoardDialog.open) privateBoardDialog.close();
}
const previousPrivateRoleUI = applyRoleUI;
applyRoleUI = function () {
  previousPrivateRoleUI();
  syncPrivateBoardAccess();
};
syncPrivateBoardAccess();

async function privateTaskRequest(method = 'GET', body) {
  const request = method==='GET' ? {cache:'no-store'} : {method, headers:{'content-type':'application/json'}, body:JSON.stringify(body)};
  const result = await fetch('/api/private-tasks',request);
  const data = await result.json();
  if (!result.ok) throw Error(data.error || 'No pudimos guardar la actividad.');
  return data;
}
async function loadPrivateBoard() {
  const owner = currentUserId;
  const {tasks} = await privateTaskRequest();
  if (!privateBoardDialog.open || currentUserId!==owner || !canOperate()) return;
  privateTaskList.innerHTML = tasks.map(task=>`<form class="private-task-form private-task-record" data-private-task="${esc(task.id)}" data-version="${task.version}">
    <label>Título<input name="title" required maxlength="120" value="${esc(task.title)}"></label>
    <label>Estado<select name="status">${statuses.map(value=>`<option ${value===task.status?'selected':''}>${esc(value)}</option>`).join('')}</select></label>
    <label>Entrega<input name="due_date" type="date" value="${esc(task.due_date||'')}"></label>
    <button type="submit" class="updates-link">Guardar</button>
  </form>`).join('') || '<p class="muted">Todavía no tienes tareas privadas.</p>';
}
privateBoardButton.onclick = async () => {
  if (!canOperate() || privateBoardDialog.open) return;
  privateBoardError.textContent = '';
  $('#private-task-add').reset();
  privateTaskList.textContent = 'Cargando actividades…';
  privateBoardDialog.showModal();
  try { await loadPrivateBoard(); }
  catch(error) { privateTaskList.textContent=''; privateBoardError.textContent=error.message; }
};
privateBoardDialog.addEventListener('close',()=>{
  privateTaskList.textContent='';
  privateBoardError.textContent='';
  $('#private-task-add').reset();
});
privateBoardDialog.addEventListener('submit',async event=>{
  const form=event.target;
  if (!form.matches('.private-task-form')) return;
  event.preventDefault();
  const button=event.submitter||form.querySelector('[type=submit]');
  if (!canOperate()||button.disabled) return;
  const values=new FormData(form);
  const editing=form.classList.contains('private-task-record');
  const body={title:values.get('title'),due_date:values.get('due_date'),status:values.get('status')||'Pendiente'};
  if(editing)Object.assign(body,{id:form.dataset.privateTask,version:Number(form.dataset.version)});
  button.disabled=true;
  privateBoardError.textContent='';
  try{
   await privateTaskRequest(editing?'PATCH':'POST',body);
   if(!editing)form.reset();
   await loadPrivateBoard();
   toast('Tarea privada guardada');
  }catch(error){privateBoardError.textContent=error.message}
  finally{button.disabled=false}
});
