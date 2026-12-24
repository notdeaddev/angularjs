/* global angular */ /* eslint strict: off, no-invalid-this: off */
angular.module('todoApp', []).controller('TodoController', function () {
  this.todos = [
    { text: 'Learn AngularJS', done: true },
    { text: 'Build an app', done: false }
  ];

  this.add = function () {
    if (!this.text) return;
    this.todos.push({ text: this.text, done: false });
    this.text = '';
  };

  this.remaining = function () {
    return this.todos.filter(todo => !todo.done).length;
  };

  this.clear = function () {
    this.todos = this.todos.filter(todo => !todo.done);
  };
});
