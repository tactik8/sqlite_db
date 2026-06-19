
import { Db } from './db/db.js'



function test2() {

    let c = "record"
    const myDocDb = new Db(':memory:');
    //const myDocDb = new Db('./data/test.db');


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

    const id1 = myDocDb.write(c, record);

    let result = myDocDb.get(c,"https://www.test.com/thing1")

    console.log('r', result)

    let filter = {"@id": "https://www.test.com/thing1"}

    //let filter = {"name": "thing1"}
    
    let search = myDocDb.search(c, filter)
    
    console.log('s', search)


    let allRecords = myDocDb.get()

        console.log('s', allRecords)

}

test2()