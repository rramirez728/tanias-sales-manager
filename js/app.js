var PSM = PSM || {};

PSM.ui = {
  initApp: function (activePage) {
    PSM.ui.highlightNav(activePage);
    PSM.ui.ensureToastContainer();
  },

  highlightNav: function (activePage) {
    document.querySelectorAll('.nav-links a').forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var page = href.replace('.html', '').replace('index', 'dashboard') || 'dashboard';
      link.classList.toggle('active', page === activePage);
    });
  },

  ensureToastContainer: function () {
    if (!document.querySelector('.toast-container')) {
      var container = document.createElement('div');
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
  },

  showToast: function (message, type, duration) {
    type = type || 'success';
    duration = duration || 3000;
    PSM.ui.ensureToastContainer();
    var container = document.querySelector('.toast-container');
    var toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.2s';
      setTimeout(function () { toast.remove(); }, 200);
    }, duration);
  },

  setFormError: function (groupEl, message) {
    if (!groupEl) return;
    groupEl.classList.add('has-error');
    var errorEl = groupEl.querySelector('.error-msg');
    if (errorEl) errorEl.textContent = message;
  },

  clearFormErrors: function (form) {
    form.querySelectorAll('.form-group.has-error').forEach(function (g) {
      g.classList.remove('has-error');
      var errorEl = g.querySelector('.error-msg');
      if (errorEl) errorEl.textContent = '';
    });
  },
};
