// Лабораторная работа №8, вариант 20 — «Система учёта оборудования» (лаборатория)
// Фофана Бакау, гр. 932404

const express = require('express');
const path = require('path');
const { ApiError } = require('./errors');

const app = express();
const PORT = process.env.PORT || 3000;

// Логирование запросов
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

app.use(express.json()); // тело запроса в формате JSON
app.use(express.static(path.join(__dirname, 'public'))); // интерфейс

// Маршруты API
require('./routes/equipment')(app);
require('./routes/loans')(app);

// Неизвестный адрес API — 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});

// Единый обработчик ошибок: ApiError → его статус, остальное → 500
app.use((err, req, res, next) => {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
  }
  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}: http://localhost:${PORT}`);
});
