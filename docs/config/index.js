'use strict';

var path = require('canonical-path');
var execSync = require('child_process').execSync;
var packagePath = __dirname;
var rootPath = path.resolve(packagePath, '../..');

// Both files are written by `npm run build`. The docs make no sense without them: let it fail if they are missing.
var version = require('../../build/version.json');
var minErrors = require('../../build/errors.json').errors;

var pkg = require('../../package.json');
var repoUrl = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');

// Link to the sources that these docs were generated from, so that the line numbers match. Not GITHUB_SHA: docs.yml
// builds another commit than the one of the workflow.
var commit = execSync('git rev-parse HEAD', { cwd: rootPath, encoding: 'utf8' }).trim();

var Package = require('dgeni').Package;

// Create and export a new Dgeni package called angularjs. This package depends upon
// the ngdoc, nunjucks, and examples packages defined in the dgeni-packages node module.
module.exports = new Package('angularjs', [
  require('dgeni-packages/ngdoc'),
  require('dgeni-packages/nunjucks'),
  require('dgeni-packages/examples')
])

  .factory('minErrors', function () {
    return minErrors;
  })

  .factory(require('./inline-tag-defs/type'))
  .factory(require('./services/renderMarkdown'))

  .processor(require('./processors/e2e-tests'))
  .processor(require('./processors/error-docs'))
  .processor(require('./processors/keywords'))
  .processor(require('./processors/pages-data'))

  .config(function (dgeni, log, readFilesProcessor, writeFilesProcessor) {
    dgeni.stopOnValidationError = true;
    dgeni.stopOnProcessingError = true;

    log.level = 'info';

    readFilesProcessor.basePath = rootPath;
    readFilesProcessor.sourceFiles = [
      { include: 'src/**/*.js', exclude: 'src/angular.bind.js', basePath: 'src' },
      { include: 'docs/content/**/*.ngdoc', basePath: 'docs/content' }
    ];

    writeFilesProcessor.outputFolder = 'build/docs';
  })

  .config(function (parseTagsProcessor) {
    parseTagsProcessor.tagDefinitions.push(require('./tag-defs/deprecated')); // this will override the jsdoc version
    parseTagsProcessor.tagDefinitions.push(require('./tag-defs/tutorial-step'));
    parseTagsProcessor.tagDefinitions.push(require('./tag-defs/sortOrder'));
    parseTagsProcessor.tagDefinitions.push(require('./tag-defs/installation'));
    parseTagsProcessor.tagDefinitions.push(require('./tag-defs/this'));
  })

  .config(function (inlineTagProcessor, typeInlineTagDef) {
    inlineTagProcessor.inlineTagDefinitions.push(typeInlineTagDef);
  })

  .config(function (templateFinder, renderDocsProcessor) {
    // We are completely overwriting the folders
    templateFinder.templateFolders.length = 0;
    templateFinder.templateFolders.unshift(path.resolve(packagePath, 'templates/examples'));
    templateFinder.templateFolders.unshift(path.resolve(packagePath, 'templates/ngdoc'));
    templateFinder.templateFolders.unshift(path.resolve(packagePath, 'templates/app'));
    renderDocsProcessor.extraData.repoUrl = repoUrl;
    renderDocsProcessor.extraData.commit = commit;
    renderDocsProcessor.extraData.version = version;
    renderDocsProcessor.extraData.npmScope = pkg.name.split('/')[0];
    renderDocsProcessor.extraData.siteUrl = 'https://angularjs.notdead.dev';
  })

  .config(function (computePathsProcessor, computeIdsProcessor) {
    computePathsProcessor.pathTemplates.push({
      docTypes: ['error'],
      pathTemplate: 'error/${namespace}/${name}',
      outputPathTemplate: 'partials/error/${namespace}/${name}.html'
    });

    computePathsProcessor.pathTemplates.push({
      docTypes: ['errorNamespace'],
      pathTemplate: 'error/${name}',
      outputPathTemplate: 'partials/error/${name}.html'
    });

    computePathsProcessor.pathTemplates.push({
      docTypes: ['overview', 'tutorial'],
      getPath: function (doc) {
        var docPath = path.dirname(doc.fileInfo.relativePath);
        if (doc.fileInfo.baseName !== 'index') {
          docPath = path.join(docPath, doc.fileInfo.baseName);
        }
        return docPath;
      },
      outputPathTemplate: 'partials/${path}.html'
    });

    computePathsProcessor.pathTemplates.push({
      docTypes: ['e2e-test'],
      getPath: function () {},
      outputPathTemplate: '../docs-e2e/${example.id}/${deployment.name}.spec.js'
    });

    computePathsProcessor.pathTemplates.push({
      docTypes: ['module'],
      pathTemplate: '${area}/${name}',
      outputPathTemplate: 'partials/${area}/${name}.html'
    });
    computePathsProcessor.pathTemplates.push({
      docTypes: ['componentGroup'],
      pathTemplate: '${area}/${moduleName}/${groupType}',
      outputPathTemplate: 'partials/${area}/${moduleName}/${groupType}.html'
    });

    computeIdsProcessor.idTemplates.push({
      docTypes: ['overview', 'tutorial', 'e2e-test'],
      getId: function (doc) {
        return doc.fileInfo.baseName;
      },
      getAliases: function (doc) {
        return [doc.id];
      }
    });

    computeIdsProcessor.idTemplates.push(
      {
        docTypes: ['error'],
        getId: function (doc) {
          return 'error:' + doc.namespace + ':' + doc.name;
        },
        getAliases: function (doc) {
          return [doc.name, doc.namespace + ':' + doc.name, doc.id];
        }
      },
      {
        docTypes: ['errorNamespace'],
        getId: function (doc) {
          return 'error:' + doc.name;
        },
        getAliases: function (doc) {
          return [doc.id];
        }
      }
    );
  })

  .config(function (checkAnchorLinksProcessor) {
    checkAnchorLinksProcessor.base = '/';
    checkAnchorLinksProcessor.errorOnUnmatchedLinks = true;
    // Examples are generated, too, but they are not pages
    checkAnchorLinksProcessor.ignoredLinks.push(/^examples\//);
    // We are only interested in docs that have an area (i.e. they are pages)
    checkAnchorLinksProcessor.checkDoc = function (doc) {
      return doc.area;
    };
  })

  .config(function (generateE2eTestsProcessor, generateProtractorTestsProcessor, generateExamplesProcessor) {
    function deployment(name, scripts) {
      return { name: name, examples: { commonFiles: { scripts: scripts }, dependencyPath: '../../' } };
    }

    var jqueryPath = '../../components/jquery-' + require('jquery/package.json').version + '/jquery.js';
    var defaultDeployment = deployment('default', ['../../angular.min.js']);
    var jqueryDeployment = deployment('jquery', [jqueryPath, '../../angular.js']);

    generateE2eTestsProcessor.deployments = [defaultDeployment, jqueryDeployment];
    generateProtractorTestsProcessor.$enabled = false;

    generateExamplesProcessor.deployments = [
      deployment('debug', ['../../angular.js']),
      defaultDeployment,
      jqueryDeployment,
      deployment('production', ['../../angular.min.js'])
    ];
  })

  .config(function (generateKeywordsProcessor) {
    generateKeywordsProcessor.docTypesToIgnore = ['componentGroup'];
  });
