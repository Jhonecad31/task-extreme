
const calendarState = {
  board: {period: 'month', field: 'end', date: null},
  dashboard: {period: 'month', field: 'end', date: null},
};
const calendarFormat = {
  month: new Intl.DateTimeFormat('es-MX', {month: 'long', year: 'numeric', timeZone: 'UTC'}),
  day: new Intl.DateTimeFormat('es-MX', {dateStyle: 'full', timeZone: 'UTC'}),
  short: new Intl.DateTimeFormat('es-MX', {day: 'numeric', month: 'short', timeZone: 'UTC'}),
  weekday: new Intl.DateTimeFormat('es-MX', {weekday: 'short', timeZone: 'UTC'}),
};

function calendarDate(iso) {
  return new Date(iso + 'T00:00:00Z');
}
function calendarOffset(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}
function calendarWeekStart(date) {
  return calendarOffset(date, -((date.getUTCDay() + 6) % 7));
}
function calendarIso(date) {
  return date.toISOString().slice(0, 10);
}
function calendarRange(anchor, period) {
  if (period === 'day') return {start: anchor, count: 1};
  if (period === 'week') return {start: calendarWeekStart(anchor), count: 7};
  const first = new Date(anchor);
  first.setUTCDate(1);
  const nextMonth = new Date(first);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const start = calendarWeekStart(first);
  const end = calendarWeekStart(calendarOffset(nextMonth, -1));
  return {start, count: Math.round((end - start) / 86400000) + 7};
}

function calendarDestinations(scope) {
  if (scope === 'dashboard') return roleHomeDestinations(roleHomeModel());
  const space = workspace();
  if (!clientSpaceAccess(currentUser(), space)) return [];
  const projects = space.projects.includes(nav) ? [nav] : space.projects;
  return projects.map(project => ({space, project, key: JSON.stringify([space.id, project])}));
}

function calendarEvents(records) {
  return records.map(task => {
    const {label,color} = statusAppearance(task.status,task);
    const description = `${task.title} · ${label}`;
    return `<button type="button" class="calendar-task" data-updates="${task.id}" style="background-color:${color};color:${optionTextColor(color)}" title="${esc(description)}" aria-label="${esc(description)}">${esc(task.title)}</button>`;
  }).join('');
}
function renderTaskCalendar(tasks, scope) {
  const state = calendarState[scope];
  const today = todayCancun();
  const anchor = calendarDate(state.date || today);
  const {start, count} = calendarRange(anchor, state.period);
  const canAdd = calendarDestinations(scope).length > 0;
  const byDate = new Map();
  for (const task of tasks) {
    const iso = task[state.field];
    if (!iso) continue;
    if (!byDate.has(iso)) byDate.set(iso, []);
    byDate.get(iso).push(task);
  }
  const days = Array.from({length: count}, (_, index) => {
    const date = calendarOffset(start, index);
    const iso = calendarIso(date);
    return {date, iso, records: byDate.get(iso) || []};
  });
  const title = state.period === 'month' ? calendarFormat.month.format(anchor) :
    state.period === 'week' ? calendarFormat.short.format(start) + ' – ' + calendarFormat.short.format(days.at(-1).date) + ' de ' + days.at(-1).date.getUTCFullYear() :
    calendarFormat.day.format(anchor);
  const weekdays = state.period === 'month' ? `<div class="calendar-weekdays" aria-hidden="true">${days.slice(0,7).map(day=>`<span>${esc(calendarFormat.weekday.format(day.date))}</span>`).join('')}</div>` : '';
  return `<section class="task-calendar" data-calendar="${scope}" aria-label="Calendario de tareas">
   <div class="calendar-toolbar">
    <div class="calendar-navigation">
     <button type="button" class="updates-link" data-calendar-command="previous" aria-label="Periodo anterior">‹</button>
     <button type="button" class="updates-link" data-calendar-command="today">Hoy</button>
     <button type="button" class="updates-link" data-calendar-command="next" aria-label="Periodo siguiente">›</button>
    </div>
    <h3 aria-live="polite">${esc(title)}</h3>
    <div class="calendar-options">
     <label>Vista<select data-calendar-period>${[['day','Día'],['week','Semana'],['month','Mes']].map(([key,label])=>`<option value="${key}" ${key===state.period?'selected':''}>${label}</option>`).join('')}</select></label>
     <label>Mostrar por<select data-calendar-field><option value="start" ${state.field==='start'?'selected':''}>Fecha de elaboración</option><option value="end" ${state.field==='end'?'selected':''}>Fecha de entrega</option></select></label>
    </div>
   </div>
   ${weekdays}
   <div class="calendar-days calendar-${state.period==='day'?'single':state.period}">
    ${days.map(({date,iso,records})=>`<div class="calendar-day ${iso===today?'calendar-today':''} ${state.period==='month'&&date.getUTCMonth()!==anchor.getUTCMonth()?'calendar-other-month':''}">
      <button type="button" class="calendar-date" data-calendar-add="${iso}" ${canAdd&&iso>=today?'':'disabled'} aria-label="${esc((canAdd&&iso>=today?'Agregar tarea el ':'')+calendarFormat.day.format(date))}" ${iso===today?'aria-current="date"':''}>
       ${state.period==='month'?date.getUTCDate():esc(calendarFormat.day.format(date))}
      </button>
      <div class="calendar-day-tasks">${calendarEvents(records)}</div>
      ${records.length?`<span class="calendar-mobile-count" aria-hidden="true">${records.length}</span>`:''}
    </div>`).join('')}
   </div>
   ${state.period==='month'?`<div class="calendar-month-agenda">${days.filter(day=>day.records.length).map(day=>`<section><h4>${esc(calendarFormat.day.format(day.date))}</h4>${calendarEvents(day.records)}</section>`).join('')||'<p class="muted">No hay tareas con estas fechas.</p>'}</div>`:''}
  </section>`;
}

