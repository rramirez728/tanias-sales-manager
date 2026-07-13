var PSM = PSM || {};

(function () {
  var utils = PSM.utils;
  var DB_NAME = 'PastrySalesManager';
  var DB_VERSION = 1;
  var DEFAULT_PRODUCTS = [
    { name: 'Macaroons Box', defaultPrice: null },
    { name: 'Honey Cake', defaultPrice: null },
    { name: 'Tarts', defaultPrice: null },
  ];
  var dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise(function (resolve, reject) {
      var request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = function () { reject(request.error); };

      request.onupgradeneeded = function (event) {
        var db = event.target.result;

        if (!db.objectStoreNames.contains('products')) {
          var products = db.createObjectStore('products', { keyPath: 'id' });
          products.createIndex('name', 'name', { unique: false });
        }

        if (!db.objectStoreNames.contains('sales')) {
          var sales = db.createObjectStore('sales', { keyPath: 'id' });
          sales.createIndex('saleDate', 'saleDate', { unique: false });
          sales.createIndex('productId', 'productId', { unique: false });
        }

        if (!db.objectStoreNames.contains('expenses')) {
          var expenses = db.createObjectStore('expenses', { keyPath: 'id' });
          expenses.createIndex('expenseDate', 'expenseDate', { unique: false });
        }

        if (!db.objectStoreNames.contains('receipts')) {
          db.createObjectStore('receipts', { keyPath: 'id' });
        }
      };

      request.onsuccess = function (event) {
        var db = event.target.result;
        seedDefaultProducts(db).then(function () { resolve(db); }).catch(reject);
      };
    });

    return dbPromise;
  }

  function seedDefaultProducts(db) {
    return countRecords(db, 'products').then(function (count) {
      if (count > 0) return;

      var now = new Date().toISOString();
      var tx = db.transaction('products', 'readwrite');
      var store = tx.objectStore('products');

      DEFAULT_PRODUCTS.forEach(function (product) {
        store.add({
          id: utils.generateId(),
          name: product.name,
          defaultPrice: product.defaultPrice,
          isDefault: true,
          createdAt: now,
          updatedAt: now,
        });
      });

      return txComplete(tx);
    });
  }

  function countRecords(db, storeName) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readonly');
      var request = tx.objectStore(storeName).count();
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function txComplete(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error); };
    });
  }

  function getAll(db, storeName) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readonly');
      var request = tx.objectStore(storeName).getAll();
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function put(db, storeName, record) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readwrite');
      var request = tx.objectStore(storeName).put(record);
      request.onsuccess = function () { resolve(record); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function getById(db, storeName, id) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readonly');
      var request = tx.objectStore(storeName).get(id);
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function clearStore(db, storeName) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error); };
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = reader.result || '';
        var base64 = String(result).split(',')[1] || '';
        resolve(base64);
      };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(blob);
    });
  }

  function base64ToBlob(base64, mimeType) {
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
  }

  function validateBackup(backup) {
    if (!backup || typeof backup !== 'object') {
      throw new Error('Invalid backup file.');
    }
    if (backup.app !== 'PastrySalesManager') {
      throw new Error('This file is not a Tania\'s Pastry Sales backup.');
    }
    if (backup.version !== 1) {
      throw new Error('Unsupported backup version.');
    }
    ['products', 'sales', 'expenses', 'receipts'].forEach(function (key) {
      if (!Array.isArray(backup[key])) {
        throw new Error('Backup file is missing or has invalid ' + key + ' data.');
      }
    });
  }

  function sortByDateDesc(items, dateField) {
    return items.slice().sort(function (a, b) {
      return b[dateField].localeCompare(a[dateField]);
    });
  }

  PSM.store = {
    initStore: function () { return openDb(); },

    getProducts: function () {
      return openDb().then(function (db) {
        return getAll(db, 'products').then(function (products) {
          return products.sort(function (a, b) { return a.name.localeCompare(b.name); });
        });
      });
    },

    addProduct: function (name, defaultPrice) {
      defaultPrice = defaultPrice == null ? null : defaultPrice;
      return openDb().then(function (db) {
        var now = new Date().toISOString();
        var product = {
          id: utils.generateId(),
          name: name.trim(),
          defaultPrice: defaultPrice != null ? utils.roundMoney(defaultPrice) : null,
          isDefault: false,
          createdAt: now,
          updatedAt: now,
        };
        return put(db, 'products', product).then(function () { return product; });
      });
    },

    recordSale: function (data) {
      return openDb().then(function (db) {
        var now = new Date().toISOString();
        var qty = Number(data.quantity) || 0;
        var price = utils.roundMoney(data.unitPrice);
        var tip = utils.roundMoney(data.tipAmount || 0);
        var sale = {
          id: utils.generateId(),
          productId: data.productId || null,
          customName: data.customName ? data.customName.trim() : null,
          quantity: qty,
          unitPrice: price,
          tipAmount: tip,
          total: utils.roundMoney(qty * price + tip),
          saleDate: data.saleDate,
          createdAt: now,
          updatedAt: now,
        };
        return put(db, 'sales', sale).then(function () { return sale; });
      });
    },

    recordExpense: function (data) {
      return openDb().then(function (db) {
        var now = new Date().toISOString();
        var receiptBlobId = null;
        var chain = Promise.resolve();

        if (data.receiptFile) {
          receiptBlobId = utils.generateId();
          chain = put(db, 'receipts', {
            id: receiptBlobId,
            blob: data.receiptFile,
            mimeType: data.receiptFile.type,
            fileName: data.receiptFile.name,
            createdAt: now,
          });
        }

        return chain.then(function () {
          var expense = {
            id: utils.generateId(),
            vendor: data.vendor.trim(),
            description: data.description.trim(),
            amount: utils.roundMoney(data.amount),
            expenseDate: data.expenseDate,
            receiptBlobId: receiptBlobId,
            source: 'manual',
            createdAt: now,
            updatedAt: now,
          };
          return put(db, 'expenses', expense).then(function () { return expense; });
        });
      });
    },

    getReceiptBlob: function (receiptBlobId) {
      if (!receiptBlobId) return Promise.resolve(null);
      return openDb().then(function (db) {
        return getById(db, 'receipts', receiptBlobId).then(function (record) {
          return record ? record.blob : null;
        });
      });
    },

    getSalesInRange: function (startDate, endDate) {
      return openDb().then(function (db) {
        return getAll(db, 'sales').then(function (sales) {
          var start = startDate instanceof Date ? startDate : new Date(startDate);
          var end = endDate instanceof Date ? endDate : new Date(endDate);
          return sales
            .filter(function (s) { return utils.isInRange(s.saleDate, start, end); })
            .sort(function (a, b) { return b.saleDate.localeCompare(a.saleDate); });
        });
      });
    },

    getExpensesInRange: function (startDate, endDate) {
      return openDb().then(function (db) {
        return getAll(db, 'expenses').then(function (expenses) {
          var start = startDate instanceof Date ? startDate : new Date(startDate);
          var end = endDate instanceof Date ? endDate : new Date(endDate);
          return expenses
            .filter(function (e) { return utils.isInRange(e.expenseDate, start, end); })
            .sort(function (a, b) { return b.expenseDate.localeCompare(a.expenseDate); });
        });
      });
    },

    getRecentExpenses: function (limit) {
      limit = limit || 10;
      return openDb().then(function (db) {
        return getAll(db, 'expenses').then(function (expenses) {
          return sortByDateDesc(expenses, 'expenseDate').slice(0, limit);
        });
      });
    },

    getDashboardStats: function (startDate, endDate, granularity) {
      granularity = granularity || 'day';
      var salesPromise = PSM.store.getSalesInRange(startDate, endDate);
      var expensesPromise = PSM.store.getExpensesInRange(startDate, endDate);
      var productsPromise = PSM.store.getProducts();

      return Promise.all([salesPromise, expensesPromise, productsPromise]).then(function (results) {
        var sales = results[0];
        var expenses = results[1];
        var products = results[2];
        var productMap = {};
        products.forEach(function (p) { productMap[p.id] = p.name; });

        var totalEarned = utils.roundMoney(sales.reduce(function (sum, s) { return sum + s.total; }, 0));
        var totalSpent = utils.roundMoney(expenses.reduce(function (sum, e) { return sum + e.amount; }, 0));
        var netProfit = utils.roundMoney(totalEarned - totalSpent);
        var periodMap = {};

        function ensurePeriod(key) {
          if (!periodMap[key]) periodMap[key] = { earned: 0, spent: 0 };
          return periodMap[key];
        }

        sales.forEach(function (sale) {
          var key = utils.dateToKey(sale.saleDate, granularity);
          ensurePeriod(key).earned += sale.total;
        });

        expenses.forEach(function (expense) {
          var key = utils.dateToKey(expense.expenseDate, granularity);
          ensurePeriod(key).spent += expense.amount;
        });

        var periods = Object.keys(periodMap).sort();
        var chartData = periods.map(function (key) {
          return {
            label: key,
            earned: utils.roundMoney(periodMap[key].earned),
            spent: utils.roundMoney(periodMap[key].spent),
          };
        });

        var itemCounts = {};
        sales.forEach(function (sale) {
          var name = sale.customName || productMap[sale.productId] || 'Unknown';
          if (!itemCounts[name]) itemCounts[name] = { name: name, quantity: 0, revenue: 0 };
          itemCounts[name].quantity += sale.quantity;
          itemCounts[name].revenue += sale.total;
        });

        var popularItems = Object.keys(itemCounts).map(function (key) { return itemCounts[key]; })
          .sort(function (a, b) { return b.quantity - a.quantity; })
          .slice(0, 5);

        return {
          totalEarned: totalEarned,
          totalSpent: totalSpent,
          netProfit: netProfit,
          chartData: chartData,
          popularItems: popularItems,
          salesCount: sales.length,
          expensesCount: expenses.length,
        };
      });
    },

    getDataCounts: function () {
      return openDb().then(function (db) {
        return Promise.all([
          countRecords(db, 'products'),
          countRecords(db, 'sales'),
          countRecords(db, 'expenses'),
          countRecords(db, 'receipts'),
        ]).then(function (counts) {
          return {
            products: counts[0],
            sales: counts[1],
            expenses: counts[2],
            receipts: counts[3],
          };
        });
      });
    },

    exportAllData: function () {
      return openDb().then(function (db) {
        return Promise.all([
          getAll(db, 'products'),
          getAll(db, 'sales'),
          getAll(db, 'expenses'),
          getAll(db, 'receipts'),
        ]).then(function (results) {
          var products = results[0];
          var sales = results[1];
          var expenses = results[2];
          var receipts = results[3];

          return Promise.all(receipts.map(function (receipt) {
            if (!receipt.blob) {
              return Promise.resolve({
                id: receipt.id,
                mimeType: receipt.mimeType,
                fileName: receipt.fileName,
                createdAt: receipt.createdAt,
                dataBase64: '',
              });
            }
            return blobToBase64(receipt.blob).then(function (dataBase64) {
              return {
                id: receipt.id,
                mimeType: receipt.mimeType,
                fileName: receipt.fileName,
                createdAt: receipt.createdAt,
                dataBase64: dataBase64,
              };
            });
          })).then(function (serializedReceipts) {
            return {
              app: 'PastrySalesManager',
              version: 1,
              exportedAt: new Date().toISOString(),
              products: products,
              sales: sales,
              expenses: expenses,
              receipts: serializedReceipts,
            };
          });
        });
      });
    },

    importAllData: function (backup, options) {
      options = options || {};
      var mode = options.mode === 'replace' ? 'replace' : 'merge';
      validateBackup(backup);

      return openDb().then(function (db) {
        var chain = Promise.resolve();

        if (mode === 'replace') {
          chain = Promise.all([
            clearStore(db, 'products'),
            clearStore(db, 'sales'),
            clearStore(db, 'expenses'),
            clearStore(db, 'receipts'),
          ]);
        }

        return chain.then(function () {
          var importPromises = [];

          backup.products.forEach(function (product) {
            importPromises.push(put(db, 'products', product));
          });

          backup.sales.forEach(function (sale) {
            importPromises.push(put(db, 'sales', sale));
          });

          backup.expenses.forEach(function (expense) {
            importPromises.push(put(db, 'expenses', expense));
          });

          backup.receipts.forEach(function (receipt) {
            if (!receipt.dataBase64) return;
            importPromises.push(put(db, 'receipts', {
              id: receipt.id,
              blob: base64ToBlob(receipt.dataBase64, receipt.mimeType),
              mimeType: receipt.mimeType,
              fileName: receipt.fileName,
              createdAt: receipt.createdAt,
            }));
          });

          return Promise.all(importPromises).then(function () {
            return {
              products: backup.products.length,
              sales: backup.sales.length,
              expenses: backup.expenses.length,
              receipts: backup.receipts.filter(function (r) { return r.dataBase64; }).length,
            };
          });
        });
      });
    },
  };
})();
