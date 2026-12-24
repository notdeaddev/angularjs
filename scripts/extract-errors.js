'use strict';

// Collects the minErr templates of the sources: { namespace: { code: template } }

const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const files = require('../angularFiles');

const rootDir = path.resolve(__dirname, '..');

function walk(node, visit) {
  if (Array.isArray(node)) return node.forEach(child => walk(child, visit));
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  Object.values(node).forEach(child => child && typeof child === 'object' && walk(child, visit));
}

// The value of a string literal, or of a concatenation of string literals
function staticString(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type !== 'BinaryExpression' || node.operator !== '+') return undefined;
  const left = staticString(node.left);
  const right = staticString(node.right);
  return left === undefined || right === undefined ? undefined : left + right;
}

// The same, with the variables as `<name>`
function templateString(node) {
  if (node?.type === 'Identifier') return `<${node.name}>`;
  if (node?.type !== 'BinaryExpression' || node.operator !== '+') return staticString(node);
  const left = templateString(node.left);
  const right = templateString(node.right);
  return left === undefined || right === undefined ? undefined : left + right;
}

// The namespace of `minErr('ns')` and `angular.$$minErr('ns')`
function createdNamespace(node) {
  if (node?.type === 'AssignmentExpression') return createdNamespace(node.right);
  if (node?.type !== 'CallExpression') return undefined;
  const name = node.callee.name || node.callee.property?.name;
  return name === 'minErr' || name === '$$minErr' ? staticString(node.arguments[0]) : undefined;
}

module.exports = function extractErrors() {
  const sources = [...new Set([...files.angularSrc, ...files.angularLoader, ...files.angularSrcModules])];
  const asts = sources.map(file => [
    file,
    acorn.parse(fs.readFileSync(path.join(rootDir, file), 'utf8'), {
      ecmaVersion: 'latest',
      locations: true,
      allowReturnOutsideFunction: true
    })
  ]);

  // The instances are shared between the files of a module, always under the same name
  const namespaces = {};
  for (const [, ast] of asts) {
    walk(ast, node => {
      if (node.type !== 'VariableDeclarator') return;
      const namespace = createdNamespace(node.init);
      if (namespace) namespaces[node.id.name] = namespace;
    });
  }

  const errors = {};
  for (const [file, ast] of asts) {
    walk(ast, node => {
      if (node.type !== 'CallExpression') return;
      const namespace = createdNamespace(node.callee) || namespaces[node.callee.name];
      const isMinErr = namespace || /MinErr$/.test(node.callee.name);
      if (!isMinErr) return;
      const code = staticString(node.arguments[0]);
      const template = templateString(node.arguments[1]);
      if (!namespace || !code || template === undefined) {
        throw new Error(
          `${file}:${node.loc.start.line} cannot extract the namespace, the code or the template of minErr`
        );
      }
      (errors[namespace] ||= {})[code] ??= template;
    });
  }
  return errors;
};
