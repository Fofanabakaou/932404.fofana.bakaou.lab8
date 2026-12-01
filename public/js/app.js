// Интерфейс: таблицы, фильтры, табы, модальные окна.
// Весь пользовательский текст вставляется через textContent — защита от XSS.

import { api } from './api.js';

const STATUS_LABELS = {
  available: 'В наличии',
  in_use: 'В использовании',
  maintenance: 'На обслуживании'
};

const $ = (selector) => document.querySelector(selector);
// Сегодня по местному времени (toISOString даёт время UTC)
const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// ---------- Сообщения ----------
let messageTimer;
function showMessage(text, isError = false) {
  const box = $('#message');
  box.textContent = text;
  box.classList.toggle('error', isError);
  box.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { box.hidden = true; }, 4000);
}

// ---------- Создание строк таблицы ----------
function cell(label, content) {
  const td = document.createElement('td');
  td.dataset.label = label;
  if (content instanceof Node) td.append(content);
  else td.textContent = content ?? '—';
  return td;
}

function badge(status) {
  const span = document.createElement('span');
  span.className = `badge ${status}`;
  span.textContent = STATUS_LABELS[status];
  return span;
}

function actionButton(text, label, onClick, variant = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `action ${variant}`.trim();
  btn.textContent = text;
  btn.setAttribute('aria-label', label);
  btn.addEventListener('click', onClick);
  return btn;
}

function fillTable(tbodyId, emptyId, rows, buildRow) {
  const tbody = document.getElementById(tbodyId);
  tbody.replaceChildren(...rows.map(buildRow));
  document.getElementById(emptyId).hidden = rows.length > 0;
}

// ---------- Загрузка данных ----------
function currentFilters() {
  const form = $('#filters');
  const filters = {};
  for (const [key, value] of new FormData(form)) {
    if (value.trim()) filters[key] = value.trim();
  }
  return filters;
}

async function loadEquipment() {
  const items = await api.getEquipment(currentFilters());
  fillTable('equipment-list', 'equipment-empty', items, (item) => {
    const tr = document.createElement('tr');
    const actions = cell('', '');
    actions.className = 'actions';
    actions.textContent = '';

    if (item.status === 'available') {
      actions.append(actionButton('Выдать', `Выдать: ${item.name}`, () => openLoanDialog(item), 'success'));
    }
    if (item.status === 'in_use') {
      actions.append(actionButton('Вернуть', `Вернуть: ${item.name}`, () => returnByEquipment(item)));
    }
    actions.append(
      actionButton('Изменить', `Изменить: ${item.name}`, () => openEquipmentDialog(item)),
      actionButton('Удалить', `Удалить: ${item.name}`, () => deleteEquipment(item), 'danger')
    );

    tr.append(
      cell('Название', item.name),
      cell('Тип', item.type),
      cell('Серийный №', item.serial_number),
      cell('Статус', badge(item.status)),
      cell('У кого', item.current_borrower),
      actions
    );
    return tr;
  });
}

async function loadLoans() {
  const [active, all] = await Promise.all([api.getLoans(true), api.getLoans(false)]);

  fillTable('active-list', 'active-empty', active, (loan) => {
    const tr = document.createElement('tr');
    const actions = cell('', actionButton('Вернуть', `Вернуть: ${loan.equipment_name}`, () => returnLoan(loan.id)));
    actions.className = 'actions';
    tr.append(
      cell('Оборудование', loan.equipment_name),
      cell('Серийный №', loan.serial_number),
      cell('Кому выдано', loan.borrower),
      cell('Дата выдачи', loan.issue_date),
      actions
    );
    return tr;
  });

  fillTable('history-list', 'history-empty', all, (loan) => {
    const tr = document.createElement('tr');
    tr.append(
      cell('Оборудование', loan.equipment_name),
      cell('Кому выдано', loan.borrower),
      cell('Выдано', loan.issue_date),
      cell('Возвращено', loan.return_date ?? 'ещё не вернули')
    );
    return tr;
  });
}

async function loadStats() {
  const stats = await api.getStats();
  for (const key of ['total', 'available', 'in_use', 'maintenance']) {
    document.getElementById(`stat-${key}`).textContent = stats[key] ?? 0;
  }
}

