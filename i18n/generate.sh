#!/bin/bash

set -e

cd "$(dirname "$0")/.."

npm run test:node

node i18n/src/closureSlurper.js

echo "Generating ngParseExt"
node i18n/ucd/src/extract.js

npm run prettier
