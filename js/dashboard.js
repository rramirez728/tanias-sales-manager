(function () {
  var utils = PSM.utils;
  var ui = PSM.ui;
  var store = PSM.store;

  var statEarned = document.getElementById('stat-earned');
  var statSpent = document.getElementById('stat-spent');
  var statProfit = document.getElementById('stat-profit');
  var profitCard = document.getElementById('profit-card');
  var emptyState = document.getElementById('empty-state');
  var dashboardContent = document.getElementById('dashboard-content');
  var filterFrom = document.getElementById('filter-from');
  var filterTo = document.getElementById('filter-to');

  var earningsChart = null;
  var popularChart = null;
  var currentGranularity = 'day';

  var chartColors = {
    earned: '#4a7c59',
    spent: '#b54a4a',
    earnedBg: 'rgba(74, 124, 89, 0.7)',
    spentBg: 'rgba(181, 74, 74, 0.7)',
    popular: '#c97b84',
    popularBg: 'rgba(201, 123, 132, 0.75)',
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
        renderEarningsChart(stats.chartData);
        renderPopularChart(stats.popularItems);
      } else {
        destroyCharts();
      }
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
        plugins: {
          legend: { position: 'top' },
          tooltip: {
            callbacks: {
              label: function (ctx) { return ctx.dataset.label + ': ' + utils.formatCurrency(ctx.raw); },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { callback: function (value) { return utils.formatCurrency(value); } },
          },
        },
      },
    });
  }

  function renderPopularChart(popularItems) {
    var canvas = document.getElementById('popular-chart');
    if (popularChart) popularChart.destroy();

    if (popularItems.length === 0) {
      popularChart = new Chart(canvas, {
        type: 'bar',
        data: { labels: ['No sales yet'], datasets: [{ data: [0] }] },
        options: { responsive: true, maintainAspectRatio: false },
      });
      return;
    }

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
        scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } },
      },
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
