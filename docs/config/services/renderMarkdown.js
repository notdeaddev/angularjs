'use strict';

// The version that the rest of dgeni-packages works with
const marked = require(require.resolve('marked', { paths: [require.resolve('dgeni-packages/nunjucks')] }));

/**
 * @dgService renderMarkdown
 * @description
 * Replace the service of dgeni-packages. The docs, and the links to them from elsewhere, were written for marked 0.3, so
 * this restores what has changed since then:
 *  - the ids of headings, e.g. `-multielement-`
 *  - the class names of code blocks, e.g. `lang-js`
 *  - Markdown inside of blocks of HTML, e.g. `<div class="alert">**Note:** ...</div>`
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
    tokens
      .filter(token => token.type === 'html' && !token.pre)
      .forEach(token => {
        token.text = marked.inlineLexer(token.text, tokens.links, options);
        // Marked 0.3 would do it again
        token.pre = true;
      });
    return marked.parser(tokens, options);
  };
};
