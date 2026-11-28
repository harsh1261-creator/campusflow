'use strict';

const STORAGE_KEYS = { tasks: 'campusflow_tasks_v1', sessions: 'campusflow_sessions_v1', theme: 'campusflow_theme_v1' };
const $ = (selector) => document.querySelector(selector);
const taskList = $('#taskList');
const taskForm = $('#taskForm');
const taskInput = $('#taskInput');
const taskPriority = $('#taskPriority');
const emptyState = $('#emptyState');
const toast = $('#toast');

let tasks = loadJSON(STORAGE_KEYS.tasks, [
  { id: makeId(), title: 'Review lecture notes', priority: 'Normal', done: false },
  { id: makeId(), title: 'Finish assignment research', priority: 'High', done: false },
  { id: makeId(), title: 'Read 10 pages of textbook', priority: 'Low', done: true }
]);
let sessions = Number(localStorage.getItem(STORAGE_KEYS.sessions) || 0);
let toastTimeout;
let timerDuration = 25 * 60;
let remainingSeconds = timerDuration;
let timerInterval = null;
let timerRunning = false;

function loadJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
function makeId() { return `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function saveTasks() { localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks)); }
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2300);
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function renderTasks() {
  taskList.innerHTML = '';
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done));
  sorted.forEach(task => {
    const row = document.createElement('div');
    row.className = `task-row${task.done ? ' done' : ''}`;
    row.innerHTML = `
      <input class="task-check" type="checkbox" aria-label="Mark ${escapeHTML(task.title)} complete" ${task.done ? 'checked' : ''} />
      <span class="task-name">${escapeHTML(task.title)}</span>
      <span class="priority ${escapeHTML(task.priority)}">${escapeHTML(task.priority)}</span>
      <button class="delete-task" type="button" aria-label="Delete task">×</button>`;
    row.querySelector('.task-check').addEventListener('change', () => toggleTask(task.id));
    row.querySelector('.delete-task').addEventListener('click', () => deleteTask(task.id));
    taskList.appendChild(row);
  });
  const completed = tasks.filter(task => task.done).length;
  const pending = tasks.length - completed;
  const percent = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  $('#completedStat').textContent = completed;
  $('#pendingStat').textContent = pending;
  $('#sessionsStat').textContent = sessions;
  $('#navTaskCount').textContent = pending;
  $('#taskProgressLabel').textContent = `${percent}% complete`;
  $('#taskProgressBar').style.width = `${percent}%`;
  emptyState.classList.toggle('visible', tasks.length === 0);
  saveTasks();
}
function toggleTask(id) {
  tasks = tasks.map(task => task.id === id ? { ...task, done: !task.done } : task);
  const changed = tasks.find(task => task.id === id);
  renderTasks();
  if (changed?.done) showToast('Task completed. Nice work! ✨');
}
function deleteTask(id) {
  tasks = tasks.filter(task => task.id !== id);
  renderTasks();
  showToast('Task removed.');
}

taskForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) { taskInput.focus(); return; }
  tasks.push({ id: makeId(), title, priority: taskPriority.value, done: false });
  taskInput.value = '';
  taskPriority.value = 'Normal';
  renderTasks();
  showToast('A new task is on your list.');
  taskInput.focus();
});
$('#clearCompleted').addEventListener('click', () => {
  const before = tasks.length;
  tasks = tasks.filter(task => !task.done);
  renderTasks();
  showToast(before === tasks.length ? 'No completed tasks to clear.' : 'Completed tasks cleared.');
});

function updateDateTime() {
  const now = new Date();
  $('#dateText').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: '2-digit', month: 'long' }).format(now);
  $('#timeText').textContent = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(now);
}
updateDateTime();
setInterval(updateDateTime, 30000);

function renderTimer() {
  const minutes = Math.floor(remainingSeconds / 60).toString().padStart(2, '0');
  const seconds = (remainingSeconds % 60).toString().padStart(2, '0');
  $('#timerDisplay').textContent = `${minutes}:${seconds}`;
  const elapsed = timerDuration - remainingSeconds;
  const degrees = timerDuration ? Math.max(0, Math.min(360, (elapsed / timerDuration) * 360)) : 0;
  $('#timerRing').style.background = `conic-gradient(#7965ed ${degrees}deg, #e9e4ff ${degrees}deg)`;
}
function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerRunning = false;
  $('#timerStart').textContent = 'Start focus';
}
function startTimer() {
  if (timerRunning) {
    stopTimer();
    $('#timerHint').textContent = 'Paused. Take your time.';
    return;
  }
  if (remainingSeconds <= 0) remainingSeconds = timerDuration;
  timerRunning = true;
  $('#timerStart').textContent = 'Pause';
  $('#timerHint').textContent = 'Stay in the zone.';
  timerInterval = setInterval(() => {
    remainingSeconds -= 1;
    renderTimer();
    if (remainingSeconds <= 0) {
      stopTimer();
      const isFocus = timerDuration > 5 * 60;
      if (isFocus) {
        sessions += 1;
        localStorage.setItem(STORAGE_KEYS.sessions, String(sessions));
        $('#sessionsStat').textContent = sessions;
      }
      $('#timerHint').textContent = 'Session complete!';
      $('#timerMode').textContent = 'TIME IS UP';
      showToast(isFocus ? 'Focus session complete. Great job! 🎉' : 'Break complete. Ready when you are!');
    }
  }, 1000);
}
$('#timerStart').addEventListener('click', startTimer);
$('#timerReset').addEventListener('click', () => {
  stopTimer();
  remainingSeconds = timerDuration;
  $('#timerHint').textContent = 'You’ve got this.';
  $('#timerMode').textContent = timerDuration > 5 * 60 ? 'FOCUS TIME' : 'BREAK TIME';
  renderTimer();
});
document.querySelectorAll('.preset').forEach(button => {
  button.addEventListener('click', () => {
    stopTimer();
    document.querySelectorAll('.preset').forEach(preset => preset.classList.remove('active'));
    button.classList.add('active');
    timerDuration = Number(button.dataset.minutes) * 60;
    remainingSeconds = timerDuration;
    $('#timerMode').textContent = timerDuration > 5 * 60 ? 'FOCUS TIME' : 'BREAK TIME';
    $('#timerHint').textContent = timerDuration > 5 * 60 ? 'You’ve got this.' : 'Take a little breather.';
    renderTimer();
  });
});

function applyTheme(theme) {
  document.body.classList.toggle('dark', theme === 'dark');
  $('#themeToggle').textContent = theme === 'dark' ? '☾' : '☼';
  $('#themeToggle').setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
}
const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
applyTheme(savedTheme);
$('#themeToggle').addEventListener('click', () => {
  const nextTheme = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem(STORAGE_KEYS.theme, nextTheme);
  applyTheme(nextTheme);
  showToast(`${nextTheme === 'dark' ? 'Dark' : 'Light'} theme enabled.`);
});

$('#menuToggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', () => {
    document.querySelectorAll('.nav-link').forEach(item => item.classList.remove('active'));
    link.classList.add('active');
    $('#sidebar').classList.remove('open');
  });
});

renderTasks();
renderTimer();
