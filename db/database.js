// Подключение к SQLite, создание таблиц и тестовые данные

const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const db = new DatabaseSync(path.join(__dirname, '..', 'equipment.db'));

// Выполняем SQL-скрипт со схемой (таблицы, индексы)
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

// Тестовые данные — только при первом запуске (таблица пустая)
const { count } = db.prepare('SELECT COUNT(*) AS count FROM equipment').get();
if (count === 0) {
  const add = db.prepare('INSERT INTO equipment (name, type, serial_number, status) VALUES (?, ?, ?, ?)');
  add.run('Осциллограф Rigol DS1054Z', 'Измерительное', 'OSC-001', 'available');
  add.run('Мультиметр Fluke 117', 'Измерительное', 'MUL-014', 'in_use');
  add.run('Паяльная станция Hakko FX-888D', 'Паяльное', 'SLD-007', 'available');
  add.run('Ноутбук Lenovo ThinkPad', 'Компьютер', 'NB-2023-05', 'available');
  add.run('Микроскоп Levenhuk', 'Оптика', 'MIC-003', 'maintenance');

  // Активная выдача для мультиметра (id = 2)
  db.prepare("INSERT INTO loans (equipment_id, borrower, issue_date) VALUES (2, 'Иванов И.И.', date('now', 'localtime', '-3 days'))").run();
  // Завершённая выдача (история)
  db.prepare("INSERT INTO loans (equipment_id, borrower, issue_date, return_date) VALUES (1, 'Петрова А.С.', date('now', 'localtime', '-10 days'), date('now', 'localtime', '-8 days'))").run();
}

// Выполнить функцию внутри транзакции: либо всё, либо ничего
function transaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { db, transaction };
