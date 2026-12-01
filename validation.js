// Проверка входных данных на сервере. Возвращает чистые данные или бросает ApiError(400).

const { ApiError } = require('./errors');
const { STATUSES } = require('./models/equipment');

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Сегодняшняя дата по местному времени, в формате ГГГГ-ММ-ДД
function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function text(value, field, max = 100) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s) throw new ApiError(400, `Поле «${field}» обязательно`);
  if (s.length > max) throw new ApiError(400, `Поле «${field}» длиннее ${max} символов`);
  return s;
}

function id(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, 'Неверный id');
  return n;
}

function status(value) {
  if (!STATUSES.includes(value)) {
    throw new ApiError(400, `Статус должен быть одним из: ${STATUSES.join(', ')}`);
  }
  return value;
}

function date(value) {
  if (value === undefined || value === null || value === '') return null; // по умолчанию — сегодня
  const d = new Date(value);
  if (!ISO_DATE.test(value) || Number.isNaN(d.getTime())) {
    throw new ApiError(400, 'Дата должна быть в формате ГГГГ-ММ-ДД');
  }
  if (value > localToday()) {
    throw new ApiError(400, 'Дата выдачи не может быть в будущем');
  }
  return value;
}

function equipmentBody(body = {}) {
  return {
    name: text(body.name, 'Название'),
    type: text(body.type, 'Тип', 50),
    serial_number: text(body.serial_number, 'Серийный номер', 50),
    status: status(body.status ?? 'available')
  };
}

function loanBody(body = {}) {
  return {
    equipment_id: id(body.equipment_id),
    borrower: text(body.borrower, 'Кому выдано'),
    issue_date: date(body.issue_date)
  };
}

module.exports = { id, status, equipmentBody, loanBody };
