const sessions = new Map([
  ['session=reviewer-a', { id: 'reviewer-a', permissions: ['library:review'] }],
  ['session=reviewer-b', { id: 'reviewer-b', permissions: ['library:review'] }],
  ['session=viewer', { id: 'viewer', permissions: [] }],
]);

export const authenticate = (request) => sessions.get(request.headers.cookie);
