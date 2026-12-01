// Своя ошибка с HTTP-статусом: throw new ApiError(404, 'Не найдено')

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { ApiError };
