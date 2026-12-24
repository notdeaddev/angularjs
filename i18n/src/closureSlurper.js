#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');
var extractor = require('./closureI18nExtractor.js');

var CLOSURE_DIR = path.join(__dirname, '../closure');
var NG_LOCALE_DIR = path.join(__dirname, '../../src/ngLocale');

function read(name) {
  return fs.readFileSync(path.join(CLOSURE_DIR, name + '.js'), 'utf8');
}

var localeInfo = {};

extractor.extractNumberSymbols(
  read('numberSymbols') + read('numberSymbolsExt'),
  localeInfo,
  extractor.extractCurrencySymbols(read('currencySymbols'))
);
extractor.extractDateTimeSymbols(read('datetimeSymbols'), localeInfo);
extractor.extractDateTimeSymbols(read('datetimeSymbolsExt'), localeInfo);
extractor.pluralExtractor(read('pluralRules'), localeInfo);

fs.mkdirSync(NG_LOCALE_DIR, { recursive: true });

var written = 0;
Object.keys(localeInfo).forEach(function (localeId) {
  var content = extractor.outputLocale(localeInfo, localeId);
  if (!content) return;
  fs.writeFileSync(
    path.join(NG_LOCALE_DIR, 'angular-locale_' + extractor.correctedLocaleId(localeId) + '.js'),
    content
  );
  written++;
});
console.log('Wrote ' + written + ' locale files to ' + NG_LOCALE_DIR);
