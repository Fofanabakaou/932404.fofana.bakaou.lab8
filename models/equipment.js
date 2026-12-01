// Модель «Оборудование»: все SQL-запросы к таблице equipment

const { db } = require('../db/database');
const { ApiError } = require('../errors');

const STATUSES = ['available', 'in_use', 'maintenance'];

// READ: список с фильтрами. Условия WHERE собираются только из переданных фильтров,
// значения передаются через «?» (защита от SQL-инъекций).
function findAll({ status, type, q } = {}) {
  const where = [];
  const params = [];

  if (status) { where.push('e.status = ?'); params.push(status); }
  if (type)   { where.push('e.type = ?');   params.push(type); }
  if (q) {
    where.push('(e.name LIKE ? OR e.serial_number LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }

  // LEFT JOIN: к каждому оборудованию подтягиваем активную выдачу (если она есть),
  // чтобы в таблице сразу показать, у кого оборудование сейчас.
  const sql = `
    SELECT e.*, l.borrower AS current_borrower, l.issue_date AS current_issue_date
    FROM equipment e
    LEFT JOIN loans l ON l.equipment_id = e.id AND l.return_date IS NULL
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY e.name`;

  return db.prepare(sql).all(...params);
}

function findById(id) {
  return db.prepare('SELECT * FROM equipment WHERE id = ?').get(id);
}

function getOrFail(id) {
  const item = findById(id);
  if (!item) throw new ApiError(404, 'Оборудование не найдено');
  return item;
}

// Список типов для фильтра
function findTypes() {
  return db.prepare('SELECT DISTINCT type FROM equipment ORDER BY type').all().map((r) => r.type);
}

// Сводка для шапки: сколько всего, сколько свободно, выдано, на обслуживании
function stats() {
  return db.prepare(`
    SELECT COUNT(*) AS total,
           SUM(status = 'available')   AS available,
           SUM(status = 'in_use')      AS in_use,
           SUM(status = 'maintenance') AS maintenance
    FROM equipment`).get();
}

function assertSerialFree(serial, exceptId = 0) {
  const other = db.prepare('SELECT id FROM equipment WHERE serial_number = ? AND id != ?').get(serial, exceptId);
  if (other) throw new ApiError(409, 'Оборудование с таким серийным номером уже есть');
}

// CREATE
function create({ name, type, serial_number, status }) {
  if (status === 'in_use') {
    throw new ApiError(400, 'Статус «в использовании» ставится только при выдаче');
  }
  assertSerialFree(serial_number);
  const result = db
    .prepare('INSERT INTO equipment (name, type, serial_number, status) VALUES (?, ?, ?, ?)')
    .run(name, type, serial_number, status);
  return findById(result.lastInsertRowid);
}

// UPDATE. Статус «in_use» вручную ставить нельзя — только через выдачу.
function update(id, { name, type, serial_number, status }) {
  const item = getOrFail(id);
  if (item.status === 'in_use' && status !== 'in_use') {
    throw new ApiError(409, 'Оборудование выдано — сначала оформите возврат');
  }
  if (item.status !== 'in_use' && status === 'in_use') {
    throw new ApiError(400, 'Статус «в использовании» ставится только при выдаче');
  }
  assertSerialFree(serial_number, id);
  db.prepare('UPDATE equipment SET name = ?, type = ?, serial_number = ?, status = ? WHERE id = ?')
    .run(name, type, serial_number, status, id);
  return findById(id);
}

// DELETE. Выданное оборудование удалять нельзя.
function remove(id) {
  const item = getOrFail(id);
  if (item.status === 'in_use') {
    throw new ApiError(409, 'Нельзя удалить выданное оборудование');
  }
  db.prepare('DELETE FROM equipment WHERE id = ?').run(id);
}

module.exports = { STATUSES, findAll, findById, getOrFail, findTypes, stats, create, update, remove };
