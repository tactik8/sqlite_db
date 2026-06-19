
# sqlite_db: database for jsonld objects
A sqlite class that serves as sqlite database for jsonld objects.
Can be in-memory or saved to disk. 
Handles different collections / tenants.


## Installation
```
npm install github:tactik8/sqlite_db
```



## How to use

Class:
- post
- get
- search
- delete


### init db
```
import { Db } from 'sqlite_db'

let db = new Db('./data/db1/db')    // leave blank for in-memory db

```

### Post
```
let collection = "collection1
let record = {
        "@type": "Thing",
        "@id": "https://www.test.com/thing1",
        "name": "thing1",
        "other": {
            "@type": "Thing",
            "@id": "https://www.test.com/thing2",
            "name": "thing2"
        }
    }

let r = db.write(collection, record);

```

### Get
```
let result = db.get(collection,"https://www.test.com/thing1")

let results = db.get(collection) // all records


```

### Search
```
let filter = {"@id": "https://www.test.com/thing1"}

let results = db.search(collection, filter)

```

### Delete
```

```





