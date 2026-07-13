(function () {
  var utils = PSM.utils;
  var ui = PSM.ui;
  var store = PSM.store;

  var form = document.getElementById('expenses-form');
  var vendorInput = document.getElementById('vendor');
  var descriptionInput = document.getElementById('description');
  var amountInput = document.getElementById('amount');
  var expenseDateInput = document.getElementById('expense-date');
  var receiptPhotoInput = document.getElementById('receipt-photo');
  var receiptPreview = document.getElementById('receipt-preview');
  var receiptPreviewImg = document.getElementById('receipt-preview-img');
  var recentExpensesList = document.getElementById('recent-expenses');
  var previewObjectUrl = null;

  function init() {
    ui.initApp('expenses');
    store.initStore().then(function () {
      expenseDateInput.value = utils.toDateInputValue();
      bindEvents();
      return renderRecentExpenses();
    }).catch(function (err) {
      console.error(err);
      ui.showToast('Could not load expenses page.', 'error');
    });
  }

  function bindEvents() {
    receiptPhotoInput.addEventListener('change', onReceiptSelected);
    form.addEventListener('submit', onSubmit);
  }

  function onReceiptSelected() {
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }

    var file = receiptPhotoInput.files[0];
    if (!file) {
      receiptPreview.classList.add('hidden');
      receiptPreviewImg.removeAttribute('src');
      return;
    }

    previewObjectUrl = URL.createObjectURL(file);
    receiptPreviewImg.src = previewObjectUrl;
    receiptPreview.classList.remove('hidden');
  }

  function validateForm() {
    ui.clearFormErrors(form);
    var valid = true;

    if (!vendorInput.value.trim()) {
      ui.setFormError(document.getElementById('vendor-group'), 'Please enter where you shopped.');
      valid = false;
    }

    if (!descriptionInput.value.trim()) {
      ui.setFormError(document.getElementById('description-group'), 'Please describe what you purchased.');
      valid = false;
    }

    var amount = Number(amountInput.value);
    if (!amount || amount <= 0) {
      ui.setFormError(document.getElementById('amount-group'), 'Please enter an amount greater than $0.');
      valid = false;
    }

    if (!expenseDateInput.value) {
      ui.setFormError(document.getElementById('expense-date-group'), 'Please select an expense date.');
      valid = false;
    }

    return valid;
  }

  function onSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;

    var receiptFile = receiptPhotoInput.files[0] || null;

    store.recordExpense({
      vendor: vendorInput.value,
      description: descriptionInput.value,
      amount: Number(amountInput.value),
      expenseDate: expenseDateInput.value,
      receiptFile: receiptFile,
    }).then(function () {
      ui.showToast('Expense saved successfully!');
      resetForm();
      return renderRecentExpenses();
    }).catch(function (err) {
      console.error(err);
      ui.showToast('Could not save expense. Please try again.', 'error');
    });
  }

  function resetForm() {
    form.reset();
    expenseDateInput.value = utils.toDateInputValue();
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
    receiptPreview.classList.add('hidden');
    receiptPreviewImg.removeAttribute('src');
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function renderRecentExpenses() {
    return store.getRecentExpenses(10).then(function (expenses) {
      recentExpensesList.innerHTML = '';

      if (expenses.length === 0) {
        recentExpensesList.innerHTML = '<li class="empty-state"><p>No expenses recorded yet.</p></li>';
        return;
      }

      expenses.forEach(function (expense) {
        var li = document.createElement('li');
        li.className = 'expense-item';

        var thumbHtml = '<div class="expense-thumb-placeholder" aria-hidden="true">🧾</div>';
        li.innerHTML =
          thumbHtml +
          '<div class="expense-details">' +
            '<div class="vendor">' + escapeHtml(expense.vendor) + '</div>' +
            '<div class="desc">' + escapeHtml(expense.description) + '</div>' +
            '<div class="meta">' + utils.formatDate(expense.expenseDate) + '</div>' +
          '</div>' +
          '<div class="expense-amount">' + utils.formatCurrency(expense.amount) + '</div>';

        recentExpensesList.appendChild(li);

        if (expense.receiptBlobId) {
          store.getReceiptBlob(expense.receiptBlobId).then(function (blob) {
            if (!blob) return;
            var url = URL.createObjectURL(blob);
            var img = document.createElement('img');
            img.className = 'expense-thumb';
            img.src = url;
            img.alt = 'Receipt from ' + expense.vendor;
            li.replaceChild(img, li.querySelector('.expense-thumb-placeholder'));
          });
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
