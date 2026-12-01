-- Схема базы данных: система учёта оборудования лаборатории

PRAGMA foreign_keys = ON;

-- Оборудование
CREATE TABLE IF NOT EXISTS equipment (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL,
  serial_number TEXT NOT NULL UNIQUE,
  status        TEXT NOT NULL DEFAULT 'available'
                CHECK (status IN ('available', 'in_use', 'maintenance')),
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Выдачи оборудования (история)
-- return_date = NULL означает, что выдача активна (оборудование ещё не вернули)
CREATE TABLE IF NOT EXISTS loans (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  borrower     TEXT NOT NULL,
  issue_date   TEXT NOT NULL DEFAULT (date('now', 'localtime')),
  return_date  TEXT,
  CHECK (return_date IS NULL OR return_date >= issue_date)
);

-- Защита на уровне БД: у одного оборудования может быть только ОДНА активная выдача.
-- Частичный уникальный индекс работает только для строк, где return_date IS NULL.
CREATE UNIQUE INDEX IF NOT EXISTS one_active_loan_per_equipment
  ON loans (equipment_id) WHERE return_date IS NULL;

-- Индексы для быстрых фильтров
CREATE INDEX IF NOT EXISTS idx_equipment_status ON equipment (status);
CREATE INDEX IF NOT EXISTS idx_equipment_type   ON equipment (type);
