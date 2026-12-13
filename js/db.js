/* ==========================================================================
   MiniProposal — js/db.js
   Penyimpanan Otomatis (Auto-Save) menggunakan IndexedDB
   Mendukung penyimpanan data proposal lengkap termasuk gambar Cover (Base64/DataURL).
   Dilengkapi fallback aman ke localStorage jika browser membatasi IndexedDB.
   ========================================================================== */

(function (global) {
  'use strict';

  var DB_NAME = 'MiniProposalDB';
  var DB_VERSION = 1;
  var STORE_NAME = 'proposals';
  var RECORD_KEY = 'active_proposal';
  var FALLBACK_LS_KEY = 'miniproposal_fallback_v1';

  var dbInstance = null;

  function openDatabase() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB tidak didukung oleh browser ini.'));
        return;
      }

      if (dbInstance) {
        resolve(dbInstance);
        return;
      }

      var request;
      try {
        request = global.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }

      request.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = function (event) {
        dbInstance = event.target.result;
        dbInstance.onversionchange = function () {
          dbInstance.close();
          dbInstance = null;
        };
        resolve(dbInstance);
      };

      request.onerror = function (event) {
        reject(event.target.error || new Error('Gagal membuka IndexedDB.'));
      };
    });
  }

  /**
   * Memuat data proposal tersimpan dari IndexedDB (atau fallback localStorage).
   */
  function loadState() {
    return openDatabase()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(STORE_NAME, 'readonly');
          var store = tx.objectStore(STORE_NAME);
          var req = store.get(RECORD_KEY);

          req.onsuccess = function () {
            var record = req.result;
            resolve({
              data: record ? record.payload : null,
              updatedAt: record ? record.updatedAt : null,
              engine: 'IndexedDB'
            });
          };

          req.onerror = function () {
            reject(req.error || new Error('Gagal membaca IndexedDB.'));
          };
        });
      })
      .catch(function () {
        // Fallback aman ke localStorage
        try {
          var raw = global.localStorage.getItem(FALLBACK_LS_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            return {
              data: parsed.payload || null,
              updatedAt: parsed.updatedAt || null,
              engine: 'localStorage'
            };
          }
        } catch (e) {
          // ignore
        }
        return { data: null, updatedAt: null, engine: 'localStorage' };
      });
  }

  /**
   * Menyimpan seluruh state proposal ke IndexedDB.
   */
  function saveState(payload) {
    var updatedAt = new Date().toISOString();
    var record = {
      id: RECORD_KEY,
      updatedAt: updatedAt,
      payload: payload
    };

    return openDatabase()
      .then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(STORE_NAME, 'readwrite');
          var store = tx.objectStore(STORE_NAME);
          var req = store.put(record);

          req.onsuccess = function () {
            resolve({ engine: 'IndexedDB', updatedAt: updatedAt });
          };

          req.onerror = function () {
            reject(req.error || new Error('Gagal menulis ke IndexedDB.'));
          };
        });
      })
      .catch(function () {
        try {
          global.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(record));
          return { engine: 'localStorage', updatedAt: updatedAt };
        } catch (e) {
          return { engine: 'memory', updatedAt: updatedAt, error: e };
        }
      });
  }

  /**
   * Menghapus data tersimpan (jika ingin reset total).
   */
  function clearState() {
    return openDatabase()
      .then(function (db) {
        return new Promise(function (resolve) {
          var tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(RECORD_KEY);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        });
      })
      .catch(function () {
        try {
          global.localStorage.removeItem(FALLBACK_LS_KEY);
        } catch (e) {
          // ignore
        }
        return true;
      });
  }

  global.MiniProposalDB = {
    load: loadState,
    save: saveState,
    clear: clearState
  };
})(window);
