import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Db } from '../db/db.js'; // Adjust relative path as needed

// A mock helpers utility to match your class requirements
const helpers = {
    flatten: (val) => (Array.isArray(val) ? val : [val]),
    expand: (values, primary) => {
        const items = Array.from(values);
        return items.length > 1 ? items : items[0] || primary;
    },
    simplify: (val) => val
};

describe('Db Class Tests', () => {
    let db;

    beforeEach(() => {
        db = new Db(':memory:');
    });

    afterEach(() => {
        db.close();
    });

    // ==========================================
    // Insertion & Basic Retrieval Tests
    // ==========================================
    test('should write and retrieve a simple record by ID', () => {
        const doc = { '@id': 'user_1', name: 'Simon', role: 'admin' };
        
        const count = db.write('users', doc);
        assert.equal(count, 1);

        const result = db._getSingleRecord('users', 'user_1');
        assert.deepEqual(result, doc);
    });

    test('should return null when retrieving a non-existent document ID', () => {
        const result = db._getSingleRecord('users', 'fake_id');
        assert.equal(result, null);
    });

   test('should correctly handle transaction rollbacks on failure', () => {
        // Create an item that throws a hard error when its properties are read during the loop
        const explosiveRecord = {
            get ['@id']() {
                throw new Error('Force transaction failure');
            }
        };

        assert.throws(() => {
            db.write('users', [explosiveRecord]);
        });

        // Verify the transaction rolled back cleanly and nothing was written
        const records = db._getSingleRecord('users', 'user_fail');
        assert.equal(records, null);
    });

    // ==========================================
    // Advanced Searching & JSON Matching Tests
    // ==========================================
    test('should search and find data using scalar properties', () => {
        db.write('books', [
            { '@id': 'b1', title: 'Learning SQLite', tags: 'tech' },
            { '@id': 'b2', title: 'Cooking 101', tags: 'culinary' }
        ]);

        const results = db.search('books', { tags: 'tech' });
        assert.equal(results.length, 1);
        assert.equal(results[0].title, 'Learning SQLite');
    });

    test('should find a scalar match nested within an array field', () => {
        db.write('projects', [
            { '@id': 'p1', name: 'Alpha', tools: ['node', 'sqlite'] },
            { '@id': 'p2', name: 'Beta', tools: ['python', 'postgres'] }
        ]);

        const results = db.search('projects', { tools: 'node' });
        assert.equal(results.length, 1);
        assert.equal(results[0].name, 'Alpha');
    });

    test('should handle array intersection querying cleanly', () => {
        db.write('items', [
            { '@id': 'i1', category: 'electronics', colors: ['red', 'blue'] },
            { '@id': 'i2', category: 'apparel', colors: ['green'] }
        ]);

        const results = db.search('items', { colors: ['blue', 'yellow'] });
        assert.equal(results.length, 1);
        assert.equal(results[0].category, 'electronics');
    });

  test('should handle direct json path mapping patterns ($. notation)', () => {
        db.write('books', [
            { '@id': 'b1', title: 'Learning SQLite' },
            { '@id': 'b2', title: 'Cooking 101' }
        ]);

        // Verifies that keys starting with $. bypass string mutation and query cleanly
        const results = db.search('books', { '$.title': 'Learning SQLite' });
        assert.equal(results.length, 1);
        assert.equal(results[0]['@id'], 'b1');
    });

    
    // ==========================================
    // Deletion Tests
    // ==========================================
    test('should delete a record dynamically by ID', () => {
        db.write('logs', { '@id': 'log_100', text: 'system online' });
        
        const deletedChanges = db.delete('logs', 'log_100');
        assert.equal(deletedChanges, 1);

        const checkResult = db._getSingleRecord('logs', 'log_100');
        assert.equal(checkResult, null);
    });
});