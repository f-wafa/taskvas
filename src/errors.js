export function httpError(status, message, code) {
  const error = new Error(message);
  error.status = status;
  if (code !== undefined) error.code = code;
  return error;
}

export function badRequest(message) {
  return httpError(400, message);
}

export function notFound(message) {
  return httpError(404, message);
}

export function conflict(message, code) {
  return httpError(409, message, code);
}
