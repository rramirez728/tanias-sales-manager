var PSM = PSM || {};

PSM.backup = {
  downloadJson: function (data, filename) {
    var json = JSON.stringify(data, null, 2);
    var blob = new Blob([json], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  readJsonFile: function (file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('No file selected.'));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          resolve(JSON.parse(reader.result));
        } catch (err) {
          reject(new Error('Could not read backup file. Make sure it is a valid JSON backup.'));
        }
      };
      reader.onerror = function () {
        reject(new Error('Could not read the selected file.'));
      };
      reader.readAsText(file);
    });
  },

  backupFilename: function () {
    var date = PSM.utils.toDateInputValue();
    return 'tanias-pastry-backup-' + date + '.json';
  },
};
