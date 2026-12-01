// Модель «Выдачи»: оформление выдачи и возврата оборудования

const { db, transaction } = require('../db/database');
const { ApiError } = require('../errors');
const equipment = require('./equipment');

// READ: список выдач. active=true — только активные (return_date IS NULL).
// JOIN с equipment — чтобы показать название и серийный номер.
function findAll({ active } = {}) {
  const sql = `
    SELECT l.*, e.name AS equipment_name, e.serial_number
    FROM loans l
    JOIN equipment e ON e.id = l.equipment_id
    ${active ? 'WHERE l.return_date IS NULL' : ''}
    ORDER BY l.issue_date DESC, l.id DESC`;
  return db.prepare(sql).all();
}

function findById(id) {
  return db.prepare('SELECT * FROM loans WHERE id = ?').get(id);
}

// Выдача: в одной транзакции создаём запись в loans и меняем статус на in_use.
// Проверка «не выдано дважды»: статус должен быть available.
// Дополнительно БД защищена уникальным индексом one_active_loan_per_equipment.
function issue({ equipment_id, borrower, issue_date }) {
  return transaction(() => {
    const item = equipment.getOrFail(equipment_id);
    if (item.status === 'in_use') throw new ApiError(409, 'Оборудование уже выдано');
    if (item.status === 'maintenance') throw new ApiError(409, 'Оборудование на обслуживании');

    const result = db
      .prepare("INSERT INTO loans (equipment_id, borrower, issue_date) VALUES (?, ?, COALESCE(?, date('now', 'localtime')))")
      .run(equipment_id, borrower, issue_date || null);
    db.prepare("UPDATE equipment SET status = 'in_use' WHERE id = ?").run(equipment_id);
    return findById(result.lastInsertRowid);
  });
}

// Возврат: ставим return_date и освобождаем оборудование — тоже в одной транзакции.
function giveBack(loanId) {
  return transaction(() => {
    const loan = findById(loanId);
    if (!loan) throw new ApiError(404, 'Выдача не найдена');
    if (loan.return_date) throw new ApiError(409, 'Оборудование уже возвращено');

    db.prepare("UPDATE loans SET return_date = date('now', 'localtime') WHERE id = ?").run(loanId);
    db.prepare("UPDATE equipment SET status = 'available' WHERE id = ?").run(loan.equipment_id);
    return findById(loanId);
  });
}

module.exports = { findAll, findById, issue, giveBack };
