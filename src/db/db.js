import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { mkdirSync } from 'node:fs';

import helpers from 'jsonld_helpers'


export class Db {
    /**
     * Initializes the database.
     * @param {string} dbPath - Path to the database file. Use ':memory:' for temporary testing.
     */
    constructor(dbPath = ':memory:') {

        dbPath = dbPath || ':memory:'
        if (dbPath !== ':memory:') {
            const dir = dirname(dbPath);
            
            // recursive: true ensures nested folders (e.g., ./data/db/storage/) are all created safely
            mkdirSync(dir, { recursive: true });
        }
        this.db = new DatabaseSync(dbPath);
        this._initTable();
    }

    /**
     * Internal helper to set up a table optimized for JSON data.
     */
    _initTable() {
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                collection TEXT,
                data TEXT NOT NULL CHECK(json_valid(data)),
                createdDate TEXT NOT NULL,
                modifiedDate TEXT NOT NULL
            )
            `);
        this.db.exec(`
          CREATE INDEX IF NOT EXISTS idx_documents_createdDate ON documents(createdDate);
          CREATE INDEX IF NOT EXISTS idx_documents_modifiedDate ON documents(modifiedDate);
        `);
    }

    /**
     * POST: Stores a native JavaScript object as a JSON record.
     * @param {Object} jsObject - The JavaScript object/array you want to store.
     * @returns {number|bigint} The unique ID of the stored document.
     */
    post(collection, value) {
        return this.write(collection, value)
    }

    /**
     * PUT: Stores a native JavaScript object as a JSON record.
     * @param {Object} jsObject - The JavaScript object/array you want to store.
     * @returns {number|bigint} The unique ID of the stored document.
     */
    put(collection, value) {
        return this.write(collection, value)
    }

    /**
     * WRITE: Stores a native JavaScript object as a JSON record.
     * @param {Object} jsObject - The JavaScript object/array you want to store.
     * @returns {number|bigint} The unique ID of the stored document.
     */
    write(collection, value) {
        if (!value) {
            return;
        }

        let records = helpers.flatten(value);

        // Prepare the statement to handle top-level columns automatically
        const stmt = this.db.prepare(`
            INSERT INTO documents (id, collection, data, createdDate, modifiedDate) 
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                data = excluded.data,
                modifiedDate = excluded.modifiedDate
        `);

        // Open an SQLite transaction
        this.db.exec('BEGIN TRANSACTION');

        try {
            const now = new Date().toISOString();

            for (const record of records) {
                const id = String(record?.['@id']);
                const recordJson = JSON.stringify(record);

                // Bind parameters to the query:
                // 1. id, 2. collection, 3. data (json), 4. createdDate, 5. modifiedDate
                stmt.run(
                    id, 
                    collection, 
                    recordJson, 
                    now, 
                    now
                );
            }

            this.db.exec('COMMIT');
            return records.length;

        } catch (error) {
            this.db.exec('ROLLBACK');
            console.error('Transaction failed. All changes rolled back.');
            throw error;
        }
    }



    write2(collection, value) {


        if(!value){
            return
        }

        let records = helpers.flatten(value)

        // 1. Prepare the insert statement once (for maximum speed)
        const stmt = this.db.prepare(`
        INSERT OR REPLACE INTO documents (id, collection, data) 
        VALUES (?, ?, ?)
        `);

        // 2. Open an SQLite transaction
        this.db.exec('BEGIN TRANSACTION');

        try {
            // 3. Loop through and execute the prepared statement for each record
            for (const record of records) {
                stmt.run(String(record?.['@id']), collection, JSON.stringify(record));
            }

            // 4. If everything succeeds, commit the changes to disk
            this.db.exec('COMMIT');
            return records.length;

        } catch (error) {
            // 5. If ANY insert fails, undo everything so your database stays clean
            this.db.exec('ROLLBACK');
            console.error('Transaction failed. All changes rolled back.');
            throw error; // Re-throw the error so your app knows it failed
        }
    }


    /**
     * GET: Retrieves data and automatically parses it back into JavaScript objects.
     * @param {number} [id] - Optional. Pass an ID to get a specific document. Omit to get all.
     * @returns {Object|Array|null} A parsed object, an array of parsed objects, or null if not found.
     */
    get(collection, id) {
        return this._getNestedRecord(collection, id, [])
    }


    _getNestedRecord(collection, id = null, fetchedRecords = []) {
        let primaryRecord = { "@id": id?.['@id'] || id }
        let toFetch = [primaryRecord]
        let fetched = new Map()


        // Seed fetched records
        fetchedRecords.forEach(x => fetched.set(x?.['@id'], x))


        // Fetch records
        while (toFetch.length != 0) {

            // init new records list
            let newRecords = []

            // Fetch record
            for (let t of toFetch) {
                let record = this._getSingleRecord(collection, t?.['@id'])
                record = record || t
                newRecords.push(record)
                fetched.set(t?.['@id'], record)
            }

            // Reset toFetch
            toFetch = []

            // Get childrens and add to toFetch if missing
            let flatNewRecords = helpers.flatten(newRecords)

            for (let f of flatNewRecords) {
                if (!fetched.get(f?.['@id'])) {
                    toFetch.push(f)
                }
            }
        }

        // unflatten / expand
        let values = fetched.values()

        let result = helpers.expand(values, primaryRecord)

        result = helpers.simplify(result)

        return result

    }



    _getSingleRecord(collection, id = null) {

        id = id?.['@id'] || id

        if (id !== null && id !== undefined) {
            const stmt = this.db.prepare('SELECT * FROM documents WHERE collection = ? AND id = ? ');
            const row = stmt.get(collection, String(id));

            if (!row) return null;

            let record = JSON.parse(row.data)


            record=helpers.simplify(record)

            return record

        } else {
            const stmt = this.db.prepare('SELECT * FROM documents WHERE collection = ?');

            collection = collection || "*"
            const rows = stmt.all(collection);

            let records = rows.map(row => JSON.parse(row.data));

            records = helpers.simplify(records)

            return records
        }
    }


    search(collection, filter) {


        let records = this._find(collection, filter)

        records = records.map(x => this._getNestedRecord(collection, x, records))

        return records

    }

    _find(collection, queryObj = {}) {
        const keys = Object.keys(queryObj);

        if (keys.length === 0) {
            const stmt = this.db.prepare('SELECT data FROM documents WHERE collection = ?');
            return stmt.all(collection).map(row => JSON.parse(row.data));
        }

        const whereClauses = ['collection = ?'];
        const queryParams = [collection];

        for (const key of keys) {
            let jsonPath;

            if (key.startsWith('$.')) {
                jsonPath = key;
            } else {
                const parts = key.split('.').map(part => `"${part}"`);
                jsonPath = '$.' + parts.join('.');
            }

            const targetValue = queryObj[key];

            if (Array.isArray(targetValue)) {
                if (targetValue.length === 0) continue;

                // Safe array matching: fallback to '[]' if target path is not an array
                whereClauses.push(`
                    EXISTS (
                        SELECT 1 
                        FROM json_each(
                            CASE WHEN json_type(data, ?) = 'array' 
                                 THEN json_extract(data, ?) 
                                 ELSE '[]' 
                            END
                        ) 
                        WHERE json_each.value IN (${targetValue.map(() => '?').join(',')})
                    )
                `);
                queryParams.push(jsonPath, jsonPath, ...targetValue);
            } else {
                // Safe scalar/array matching using CASE to protect json_each
                whereClauses.push(`
                    (
                        json_extract(data, ?) = ? 
                        OR 
                        EXISTS (
                            SELECT 1 
                            FROM json_each(
                                CASE WHEN json_type(data, ?) = 'array' 
                                     THEN json_extract(data, ?) 
                                     ELSE '[]' 
                                END
                            ) 
                            WHERE json_each.value = ?
                        )
                    )
                `);
                queryParams.push(jsonPath, targetValue, jsonPath, jsonPath, targetValue);
            }
        }

        const sql = `SELECT data FROM documents WHERE ${whereClauses.join(' AND ')}`;
        const stmt = this.db.prepare(sql);

        const rows = stmt.all(...queryParams);
        return rows.map(row => JSON.parse(row.data));
    }

    _find2(collection, queryObj = {}) {
        const keys = Object.keys(queryObj);

        if (keys.length === 0) {
            const stmt = this.db.prepare('SELECT data FROM documents');
            return stmt.all().map(row => JSON.parse(row.data));
        }

        const whereClauses = ['collection = ?'];
        const queryParams = [collection];

        for (const key of keys) {
            let jsonPath;

            if (key.startsWith('$.')) {
                jsonPath = key;
            } else {
                // Handle dot-notation while wrapping parts in quotes to protect '@' symbols
                const parts = key.split('.').map(part => `"${part}"`);
                jsonPath = '$.' + parts.join('.');
            }

            const targetValue = queryObj[key];

            if (Array.isArray(targetValue)) {
                // IF THE QUERY VALUE IS AN ARRAY: Match if ANY of the elements in the query array are in the JSON array
                // (Alternatively, swap the logic if you want to find an EXACT array match)
                whereClauses.push(`
                EXISTS (
                    SELECT 1 
                    FROM json_each(json_extract(data, ?)) 
                    WHERE json_each.value IN (${targetValue.map(() => '?').join(',')})
                )
            `);
                queryParams.push(jsonPath, ...targetValue);
            } else {
                // IF THE STORED JSON IS AN ARRAY BUT QUERY VALUE IS SCALAR: 
                // This handles cases like `tags: "node"` matching `tags: ["node", "sqlite"]`
                // AND falls back to standard equality if it's just a regular scalar field.
                whereClauses.push(`
                (
                    json_extract(data, ?) = ? 
                    OR 
                    EXISTS (
                        SELECT 1 
                        FROM json_each(json_extract(data, ?)) 
                        WHERE json_each.value = ?
                    )
                )
            `);
                queryParams.push(jsonPath, targetValue, jsonPath, targetValue);
            }
        }

        const sql = `SELECT data FROM documents WHERE ${whereClauses.join(' AND ')}`;

        const stmt = this.db.prepare(sql);

        console.log('q', queryParams)


        const rows = stmt.all(...queryParams);

        let data = rows

        let records = rows.map(row => JSON.parse(row.data));

        return records
    }


    /**
     * DELETE: Removes a document by its ID.
     * @param {number} id 
     * @returns {number} The number of rows deleted.
     */
    delete(collection, id) {
        const stmt = this.db.prepare('DELETE FROM documents WHERE collection = ? AND id = ?');
        const result = stmt.run(collection, id);
        return result.changes;
    }

    /**
     * Closes the database connection safely.
     */
    close() {
        this.db.close();
    }


}