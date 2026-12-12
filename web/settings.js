
const settingsButton = $('#settings-button');
const settingsDialog = $('#settings-dialog');
const departmentsDialog = $('#departments-dialog');
const departmentCompany = $('#department-company');
const departmentChoice = $('#department-choice');
const departmentName = $('#department-name');
const departmentSpaces = $('#department-spaces');
const departmentError = $('#department-error');

function departmentNames(company) {
  return [...new Set([
    ...(data.departmentCatalog||[]).filter(entry=>entry.companyId===company).map(entry=>entry.name),
    ...data.workspaces.filter(space=>space.companyId===company).flatMap(space=>space.projects)
  ])].sort((a,b)=>a.localeCompare(b,'es'));
}
function departmentInUse(space, name) {
  const belongs = record=>record.workspaceId===space.id&&record.project===name;
  return data.tasks.some(belongs)||data.columns.some(belongs)||(data.statusConfigs||[]).some(belongs);
}
function refreshDepartmentSpaces() {
  const name = departmentChoice.value;
  const create = name==='__new__';
  $('#department-new-label').hidden = !create;
  departmentName.required = create;
  departmentError.textContent = '';
  const spaces = data.workspaces.filter(space=>space.companyId===departmentCompany.value);
  departmentSpaces.innerHTML = spaces.map(space=>{
    const checked=!create&&space.projects.includes(name);
    const locked=checked&&departmentInUse(space,name);
    return `<label class="check-label"><input type="checkbox" value="${esc(space.id)}" ${checked?'checked':''} ${locked?'disabled':''}> ${esc(space.name)}${locked?' · contiene tareas o configuración':''}</label>`;
  }).join('')||'<p class="muted">Crea un espacio de trabajo para poder vincularlo.</p>';
}
function refreshDepartmentChoices(preferred) {
  const names = departmentNames(departmentCompany.value);
  departmentChoice.innerHTML = names.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('')+'<option value="__new__">＋ Nuevo departamento</option>';
  departmentChoice.value = preferred&&names.includes(preferred)?preferred:names[0]||'__new__';
  refreshDepartmentSpaces();
}
function openDepartments() {
  if (!isAdmin()) return;
  if (!data.companies.length) {
    toast('Crea una empresa para configurar sus departamentos.');
    return;
  }
  $('#department-form').reset();
  departmentCompany.innerHTML = data.companies.map(company=>`<option value="${esc(company.id)}">${esc(company.name)}</option>`).join('');
  departmentCompany.value = data.companies.some(company=>company.id===companyId)?companyId:data.companies[0].id;
  refreshDepartmentChoices();
  departmentsDialog.showModal();
}
departmentCompany.onchange=()=>refreshDepartmentChoices();
departmentChoice.onchange=refreshDepartmentSpaces;

$('#department-form').onsubmit=event=>{
  event.preventDefault();
  if (!isAdmin()) return;
  const company=departmentCompany.value;
  if (!data.companies.some(record=>record.id===company)) return;
  const create=departmentChoice.value==='__new__';
  const name=create?departmentName.value.trim():departmentChoice.value;
  const names=departmentNames(company);
  const invalid=!name||name.length>70||['resumen','mis tareas','actividad','__new__'].includes(name.toLocaleLowerCase('es'));
  if (invalid||(create?names.some(value=>value.toLocaleLowerCase('es')===name.toLocaleLowerCase('es')):!names.includes(name))) {
    departmentError.textContent='Indica un nombre de departamento válido y único en esta empresa.';
    return;
  }
  const selected=new Set([...departmentSpaces.querySelectorAll('input:checked')].map(input=>input.value));
  const spaces=data.workspaces.filter(space=>space.companyId===company);
  if(spaces.some(space=>space.projects.includes(name)&&!selected.has(space.id)&&departmentInUse(space,name))){
    departmentError.textContent='Un espacio con tareas o configuración debe conservar el departamento.';
    return;
  }
  if(!persistChange(()=>{
    const catalog=data.departmentCatalog??=[];
    if(!catalog.some(entry=>entry.companyId===company&&entry.name===name))catalog.push({companyId:company,name});
    for(const space of spaces){
      const linked=space.projects.includes(name);
      if(selected.has(space.id)&&!linked){
        space.projects.push(name);
        space.projectCreators[name]=currentUserId;
      }else if(!selected.has(space.id)&&linked){
        space.projects=space.projects.filter(project=>project!==name);
        delete space.projectCreators[name];
      }
    }
  }))return;
  if(workspaceId&&!workspace().projects.includes(nav)&&!['Resumen','Mis tareas','Actividad'].includes(nav))nav=workspace().projects[0]||'Resumen';
  render();
  if(personalHomeOpen)renderPersonalHome();
  refreshDepartmentChoices(name);
  departmentName.value='';
  toast('Departamento guardado');
};

settingsButton.onclick=()=>{if(isAdmin())settingsDialog.showModal()};
settingsDialog.addEventListener('click',event=>{
  const button=event.target.closest('[data-settings-target]');
  if(!button||!isAdmin())return;
  settingsDialog.close();
  if(button.dataset.settingsTarget==='departments')openDepartments();
  else $('#'+button.dataset.settingsTarget)?.click();
});
function syncSettingsAccess(){
  settingsButton.hidden=!isAdmin();
  document.body.classList.toggle('settings-admin',isAdmin());
  if(!isAdmin()){
    if(settingsDialog.open)settingsDialog.close();
    if(departmentsDialog.open)departmentsDialog.close();
  }
}
const previousSettingsRoleUI=applyRoleUI;
applyRoleUI=function(){previousSettingsRoleUI();syncSettingsAccess()};
syncSettingsAccess();
