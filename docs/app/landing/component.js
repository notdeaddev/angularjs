/* global angular */ /* eslint strict: off, no-invalid-this: off */
angular.module('ratingApp', []).component('starRating', {
  bindings: { value: '<', onRate: '&' },
  template: `
    <button ng-repeat="star in $ctrl.stars"
            ng-click="$ctrl.onRate({ value: star })"
            aria-label="Rate {{star}} out of 5">
      {{star <= $ctrl.value ? '★' : '☆'}}
    </button>`,
  controller: function () {
    this.stars = [1, 2, 3, 4, 5];
  }
});
