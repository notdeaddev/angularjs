'use strict';

/**
 * @dgProcessor generateE2eTestsProcessor
 * @description
 * Generate a Playwright spec file for every `<file type="e2e">` block of every example, for each deployment
 */
module.exports = function generateE2eTestsProcessor(exampleMap) {
  return {
    deployments: [],
    $validate: {
      deployments: { presence: true }
    },
    $runAfter: ['adding-extra-docs'],
    $runBefore: ['extra-docs-added'],
    $process: function (docs) {
      exampleMap.forEach(example => {
        Object.values(example.files)
          .filter(file => file.type === 'e2e')
          .forEach(file => {
            this.deployments.forEach(deployment => {
              docs.push({
                docType: 'e2e-test',
                id: `e2e-test-${example.id}-${deployment.name}`,
                example,
                deployment,
                template: 'e2eTests.template.js',
                innerTest: file.fileContents
              });
            });
          });
      });
    }
  };
};
