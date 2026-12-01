# Лабораторная работа №8. Итоговый мини-проект — вариант 20

**Фофана Бакау, гр. 932404**

**Тема:** «Система учёта оборудования» (лаборатория). Учёт оборудования, выдача и возврат, фильтры, список активных выдач.

**Стек:** HTML5, CSS3 (Flex/Grid, mobile-first), JavaScript ES6+ (модули, fetch, async/await), Node.js, Express, SQLite.

---

## Запуск

Нужен **Node.js 22.13 или новее** (SQLite встроен в Node.js — модуль `node:sqlite`, отдельно ставить не нужно).

```bash
npm install
npm start
```

Открыть: **http://localhost:3000**

Файл базы `equipment.db` создаётся автоматически при первом запуске, вместе с тестовыми данными. Чтобы начать с чистой базы — остановить сервер и удалить `equipment.db`.

> Предупреждение `ExperimentalWarning: SQLite is an experimental feature` — это не ошибка, модуль `node:sqlite` в Node.js ещё помечен как экспериментальный.

---

## Возможности

- **CRUD оборудования:** добавление, просмотр, редактирование, удаление.
- **Выдача и возврат** оборудования (с датой и именем получателя).
- **Фильтры:** по статусу, по типу, поиск по названию и серийному номеру.
- **Список активных выдач** и **история** всех выдач.
- **Сводка** в шапке: всего / свободно / выдано / на обслуживании.
- **Защита от двойной выдачи** — на сервере и на уровне БД.

**Интерфейс:** модальные окна (`<dialog>`) для добавления/редактирования и для выдачи, табы (работают и стрелками ← →), адаптивная вёрстка: на телефоне таблица превращается в карточки.

---

## Схема базы данных

Полный SQL-скрипт: [`db/schema.sql`](db/schema.sql).

### ER-диаграмма

```
┌──────────────────────────────┐          ┌──────────────────────────────┐
│ equipment                    │          │ loans                        │
├──────────────────────────────┤          ├──────────────────────────────┤
│ id            INTEGER  PK    │ 1      N │ id            INTEGER  PK    │
│ name          TEXT  NOT NULL │◄─────────│ equipment_id  INTEGER  FK    │
│ type          TEXT  NOT NULL │          │ borrower      TEXT  NOT NULL │
│ serial_number TEXT  UNIQUE   │          │ issue_date    TEXT (ISO)     │
│ status        TEXT  CHECK    │          │ return_date   TEXT  NULL     │
│ created_at    DATETIME       │          └──────────────────────────────┘
└──────────────────────────────┘
```

- Одно оборудование → много выдач (история). Связь `loans.equipment_id → equipment.id`, `ON DELETE CASCADE`.
- `status`: `available` (в наличии), `in_use` (в использовании), `maintenance` (на обслуживании).
- `return_date = NULL` — выдача активна.
- Частичный уникальный индекс `one_active_loan_per_equipment ON loans(equipment_id) WHERE return_date IS NULL` — **БД не позволит** создать вторую активную выдачу одного оборудования.

---

## API

| Метод | Маршрут | Описание | Успех |
|---|---|---|---|
| GET | `/api/equipment` | Список. Фильтры: `?status=`, `?type=`, `?q=` | 200 |
| GET | `/api/equipment/:id` | Одно оборудование | 200 |
| GET | `/api/equipment/types` | Список типов | 200 |
| POST | `/api/equipment` | Добавить `{ name, type, serial_number, status? }` | 201 |
| PUT | `/api/equipment/:id` | Изменить | 200 |
| DELETE | `/api/equipment/:id` | Удалить | 204 |
| GET | `/api/stats` | Сводка по статусам | 200 |
| GET | `/api/loans` | Все выдачи; `?active=true` — только активные | 200 |
| POST | `/api/loans` | Выдать `{ equipment_id, borrower, issue_date? }` | 201 |
| POST | `/api/loans/:id/return` | Оформить возврат | 200 |

### Ошибки

Все ошибки возвращаются в формате `{ "error": "понятное сообщение" }`.

| Код | Когда |
|---|---|
| 400 | неверные данные: пустое поле, неверный статус, дата в будущем, неверный формат даты, битый JSON |
| 404 | оборудование / выдача / маршрут не найдены |
| 409 | конфликт: оборудование уже выдано, на обслуживании, уже возвращено, повтор серийного номера, удаление выданного |
| 500 | внутренняя ошибка сервера |

---

## Примеры запросов (Windows PowerShell)

```powershell
# Список и фильтры
curl.exe http://localhost:3000/api/equipment
curl.exe "http://localhost:3000/api/equipment?status=available"
curl.exe "http://localhost:3000/api/equipment?q=OSC"
curl.exe http://localhost:3000/api/stats

# Добавить оборудование
curl.exe -X POST http://localhost:3000/api/equipment -H "Content-Type: application/json" -d '{\"name\":\"Генератор\",\"type\":\"Измерительное\",\"serial_number\":\"GEN-100\"}'

# Выдать (id = 1) и попробовать выдать второй раз → 409
curl.exe -X POST http://localhost:3000/api/loans -H "Content-Type: application/json" -d '{\"equipment_id\":1,\"borrower\":\"Иванов И.И.\"}'
curl.exe -X POST http://localhost:3000/api/loans -H "Content-Type: application/json" -d '{\"equipment_id\":1,\"borrower\":\"Петров\"}'

# Активные выдачи и возврат (id выдачи из ответа выше)
curl.exe "http://localhost:3000/api/loans?active=true"
curl.exe -X POST http://localhost:3000/api/loans/3/return

# Удалить
curl.exe -X DELETE http://localhost:3000/api/equipment/1
```

---

## Структура проекта

```
lab8/
├── server.js            точка входа: Express, подключение маршрутов, обработка ошибок
├── errors.js            класс ApiError (ошибка с HTTP-статусом)
├── validation.js        проверка входных данных на сервере
├── db/
│   ├── schema.sql       SQL-скрипт: таблицы, индексы
│   └── database.js      подключение к SQLite, тестовые данные, транзакции
├── models/
│   ├── equipment.js     SQL-запросы к таблице equipment
│   └── loans.js         выдача и возврат (транзакции)
├── routes/
│   ├── equipment.js     маршруты /api/equipment, /api/stats
│   └── loans.js         маршруты /api/loans
└── public/
    ├── index.html       интерфейс (семантическая разметка, aria)
    ├── css/style.css    стили (mobile-first)
    └── js/
        ├── api.js       все запросы к серверу (fetch)
        └── app.js       интерфейс: таблицы, фильтры, табы, модальные окна
```

Результаты ревью кода — в файле [`REVIEW.md`](REVIEW.md).
