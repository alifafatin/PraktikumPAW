function toPointer(source, path) {
  const segments = [source, ...path].map((segment) =>
    String(segment).replace(/~/g, '~0').replace(/\//g, '~1')
  );
  return `/${segments.join('/')}`;
}

function validationErrors(error, source) {
  return error.issues.map((issue) => ({
    pointer: toPointer(source, issue.path),
    detail: issue.message,
  }));
}

function createProblemDetails({ status, title, detail, instance, errors }) {
  return {
    type: 'about:blank',
    title,
    status,
    detail,
    instance,
    ...(errors && errors.length > 0 ? { errors } : {}),
  };
}

function sendProblem(res, req, { status, title, detail, errors }) {
  return res
    .status(status)
    .type('application/problem+json')
    .json(createProblemDetails({
      status,
      title,
      detail,
      instance: req.originalUrl,
      errors,
    }));
}

function problemErrorHandler(error, req, res, next) {
  if (!req.originalUrl.startsWith('/api/v1/')) return next(error);
  if (res.headersSent) return next(error);

  if (error && error.type === 'entity.parse.failed') {
    return sendProblem(res, req, {
      status: 400,
      title: 'Bad Request',
      detail: 'The request body is not valid JSON.',
    });
  }

  if (error && error.type === 'entity.too.large') {
    return sendProblem(res, req, {
      status: 413,
      title: 'Content Too Large',
      detail: 'The request body exceeds the allowed size.',
    });
  }

  console.error('Unhandled error for versioned API request:', error);
  return sendProblem(res, req, {
    status: 500,
    title: 'Internal Server Error',
    detail: 'The request could not be completed.',
  });
}

module.exports = {
  createProblemDetails,
  problemErrorHandler,
  sendProblem,
  validationErrors,
};
