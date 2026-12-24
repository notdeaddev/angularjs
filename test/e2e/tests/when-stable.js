/** Waits until AngularJS has no outstanding work: no request, no `$timeout`, no route being resolved. */
module.exports = page =>
  page.evaluate(
    () =>
      new Promise(resolve => {
        window.angular.getTestability(document.querySelector('[ng-app]')).whenStable(resolve);
      })
  );
