var PSM = PSM || {};

PSM.utils = {
  generateId: function () {
    return crypto.randomUUID();
  },

  formatCurrency: function (amount) {
    var num = Number(amount) || 0;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(num);
  },

  formatDate: function (dateStr) {
    var date = PSM.utils.parseDate(dateStr);
    if (!date) return '';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  },

  formatDateShort: function (dateStr) {
    var date = PSM.utils.parseDate(dateStr);
    if (!date) return '';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(date);
  },

  parseDate: function (dateStr) {
    if (!dateStr) return null;
    var parts = dateStr.split('-');
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    var d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  },

  toDateInputValue: function (date) {
    date = date || new Date();
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  },

  startOfDay: function (date) {
    var d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  },

  endOfDay: function (date) {
    var d = new Date(date);
    d.setHours(23, 59, 59, 999);
    return d;
  },

  getDateRangePreset: function (preset) {
    var today = PSM.utils.startOfDay(new Date());
    var start;
    var end;

    switch (preset) {
      case 'today':
        return { start: today, end: PSM.utils.endOfDay(today) };
      case 'week':
        start = new Date(today);
        start.setDate(start.getDate() - start.getDay());
        end = PSM.utils.endOfDay(new Date(start));
        end.setDate(start.getDate() + 6);
        return { start: start, end: end };
      case 'month':
        start = new Date(today.getFullYear(), today.getMonth(), 1);
        end = PSM.utils.endOfDay(new Date(today.getFullYear(), today.getMonth() + 1, 0));
        return { start: start, end: end };
      case 'year':
        start = new Date(today.getFullYear(), 0, 1);
        end = PSM.utils.endOfDay(new Date(today.getFullYear(), 11, 31));
        return { start: start, end: end };
      default:
        return { start: today, end: PSM.utils.endOfDay(today) };
    }
  },

  dateToKey: function (date, granularity) {
    granularity = granularity || 'day';
    var d = date instanceof Date ? date : PSM.utils.parseDate(date);
    if (!d) return '';
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    if (granularity === 'month') return y + '-' + m;
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  },

  formatChartLabel: function (key, granularity) {
    granularity = granularity || 'day';
    if (granularity === 'month') {
      var parts = key.split('-');
      var date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
      return new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(date);
    }
    var parsed = PSM.utils.parseDate(key);
    return parsed ? PSM.utils.formatDateShort(key) : key;
  },

  isInRange: function (dateStr, start, end) {
    var date = PSM.utils.parseDate(dateStr);
    if (!date) return false;
    return date >= start && date <= end;
  },

  roundMoney: function (value) {
    return Math.round((Number(value) || 0) * 100) / 100;
  },
};
