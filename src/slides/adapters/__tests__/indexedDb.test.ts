import 'fake-indexeddb/auto';
import { createIndexedDbStorage } from '../storage/indexedDb';
import { runStorageContract } from './storageContract';

let n = 0;
// A fresh database per test keeps the cases independent.
runStorageContract('indexedDb', () => createIndexedDbStorage({ dbName: `test-${++n}`, broadcast: false }));
