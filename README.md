
# How to use this template


## Setup 
### Project structure
- Code goes under ./src
- tests goes under ./tests

### Project setup

#### Option 1. Using github cli

```
gh repo create my-new-project --template tactik8/_node_template --public
```

#### Option 2. 

- Copy the files from this template in a new directory
```
git clone [https://github.com/tactik8/original-repo.git]
```
- Update .gitignore
- Create a github repository


## Development

### Live development environment
The following command will rerun the code everytime there is a change

```
npx nodemon index.js
```


### Imports / exports
Support import ing the library from any type of import.

#### Export functions from library files
In each library files: 

```
export default {
    fn1,
    fn2,
    fn3
}

export function fn1(){
}
```


#### Aggregate all functions in index.js
In index.js

```
import * as LIBRARY from './LIBRARY.js'
export * from './LIBRARY.js'

export default LIBRARY;
```

#### Importing library from another project

##### ESM
Import from default export
```
import * as LIBRARY from 'library'
```

Import specific function group
```
import { LIBRARY } from 'library'
```

Import specific function
```
import { fn1 } from 'library'
```

##### cjs
Require
```
const library = require('library')
```


### Running tests
The following will run all tests:

```
npm test
```


## Distribution
### Packaging for distribution
The following will package the code in dist:

```
npm run build
```

### Installing the library in another project

```
npm install github:tactik8/NAME_OF_LIBRARY
```




## Configuration

### package.json

#### Support for ESM and commonJS
The following is required to provide support for commonJS and for ESM.
- Provide entry point for library in cjs or esm
- Provide which files ot install
- Build in cjs and esm

In package.json:
```
"main": "dist/index.cjs",
  "module": "dist/index.js",
  "exports": {
    ".": {
      "require": "./dist/index.cjs",
      "import": "./dist/index.js"
    }
  },
  "files": [
    "dist"
  ],
  "scripts": {
    "test": "node --experimental-vm-modules node_modules/jest/bin/jest.js",
    "build": "rm -rf dist && npm run build:cjs && npm run build:esm",
    "build:cjs": "npx esbuild src/index.js --bundle --minify --platform=node --format=cjs --outfile=dist/index.cjs",
    "build:esm": "npx esbuild src/index.js --bundle --minify --platform=node --format=esm --outfile=dist/index.js",
    "start": "node dist/index.js"
  },
```

