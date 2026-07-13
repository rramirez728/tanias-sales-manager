(function () {
  var utils = PSM.utils;
  var ui = PSM.ui;
  var store = PSM.store;
  var backup = PSM.backup;
  var DEFAULT_PRODUCT_COUNT = 3;

  var statEarned = document.getElementById('stat-earned');
  var statSpent = document.getElementById('stat-spent');
  var statProfit = document.getElementById('stat-profit');
  var profitCard = document.getElementById('profit-card');
  var emptyState = document.getElementById('empty-state');
  var dashboardContent = document.getElementById('dashboard-content');
  var filterFrom = document.getElementById('filter-from');
  var filterTo = document.getElementById('filter-to');
  var toggleOptionsBtn = document.getElementById('toggle-options-btn');
  var dashboardOptions = document.getElementById('dashboard-options');
  var exportBackupBtn = document.getElementById('export-backup-btn');
  var importBackupBtn = document.getElementById('import-backup-btn');
  var importBackupInput = document.getElementById('import-backup-input');
  var importChoiceModal = document.getElementById('import-choice-modal');
  var importMergeBtn = document.getElementById('import-merge-btn');
  var importReplaceBtn = document.getElementById('import-replace-btn');
  var importCancelBtn = document.getElementById('import-cancel-btn');

  var earningsChart = null;
  var popularChart = null;
  var currentGranularity = 'day';
  var pendingBackup = null;
  var lastChartStats = null;
  var resizeTimer = null;

  var chartColors = {
    earned: '#d4bc9a',
    spent: '#a65d5d',
    earnedBg: 'rgba(212, 188, 154, 0.85)',
    spentBg: 'rgba(166, 93, 93, 0.75)',
    popular: '#b8956f',
    popularBg: 'rgba(184, 149, 111, 0.8)',
  };

  function init() {
    ui.initApp('dashboard');
    store.initStore().then(function () {
      applyPreset('month');
      bindEvents();
      return refreshDashboard();
    }).catch(function (err) {
      console.error(err);
      ui.showToast('Could not load dashboard data.', 'error');
    });
  }

  function bindEvents() {
    document.querySelectorAll('.preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.preset-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        applyPreset(btn.dataset.preset);
        refreshDashboard();
      });
    });

    document.querySelectorAll('.granularity-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentGranularity = btn.dataset.granularity;
        document.querySelectorAll('.granularity-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        refreshDashboard();
      });
    });

    filterFrom.addEventListener('change', onCustomRangeChange);
    filterTo.addEventListener('change', onCustomRangeChange);

    toggleOptionsBtn.addEventListener('click', toggleDashboardOptions);

    exportBackupBtn.addEventListener('click', onExportBackup);
    importBackupBtn.addEventListener('click', function () { importBackupInput.click(); });
    importBackupInput.addEventListener('change', onImportFileSelected);
    importMergeBtn.addEventListener('click', function () { runImport('merge'); });
    importReplaceBtn.addEventListener('click', onImportReplace);
    importCancelBtn.addEventListener('click', closeImportModal);
    importChoiceModal.addEventListener('click', function (event) {
      if (event.target === importChoiceModal) closeImportModal();
    });

    window.addEventListener('resize', onWindowResize);
    window.addEventListener('orientationchange', onWindowResize);
  }

  function isMobileView() {
    return window.innerWidth < 600;
  }

  function onWindowResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!lastChartStats) return;
      renderCharts(lastChartStats);
    }, 200);
  }

  function scheduleChartRender(stats) {
    lastChartStats = stats;

    function attemptRender(tryCount) {
      var canvas = document.getElementById('earnings-chart');
      var parent = canvas && canvas.parentElement;
      if (parent && parent.offsetHeight === 0 && tryCount < 6) {
        setTimeout(function () { attemptRender(tryCount + 1); }, 120);
        return;
      }
      renderCharts(stats);
    }

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        attemptRender(0);
      });
    });
  }

  function applyPreset(preset) {
    var range = utils.getDateRangePreset(preset);
    filterFrom.value = utils.toDateInputValue(range.start);
    filterTo.value = utils.toDateInputValue(range.end);
  }

  function onCustomRangeChange() {
    document.querySelectorAll('.preset-btn').forEach(function (b) { b.classList.remove('active'); });
    refreshDashboard();
  }

  function toggleDashboardOptions() {
    var isOpen = !dashboardOptions.classList.contains('hidden');
    dashboardOptions.classList.toggle('hidden', isOpen);
    toggleOptionsBtn.setAttribute('aria-expanded', String(!isOpen));
    toggleOptionsBtn.textContent = isOpen ? 'More options' : 'Hide options';
  }

  function getSelectedRange() {
    var start = utils.startOfDay(utils.parseDate(filterFrom.value) || new Date());
    var end = utils.endOfDay(utils.parseDate(filterTo.value) || new Date());
    if (start > end) return { start: end, end: start };
    return { start: start, end: end };
  }

  function refreshDashboard() {
    var range = getSelectedRange();
    return store.getDashboardStats(range.start, range.end, currentGranularity).then(function (stats) {
      statEarned.textContent = utils.formatCurrency(stats.totalEarned);
      statSpent.textContent = utils.formatCurrency(stats.totalSpent);
      statProfit.textContent = utils.formatCurrency(stats.netProfit);
      profitCard.classList.toggle('negative', stats.netProfit < 0);

      var hasData = stats.salesCount > 0 || stats.expensesCount > 0;
      emptyState.classList.toggle('hidden', hasData);
      dashboardContent.classList.toggle('hidden', !hasData);

      if (hasData) {
        scheduleChartRender(stats);
      } else {
        lastChartStats = null;
        destroyCharts();
      }
    });
  }

  function renderCharts(stats) {
    renderEarningsChart(stats.chartData);
    renderPopularChart(stats.popularItems);
  }

  function getMobileChartOptions() {
    return {
      legendFontSize: isMobileView() ? 10 : 11,
      tickFontSize: isMobileView() ? 9 : 10,
      maxTicksLimit: isMobileView() ? 6 : 12,
      labelRotation: isMobileView() ? 40 : 0,
    };
  }

  function setPopularChartHeight(itemCount) {
    var container = document.getElementById('popular-chart-container');
    if (!container) return;
    var mobile = isMobileView();
    var perItem = mobile ? 42 : 34;
    var height = Math.max(mobile ? 240 : 220, itemCount * perItem + (mobile ? 72 : 56));
    container.style.height = height + 'px';
    container.style.minHeight = height + 'px';
    container.classList.add('chart-container--popular');
  }

  function resizeActiveCharts() {
    if (earningsChart) earningsChart.resize();
    if (popularChart) popularChart.resize();
  }

  function onExportBackup() {
    store.exportAllData().then(function (data) {
      backup.downloadJson(data, backup.backupFilename());
      ui.showToast('Backup saved successfully!');
    }).catch(function (err) {
      console.error(err);
      ui.showToast('Could not save backup. Please try again.', 'error');
    });
  }

  function onImportFileSelected() {
    var file = importBackupInput.files && importBackupInput.files[0];
    importBackupInput.value = '';
    if (!file) return;

    backup.readJsonFile(file).then(function (parsed) {
      pendingBackup = parsed;
      return store.getDataCounts();
    }).then(function (counts) {
      var hasExistingData = counts.sales > 0 || counts.expenses > 0 || counts.receipts > 0 || counts.products > DEFAULT_PRODUCT_COUNT;
      if (hasExistingData) {
        openImportModal();
        return;
      }
      return runImport('merge');
    }).catch(function (err) {
      console.error(err);
      pendingBackup = null;
      ui.showToast(err.message || 'Could not restore backup. Please try again.', 'error');
    });
  }

  function openImportModal() {
    importChoiceModal.classList.remove('hidden');
  }

  function closeImportModal() {
    importChoiceModal.classList.add('hidden');
    pendingBackup = null;
  }

  function onImportReplace() {
    var confirmed = window.confirm('This will delete all existing sales, expenses, and receipts on this device and replace them with the backup. Continue?');
    if (!confirmed) return;
    runImport('replace');
  }

  function runImport(mode) {
    if (!pendingBackup) return;

    var data = pendingBackup;
    pendingBackup = null;
    closeImportModal();

    store.importAllData(data, { mode: mode }).then(function (summary) {
      var message = 'Restored ' + summary.sales + ' sales, ' + summary.expenses + ' expenses, and ' + summary.receipts + ' receipts.';
      ui.showToast(message);
      return refreshDashboard();
    }).catch(function (err) {
      console.error(err);
      ui.showToast(err.message || 'Could not restore backup. Please try again.', 'error');
    });
  }

  function destroyCharts() {
    if (earningsChart) { earningsChart.destroy(); earningsChart = null; }
    if (popularChart) { popularChart.destroy(); popularChart = null; }
  }

  function renderEarningsChart(chartData) {
    var canvas = document.getElementById('earnings-chart');
    var labels = chartData.map(function (d) { return utils.formatChartLabel(d.label, currentGranularity); });
    var earned = chartData.map(function (d) { return d.earned; });
    var spent = chartData.map(function (d) { return d.spent; });
    var mobileOpts = getMobileChartOptions();

    if (earningsChart) earningsChart.destroy();

    earningsChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          { label: 'Earned', data: earned, backgroundColor: chartColors.earnedBg, borderColor: chartColors.earned, borderWidth: 1 },
          { label: 'Spent', data: spent, backgroundColor: chartColors.spentBg, borderColor: chartColors.spent, borderWidth: 1 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 4, right: 8, bottom: 4, left: 4 },
        },
        plugins: {
          legend: {
            position: 'top',
            labels: {
              color: '#5c4a42',
              font: { family: 'Montserrat', size: mobileOpts.legendFontSize },
              boxWidth: 12,
              padding: isMobileView() ? 12 : 16,
            },
          },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ctx.dataset.label + ': ' + utils.formatCurrency(ctx.raw); },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: '#6e5c54',
              font: { family: 'Montserrat', size: mobileOpts.tickFontSize },
              maxRotation: mobileOpts.labelRotation,
              minRotation: mobileOpts.labelRotation,
              autoSkip: true,
              maxTicksLimit: mobileOpts.maxTicksLimit,
            },
            grid: { color: 'rgba(92, 74, 66, 0.12)' },
          },
          y: {
            beginAtZero: true,
            ticks: {
              color: '#6e5c54',
              font: { family: 'Montserrat', size: mobileOpts.tickFontSize },
              maxTicksLimit: isMobileView() ? 5 : 8,
              callback: function (value) {
                if (isMobileView() && value >= 1000) {
                  return '$' + (value / 1000).toFixed(value >= 10000 ? 0 : 1) + 'k';
                }
                return utils.formatCurrency(value);
              },
            },
            grid: { color: 'rgba(92, 74, 66, 0.12)' },
          },
        },
      },
    });

    resizeActiveCharts();
  }

  function renderPopularChart(popularItems) {
    var canvas = document.getElementById('popular-chart');
    var mobileOpts = getMobileChartOptions();
    if (popularChart) popularChart.destroy();

    if (popularItems.length === 0) {
      setPopularChartHeight(1);
      popularChart = new Chart(canvas, {
        type: 'bar',
        data: { labels: ['No sales yet'], datasets: [{ data: [0] }] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
        },
      });
      resizeActiveCharts();
      return;
    }

    setPopularChartHeight(popularItems.length);

    popularChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: popularItems.map(function (i) { return i.name; }),
        datasets: [{
          label: 'Quantity sold',
          data: popularItems.map(function (i) { return i.quantity; }),
          backgroundColor: chartColors.popularBg,
          borderColor: chartColors.popular,
          borderWidth: 1,
        }],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 4, right: 8, bottom: 4, left: 4 },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              afterLabel: function (ctx) {
                return 'Revenue: ' + utils.formatCurrency(popularItems[ctx.dataIndex].revenue);
              },
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              color: '#6e5c54',
              font: { family: 'Montserrat', size: mobileOpts.tickFontSize },
            },
            grid: { color: 'rgba(92, 74, 66, 0.12)' },
          },
          y: {
            ticks: {
              color: '#5c4a42',
              font: { family: 'Montserrat', size: mobileOpts.tickFontSize },
              autoSkip: false,
            },
            grid: { display: false },
          },
        },
      },
    });

    resizeActiveCharts();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
