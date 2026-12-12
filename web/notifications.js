
const notificationButton = $('#bell');
const notificationPanel = $('#notification-panel');
const notificationList = $('#notification-list');
const notificationAlerts = $('#due-alerts');
let notificationContext = '';
let notificationItemsMarkup = '';
let dueAlertMarkup = '';
let dismissedDueTasks = new Set();

function loadDueDismissals(today) {
  const key = 'task-extreme-due-dismissals-' + currentUserId;
  const context = key + ':' + today;
  if (notificationContext !== context) {
    notificationContext = context;
    dismissedDueTasks = new Set();
    try {
      const previous = JSON.parse(localStorage.getItem(key) || 'null');
      if (previous?.day === today && Array.isArray(previous.ids)) dismissedDueTasks = new Set(previous.ids);
    } catch {}
  }
  return key;
}

function refreshNotifications() {
  const today = todayCancun();
  loadDueDismissals(today);
  const horizon = calendarIso(calendarOffset(calendarDate(today),3));
  const dueTasks = data.tasks.filter(task =>
    task.end >= today && task.end <= horizon && task.status !== 'Completada' &&
    taskVisible(task) && assignedTo(task,currentUser().name)
  ).sort((a,b)=>a.end.localeCompare(b.end)||a.title.localeCompare(b.title,'es'));
  const visibleSpaces = new Set(data.workspaces.filter(canSeeWorkspace).map(space=>space.id));
  const recentEvents = data.events.filter(event=>visibleSpaces.has(event.workspaceId)).slice(0,12);
  const total = dueTasks.length + recentEvents.length;
  $('#badge').textContent = total > 99 ? '99+' : String(total);
  $('#badge').hidden = total === 0;
  notificationButton.setAttribute('aria-label',total ? `Notificaciones (${total} avisos)` : 'Notificaciones');

  const messages = dueTasks.map(task=>`<li><button type="button" class="notification-task" data-notification-task="${task.id}">
    <b>${esc(task.title)}</b><span class="${task.end===today?'notification-due-label':'muted'}">${task.end===today?'Vence hoy':`Vence el ${esc(date(task.end))}`} · ${esc(task.project)}</span>
  </button></li>`).join('');
  const events = recentEvents.map(event=>`<li class="notification-event"><b>${esc(event.text)}</b><small>${esc(activityTime(event.time))}</small></li>`).join('');
  const nextItems = [
    messages && `<h3>Vencimientos</h3><ul>${messages}</ul>`,
    events && `<h3>Actividad reciente</h3><ul>${events}</ul>`
  ].filter(Boolean).join('') || '<p class="muted">Aún no tienes avisos.</p>';
  if (nextItems !== notificationItemsMarkup) {
    notificationItemsMarkup = nextItems;
    notificationList.innerHTML = nextItems;
  }

  const nextAlerts = dueTasks.filter(task=>task.end===today&&!dismissedDueTasks.has(task.id)).slice(0,3).map(task=>`<article class="due-alert">
    <div><b>Vence hoy</b><button type="button" class="due-alert-task" data-notification-task="${task.id}">${esc(task.title)}</button><small>${esc(task.project)}</small></div>
    <button type="button" class="due-alert-close" data-dismiss-due="${task.id}" aria-label="Cerrar aviso de ${esc(task.title)}">×</button>
  </article>`).join('');
  if (nextAlerts !== dueAlertMarkup) {
    dueAlertMarkup = nextAlerts;
    notificationAlerts.innerHTML = nextAlerts;
  }
}

function setNotificationsOpen(open, restoreFocus = false) {
  notificationPanel.hidden = !open;
  notificationButton.setAttribute('aria-expanded',String(open));
  if (open) refreshNotifications();
  if (restoreFocus) notificationButton.focus();
}
notificationButton.addEventListener('click',()=>setNotificationsOpen(notificationPanel.hidden));
$('#notification-close').addEventListener('click',()=>setNotificationsOpen(false,true));
document.addEventListener('click',event=>{
  const dismiss = event.target.closest('[data-dismiss-due]');
  if (dismiss) {
    const today = todayCancun();
    const key = loadDueDismissals(today);
    dismissedDueTasks.add(Number(dismiss.dataset.dismissDue));
    try { localStorage.setItem(key,JSON.stringify({day:today,ids:[...dismissedDueTasks]})); } catch {}
    refreshNotifications();
    // The dismissed button is removed from the page.
    if (document.activeElement === document.body) notificationButton.focus();
    return;
  }
  const taskLink = event.target.closest('[data-notification-task]');
  if (taskLink) {
    setNotificationsOpen(false);
    openUpdates(Number(taskLink.dataset.notificationTask));
    return;
  }
  if (!notificationPanel.hidden && !event.target.closest('.notification-anchor')) setNotificationsOpen(false);
});
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && !notificationPanel.hidden) {
    event.preventDefault();
    setNotificationsOpen(false,true);
  }
});
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden) refreshNotifications();
});
setInterval(refreshNotifications,30000);
refreshNotifications();
