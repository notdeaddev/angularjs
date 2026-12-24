'use strict';

// The version that the rest of dgeni-packages works with
const marked = require(require.resolve('marked', { paths: [require.resolve('dgeni-packages/nunjucks')] }));

/**
 * @dgService renderMarkdown
 * @description
 * Replace the service of dgeni-packages, to keep the ids that headings have always had in these docs, e.g.
 * `-multielement-`. Recent versions of marked compute them differently, which breaks the links to them, on this site and
 * elsewhere. They also changed the class name of code blocks (`lang-js`).
 */
module.exports = function renderMarkdown(trimIndentation) {
  const renderer = new marked.Renderer();
  const code = renderer.code;
  let headings;

  renderer.code = (content, language, escaped) =>
    code.call(renderer, trimIndentation(content), language, escaped).replace(/\n?$/, '\n');

  renderer.heading = (html, level) => {
    const id = headings
      .shift()
      .text.toLowerCase()
      .replace(/[^\w]+/g, '-');
    return `<h${level} id="${id}">${html}</h${level}>\n`;
  };

  return content => {
    const options = Object.assign({}, marked.defaults, { renderer, langPrefix: 'lang-' });
    const tokens = marked.lexer(content, options);
    headings = tokens.filter(token => token.type === 'heading');
    return marked.parser(tokens, options);
  };
};