function refreshCalendar(scope, focusSelector) {
  if (scope === 'dashboard') renderPersonalHome();
  else render();
  if (focusSelector) document.querySelector(`[data-calendar="${scope}"] ${focusSelector}`)?.focus();
}

const calendarDialog = document.querySelector('#calendar-task-dialog');
let calendarCreateScope;
function updateCalendarAssignees() {
  const projectKey = document.querySelector('#calendar-task-project').value;
  const destination = calendarDestinations(calendarCreateScope).find(item=>item.key===projectKey);
  const select = document.querySelector('#calendar-task-assignee');
  const previous = select.value;
  const owners = destination ? data.users.filter(user=>clientEligibleOwner(user,destination.space)) : [];
  select.innerHTML = owners.map(user=>`<option value="${esc(user.id)}">${esc(user.name)}</option>`).join('');
  select.value = owners.some(user=>user.id===previous)?previous:currentUserId;
}
document.querySelector('#calendar-task-project').addEventListener('change',updateCalendarAssignees);

function openCalendarTask(scope, iso) {
  const today = todayCancun();
  if (iso<today) return;
  const projects = calendarDestinations(scope);
  if (!projects.length) return;
  calendarCreateScope = scope;
  document.querySelector('#calendar-task-form').reset();
  const select = document.querySelector('#calendar-task-project');
  select.innerHTML = projects.map(({space,project,key})=>`<option value="${esc(key)}">${esc(project)} · ${esc(space.name)} · ${esc(data.companies.find(c=>c.id===space.companyId)?.name||'')}</option>`).join('');
  if (scope === 'dashboard') {
    const preferred = projects.find(item=>roleDepartmentKey(item.space.companyId,item.project)===roleTaskProject)||projects.find(item=>item.key===roleQuickDestination);
    if (preferred) select.value = preferred.key;
  }
  const start = document.querySelector('#calendar-task-start');
  const end = document.querySelector('#calendar-task-end');
  start.min = end.min = today;
  start.value = end.value = iso;
  document.querySelector('#calendar-task-assignee').value = '';
  updateCalendarAssignees();
  document.querySelector('#calendar-task-error').textContent = '';
  calendarDialog.showModal();
}

document.querySelector('#calendar-task-form').addEventListener('submit', event => {
  event.preventDefault();
  const title = document.querySelector('#calendar-task-title').value.trim();
  const projectKey = document.querySelector('#calendar-task-project').value;
  const target = calendarDestinations(calendarCreateScope).find(item=>item.key===projectKey);
  const start = document.querySelector('#calendar-task-start').value;
  const end = document.querySelector('#calendar-task-end').value;
  const assigneeId = document.querySelector('#calendar-task-assignee').value;
  const error = start<todayCancun() ? 'Elige una fecha de elaboración desde hoy en adelante.' : saveQuickTask(title,target?.space,target?.project,start,end,assigneeId);
  document.querySelector('#calendar-task-error').textContent = error;
  if (error) return;
  const state = calendarState[calendarCreateScope];
  state.date = state.field === 'start' ? start : end;
  calendarDialog.close();
  refreshCalendar(calendarCreateScope, `[data-calendar-add="${state.date}"]`);
  toast('Tarea agregada al calendario');
});
document.addEventListener('click', event => {
  const control = event.target.closest('button');
  const button = control?.matches('[data-calendar-command], [data-calendar-add]') ? control :
    !control && event.target.closest('.calendar-day')?.querySelector('[data-calendar-add]:not(:disabled)');
  if (!button || button.disabled) return;
  const scope = button.closest('[data-calendar]').dataset.calendar;
  if (button.dataset.calendarAdd) {
    openCalendarTask(scope, button.dataset.calendarAdd);
    return;
  }
  const state = calendarState[scope];
  const command = button.dataset.calendarCommand;
  const direction = command === 'next' ? 1 : -1;
  const anchor = calendarDate(state.date || todayCancun());
  if (command === 'today') state.date = todayCancun();
  else if (state.period === 'month') {
    anchor.setUTCDate(1);
    anchor.setUTCMonth(anchor.getUTCMonth() + direction);
    state.date = calendarIso(anchor);
  } else state.date = calendarIso(calendarOffset(anchor, direction * (state.period === 'week' ? 7 : 1)));
  refreshCalendar(scope, `[data-calendar-command="${command}"]`);
});
document.addEventListener('change', event => {
  const select = event.target.closest('[data-calendar-period], [data-calendar-field]');
  if (!select) return;
  const scope = select.closest('[data-calendar]').dataset.calendar;
  const periodControl = select.hasAttribute('data-calendar-period');
  calendarState[scope][periodControl?'period':'field'] = select.value;
  refreshCalendar(scope, periodControl?'[data-calendar-period]':'[data-calendar-field]');
});
