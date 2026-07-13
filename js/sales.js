(function () {
  var utils = PSM.utils;
  var ui = PSM.ui;
  var store = PSM.store;
  var CUSTOM_VALUE = '__custom__';

  var productSelect = document.getElementById('product-select');
  var customNameGroup = document.getElementById('custom-name-group');
  var saveMenuGroup = document.getElementById('save-menu-group');
  var customNameInput = document.getElementById('custom-name');
  var saveToMenuCheckbox = document.getElementById('save-to-menu');
  var quantityInput = document.getElementById('quantity');
  var unitPriceInput = document.getElementById('unit-price');
  var tipInput = document.getElementById('tip-amount');
  var lineTotalEl = document.getElementById('line-total');
  var saleDateInput = document.getElementById('sale-date');
  var form = document.getElementById('sales-form');
  var products = [];

  function init() {
    ui.initApp('sales');
    store.initStore().then(function () {
      saleDateInput.value = utils.toDateInputValue();
      return loadProducts();
    }).then(function () {
      bindEvents();
      updateLineTotal();
    }).catch(function (err) {
      console.error(err);
      ui.showToast('Could not load sales page.', 'error');
    });
  }

  function loadProducts() {
    return store.getProducts().then(function (list) {
      products = list;
      productSelect.innerHTML = '';

      products.forEach(function (product) {
        var option = document.createElement('option');
        option.value = product.id;
        option.textContent = product.name;
        if (product.defaultPrice != null) option.dataset.defaultPrice = product.defaultPrice;
        productSelect.appendChild(option);
      });

      var customOption = document.createElement('option');
      customOption.value = CUSTOM_VALUE;
      customOption.textContent = 'Custom item…';
      productSelect.appendChild(customOption);

      if (products.length > 0) {
        productSelect.selectedIndex = 0;
        applyDefaultPrice();
      }
    });
  }

  function bindEvents() {
    productSelect.addEventListener('change', onProductChange);
    quantityInput.addEventListener('input', updateLineTotal);
    unitPriceInput.addEventListener('input', updateLineTotal);
    tipInput.addEventListener('input', updateLineTotal);
    form.addEventListener('submit', onSubmit);
  }

  function onProductChange() {
    var isCustom = productSelect.value === CUSTOM_VALUE;
    customNameGroup.classList.toggle('hidden', !isCustom);
    saveMenuGroup.classList.toggle('hidden', !isCustom);

    if (!isCustom) {
      customNameInput.value = '';
      saveToMenuCheckbox.checked = false;
      applyDefaultPrice();
    } else {
      unitPriceInput.value = '';
    }
    updateLineTotal();
  }

  function applyDefaultPrice() {
    var selected = productSelect.selectedOptions[0];
    var defaultPrice = selected && selected.dataset.defaultPrice;
    if (defaultPrice != null && defaultPrice !== '') {
      unitPriceInput.value = defaultPrice;
    }
  }

  function updateLineTotal() {
    var qty = Number(quantityInput.value) || 0;
    var price = Number(unitPriceInput.value) || 0;
    var tip = Number(tipInput.value) || 0;
    lineTotalEl.textContent = utils.formatCurrency(utils.roundMoney(qty * price + tip));
  }

  function validateForm() {
    ui.clearFormErrors(form);
    var valid = true;
    var isCustom = productSelect.value === CUSTOM_VALUE;

    if (!productSelect.value) {
      ui.setFormError(document.getElementById('product-group'), 'Please select a product or choose custom item.');
      valid = false;
    }

    if (isCustom && !customNameInput.value.trim()) {
      ui.setFormError(document.getElementById('custom-name-group'), 'Please enter a name for the custom item.');
      valid = false;
    }

    var qty = Number(quantityInput.value);
    if (!qty || qty < 1) {
      ui.setFormError(document.getElementById('quantity-group'), 'Quantity must be at least 1.');
      valid = false;
    }

    var price = Number(unitPriceInput.value);
    if (!price || price <= 0) {
      ui.setFormError(document.getElementById('price-group'), 'Please enter a price greater than $0.');
      valid = false;
    }

    if (!saleDateInput.value) {
      ui.setFormError(document.getElementById('date-group'), 'Please select a sale date.');
      valid = false;
    }

    var tip = Number(tipInput.value);
    if (tipInput.value !== '' && tip < 0) {
      ui.setFormError(document.getElementById('tip-group'), 'Tip cannot be negative.');
      valid = false;
    }

    return valid;
  }

  function onSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;

    var isCustom = productSelect.value === CUSTOM_VALUE;
    var saleDate = saleDateInput.value;
    var productId = null;
    var customName = null;
    var chain = Promise.resolve();

    if (isCustom) {
      customName = customNameInput.value.trim();
      if (saveToMenuCheckbox.checked) {
        chain = store.addProduct(customName, Number(unitPriceInput.value)).then(function (newProduct) {
          productId = newProduct.id;
          customName = null;
        });
      }
    } else {
      productId = productSelect.value;
    }

    chain.then(function () {
      return store.recordSale({
        productId: productId,
        customName: customName,
        quantity: Number(quantityInput.value),
        unitPrice: Number(unitPriceInput.value),
        tipAmount: Number(tipInput.value) || 0,
        saleDate: saleDate,
      });
    }).then(function () {
      ui.showToast('Sale saved successfully!');
      resetForm();
      return loadProducts();
    }).catch(function (err) {
      console.error(err);
      ui.showToast('Could not save sale. Please try again.', 'error');
    });
  }

  function resetForm() {
    quantityInput.value = '1';
    unitPriceInput.value = '';
    tipInput.value = '0';
    customNameInput.value = '';
    saveToMenuCheckbox.checked = false;
    customNameGroup.classList.add('hidden');
    saveMenuGroup.classList.add('hidden');
    if (products.length > 0) {
      productSelect.selectedIndex = 0;
      applyDefaultPrice();
    }
    updateLineTotal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
