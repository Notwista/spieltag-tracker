export function node(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

export function button(label, action, attributes = {}) {
  const control = node('button', { type: 'button', ...attributes }, label);
  control.addEventListener('click', action);
  return control;
}

export function field(label, control) {
  return node('label', {}, node('span', {}, label), control);
}

export function option(value, label) {
  return node('option', { value }, label);
}
