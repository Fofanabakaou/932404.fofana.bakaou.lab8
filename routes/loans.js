// Маршруты /api/loans — выдача и возврат оборудования

const loans = require('../models/loans');
const validate = require('../validation');

module.exports = function loanRoutes(app) {
  // Все выдачи или только активные: ?active=true
  app.get('/api/loans', (req, res) => {
    res.json(loans.findAll({ active: req.query.active === 'true' }));
  });

  // Оформить выдачу: { equipment_id, borrower, issue_date? }
  app.post('/api/loans', (req, res) => {
    const loan = loans.issue(validate.loanBody(req.body));
    res.status(201).json(loan);
  });

  // Оформить возврат
  app.post('/api/loans/:id/return', (req, res) => {
    res.json(loans.giveBack(validate.id(req.params.id)));
  });
};