async function loadTypes() {
  const types = await api.getTypes();
  const select = $('#filter-type');
  const chosen = select.value;
  select.replaceChildren(new Option('Все', ''), ...types.map((t) => new Option(t, t)));
  select.value = types.includes(chosen) ? chosen : '';
  $('#types-list').replaceChildren(...types.map((t) => new Option(t)));
}

// Обновить всё после любого изменения
async function refresh() {
  try {
    await Promise.all([loadEquipment(), loadLoans(), loadStats(), loadTypes()]);
  } catch (err) {
    showMessage(err.message, true);
  }
}

// ---------- Действия ----------
async function deleteEquipment(item) {
  if (!confirm(`Удалить «${item.name}»?`)) return;
  try {
    await api.deleteEquipment(item.id);
    showMessage('Оборудование удалено');
    refresh();
  } catch (err) {
    showMessage(err.message, true);
  }
}

async function returnLoan(loanId) {
  try {
    await api.returnLoan(loanId);
    showMessage('Возврат оформлен');
    refresh();
  } catch (err) {
    showMessage(err.message, true);
  }
}

async function returnByEquipment(item) {
  const active = await api.getLoans(true);
  const loan = active.find((l) => l.equipment_id === item.id);
  if (loan) returnLoan(loan.id);
}

// ---------- Модальные окна ----------
function setupDialog(dialog, onSubmit) {
  const form = dialog.querySelector('form');
  const error = form.querySelector('.form-error');

  dialog.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', () => dialog.close()));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.textContent = '';

    // Валидация на клиенте (сервер всё равно проверяет ещё раз)
    for (const input of form.querySelectorAll('[required]')) {
      input.value = input.value.trim();
      if (!input.value) {
        error.textContent = 'Заполните все обязательные поля (*)';
        input.focus();
        return;
      }
    }

    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      dialog.close();
      refresh();
    } catch (err) {
      error.textContent = err.message; // ошибка сервера (400/404/409/500)
    }
  });
}

function openEquipmentDialog(item = null) {
  const dialog = $('#equipment-dialog');
  const form = $('#equipment-form');
  form.reset();
  form.querySelector('.form-error').textContent = '';
  $('#equipment-title').textContent = item ? 'Изменить оборудование' : 'Новое оборудование';

  const f = form.elements;
  const inUse = item?.status === 'in_use';
  f.status.querySelector('[value="in_use"]').disabled = !inUse;
  f.status.disabled = inUse; // выданное оборудование: статус меняется только возвратом

  if (item) {
    f.id.value = item.id;
    f.name.value = item.name;
    f.type.value = item.type;
    f.serial_number.value = item.serial_number;
    f.status.value = item.status;
  }
  dialog.showModal();
}

function openLoanDialog(item) {
  const form = $('#loan-form');
  form.reset();
  form.querySelector('.form-error').textContent = '';
  form.elements.equipment_id.value = item.id;
  form.elements.issue_date.value = today();
  form.elements.issue_date.max = today();
  $('#loan-equipment').textContent = `${item.name} (${item.serial_number})`;
  $('#loan-dialog').showModal();
}

setupDialog($('#equipment-dialog'), (data) => {
  const form = $('#equipment-form');
  data.status = form.elements.status.value; // disabled-поля не попадают в FormData
  const { id, ...fields } = data;
  return id ? api.updateEquipment(id, fields) : api.createEquipment(fields);
});

setupDialog($('#loan-dialog'), (data) => {
  data.equipment_id = Number(data.equipment_id);
  return api.issueLoan(data);
});

// ---------- Табы (стрелки ← → тоже работают) ----------
const tabs = [...document.querySelectorAll('[role="tab"]')];

function selectTab(tab) {
  for (const t of tabs) {
    const selected = t === tab;
    t.setAttribute('aria-selected', selected);
    t.tabIndex = selected ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !selected;
  }
  tab.focus();
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') selectTab(tabs[(i + 1) % tabs.length]);
    if (e.key === 'ArrowLeft') selectTab(tabs[(i - 1 + tabs.length) % tabs.length]);
  });
});

// ---------- Фильтры (с задержкой для поиска) ----------
let searchTimer;
$('#filters').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadEquipment().catch((err) => showMessage(err.message, true)), 300);
});
$('#filters').addEventListener('submit', (e) => e.preventDefault());
$('#btn-add').addEventListener('click', () => openEquipmentDialog());

refresh();
