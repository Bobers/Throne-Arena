// Block: bus. Needs nothing. Lets blocks talk without knowing each other. Events are listed in docs/ARCHITECTURE.md.
const Bus = (() => {
  const handlers = {};
  return {
    on(name, fn) { (handlers[name] || (handlers[name] = [])).push(fn); },
    emit(name, data) { (handlers[name] || []).forEach(fn => fn(data)); },
  };
})();
