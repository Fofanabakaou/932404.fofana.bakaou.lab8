// Маршруты /api/equipment — CRUD оборудования

const equipment = require('../models/equipment');
const validate = require('../validation');

module.exports = function equipmentRoutes(app) {
  // Список с фильтрами: ?status=available&type=Оптика&q=осцил
  app.get('/api/equipment', (req, res) => {
    const { status, type, q } = req.query;
    if (status) validate.status(status);
    res.json(equipment.findAll({ status, type, q }));
  });

  // Справочник типов (для выпадающего списка фильтра)
  app.get('/api/equipment/types', (req, res) => {
    res.json(equipment.findTypes());
  });

  // Сводка: всего / свободно / выдано / на обслуживании
  app.get('/api/stats', (req, res) => {
    res.json(equipment.stats());
  });

  app.get('/api/equipment/:id', (req, res) => {
    res.json(equipment.getOrFail(validate.id(req.params.id)));
  });

  app.post('/api/equipment', (req, res) => {
    const created = equipment.create(validate.equipmentBody(req.body));
    res.status(201).json(created);
  });

  app.put('/api/equipment/:id', (req, res) => {
    const id = validate.id(req.params.id);
    res.json(equipment.update(id, validate.equipmentBody(req.body)));
  });

  app.delete('/api/equipment/:id', (req, res) => {
    const id = validate.id(req.params.id);
    equipment.remove(id);
    res.status(204).end(); // 204 — успешно, без тела ответа
  });
};
