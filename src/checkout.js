import http from 'k6/http';
import { check, sleep } from 'k6';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';

const BASE_URL = 'https://demowebshop.tricentis.com';

export let options = {
  stages: [
    { duration: '1m', target: 5 },
    // Volumetria 1: 1.000 pedidos em 1 hora → ~16,67 pedidos/minuto
    // { duration: '1h', target: 1000 },

    // Volumetria 2: 5.000 pedidos em 2 horas → ~41,67 pedidos/minuto
    // { duration: '2h', target: 5000 },

    // Volumetria 3: 100.000 pedidos em 4 horas → ~416,67 pedidos/minuto
    // { duration: '4h', target: 100000 },
  ],
  discardResponseBodies: false,
};

const isUserLoggedIn = (htmlBody) => {
  return htmlBody.includes('k6@maildrop.cc') || htmlBody.includes('Log out');
};

const extractProductIdFromProductPage = (htmlBody) => {
  const match = htmlBody.match(/\/addproducttocart\/details\/(\d+)\/1/);
  if (match) return match[1];
  const hiddenMatch = htmlBody.match(/name="addtocart_(\d+)\.EnteredQuantity"/);
  return hiddenMatch ? hiddenMatch[1] : null;
};

const extractOrderIdFromCompletedPage = (htmlBody) => {
  const match = htmlBody.match(/Order number:\s*(\d+)/i);
  return match ? match[1] : null;
};

export default () => {
  const userId = __VU;

  const loginData = {
    Email: 'k6@maildrop.cc',
    Password: 'qwerty123',
    RememberMe: 'false',
  };

  const loginRes = http.post(`${BASE_URL}/login`, loginData, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: `${BASE_URL}/login`,
    },
    redirects: 0,
  });

  check(loginRes, {
    'Login status 302': (r) => r.status === 302,
    'Location header is /': (r) => r.headers['Location'] === '/',
    'No error message': (r) => !r.body.includes('Login was unsuccessful'),
  });

  const productUrl = `${BASE_URL}/141-inch-laptop`;
  const productPageRes = http.get(productUrl);

  const productId = extractProductIdFromProductPage(productPageRes.body);
  if (!productId) {
    return;
  }

  const addToCartUrl = `${BASE_URL}/addproducttocart/details/${productId}/1`;
  const addToCartPayload = {
    [`addtocart_${productId}.EnteredQuantity`]: '1',
  };
  const addCartRes = http.post(addToCartUrl, addToCartPayload, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: productUrl,
      'User-Agent': 'k6-validation-v21',
    },
    redirects: 0,
  });

  check(addCartRes, {
    'Add to cart status 200': (r) => r.status === 200,
    'Add to cart success': (r) => {
      try {
        const json = JSON.parse(r.body);
        return json.success === true && json.message.includes('shopping cart');
      } catch (e) {
        return false;
      }
    },
  });

  const cartRes = http.get(`${BASE_URL}/cart`);
  check(cartRes, {
    'Cart page loaded': (r) => r.status === 200,
    'User still logged in': (r) => isUserLoggedIn(r.body),
    'Product in cart': (r) => r.body.includes('14.1-inch Laptop'),
  });

  const checkoutPayload = {
    [`itemquantity${productId}`]: '1',
    discountcouponcode: '',
    giftcardcouponcode: '',
    CountryId: '1',
    StateProvinceId: '40',
    ZipPostalCode: '10010',
    termsofservice: 'on',
    checkout: 'checkout',
  };

  const cartPostRes = http.post(`${BASE_URL}/cart`, checkoutPayload, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: `${BASE_URL}/cart`,
      'User-Agent': 'k6-validation-v21',
    },
    redirects: 0,
  });

  check(cartPostRes, {
    'Cart POST redirect 302': (r) => r.status === 302,
    'Redirect to /checkout': (r) => r.headers['Location'] === '/checkout',
  });

  const checkoutRes = http.get(`${BASE_URL}/checkout`, {
    headers: {
      Referer: `${BASE_URL}/cart`,
      'User-Agent': 'k6-validation-v21',
    },
    redirects: 0,
  });

  check(checkoutRes, {
    'Checkout redirect 302': (r) => r.status === 302,
    'Redirect to onepagecheckout': (r) =>
      r.headers['Location'] === '/onepagecheckout',
  });

  const onePageCheckoutRes = http.get(`${BASE_URL}/onepagecheckout`, {
    headers: {
      Referer: `${BASE_URL}/checkout`,
      'User-Agent': 'k6-validation-v21',
    },
    redirects: 0,
  });

  check(onePageCheckoutRes, {
    'OnePageCheckout loaded': (r) => r.status === 200,
  });

  const saveBillingPayload = {
    billing_address_id: '4481539',
    'BillingNewAddress.Id': '0',
    'BillingNewAddress.FirstName': 'k6',
    'BillingNewAddress.LastName': 'acc',
    'BillingNewAddress.Email': loginData.Email,
    'BillingNewAddress.Company': '',
    'BillingNewAddress.CountryId': '0',
    'BillingNewAddress.StateProvinceId': '0',
    'BillingNewAddress.City': '',
    'BillingNewAddress.Address1': '',
    'BillingNewAddress.Address2': '',
    'BillingNewAddress.ZipPostalCode': '',
    'BillingNewAddress.PhoneNumber': '',
    'BillingNewAddress.FaxNumber': '',
  };

  const saveBillingRes = http.post(
    `${BASE_URL}/checkout/OpcSaveBilling/`,
    saveBillingPayload,
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: `${BASE_URL}/onepagecheckout`,
        'User-Agent': 'k6-validation-v21',
      },
      redirects: 0,
    }
  );

  check(saveBillingRes, {
    'Save billing status 200': (r) => r.status === 200,
    'Save billing success': (r) => {
      try {
        const json = JSON.parse(r.body);
        return (
          json.update_section.name === 'shipping' &&
          json.goto_section === 'shipping'
        );
      } catch (e) {
        return false;
      }
    },
  });

  const saveShippingPayload = {
    shipping_address_id: '4481539',
    'ShippingNewAddress.Id': '0',
    'ShippingNewAddress.FirstName': 'k6',
    'ShippingNewAddress.LastName': 'acc',
    'ShippingNewAddress.Email': loginData.Email,
    'ShippingNewAddress.Company': '',
    'ShippingNewAddress.CountryId': '0',
    'ShippingNewAddress.StateProvinceId': '0',
    'ShippingNewAddress.City': '',
    'ShippingNewAddress.Address1': '',
    'ShippingNewAddress.Address2': '',
    'ShippingNewAddress.ZipPostalCode': '',
    'ShippingNewAddress.PhoneNumber': '',
    'ShippingNewAddress.FaxNumber': '',
    PickUpInStore: 'false',
  };

  const saveShippingRes = http.post(
    `${BASE_URL}/checkout/OpcSaveShipping/`,
    saveShippingPayload,
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: `${BASE_URL}/onepagecheckout`,
        'User-Agent': 'k6-validation-v21',
      },
      redirects: 0,
    }
  );

  check(saveShippingRes, {
    'Save shipping status 200': (r) => r.status === 200,
    'Save shipping success': (r) => {
      try {
        const json = JSON.parse(r.body);
        return (
          json.update_section.name === 'shipping-method' &&
          json.goto_section === 'shipping_method'
        );
      } catch (e) {
        return false;
      }
    },
  });

  const shippingMethodPayload = {
    shippingoption: 'Ground___Shipping.FixedRate',
  };
  const saveShippingMethodRes = http.post(
    `${BASE_URL}/checkout/OpcSaveShippingMethod/`,
    shippingMethodPayload,
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: `${BASE_URL}/onepagecheckout`,
        'User-Agent': 'k6-validation-v21',
      },
      redirects: 0,
    }
  );

  check(saveShippingMethodRes, {
    'Save shipping method status 200': (r) => r.status === 200,
    'Save shipping method success': (r) => {
      try {
        const json = JSON.parse(r.body);
        return (
          json.update_section.name === 'payment-method' &&
          json.goto_section === 'payment_method'
        );
      } catch (e) {
        return false;
      }
    },
  });

  const paymentMethodPayload = {
    paymentmethod: 'Payments.CashOnDelivery',
  };
  const savePaymentMethodRes = http.post(
    `${BASE_URL}/checkout/OpcSavePaymentMethod/`,
    paymentMethodPayload,
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: `${BASE_URL}/onepagecheckout`,
        'User-Agent': 'k6-validation-v21',
      },
      redirects: 0,
    }
  );

  check(savePaymentMethodRes, {
    'Save payment method status 200': (r) => r.status === 200,
    'Save payment method success': (r) => {
      try {
        const json = JSON.parse(r.body);
        return (
          json.update_section.name === 'payment-info' &&
          json.goto_section === 'payment_info'
        );
      } catch (e) {
        return false;
      }
    },
  });

  const savePaymentInfoRes = http.post(
    `${BASE_URL}/checkout/OpcSavePaymentInfo/`,
    '',
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: `${BASE_URL}/onepagecheckout`,
        'User-Agent': 'k6-validation-v21',
      },
      redirects: 0,
    }
  );

  check(savePaymentInfoRes, {
    'Save payment info status 200': (r) => r.status === 200,
    'Save payment info success': (r) => {
      try {
        const json = JSON.parse(r.body);
        return (
          json.update_section.name === 'confirm-order' &&
          json.goto_section === 'confirm_order'
        );
      } catch (e) {
        return false;
      }
    },
  });

  const confirmOrderRes = http.post(
    `${BASE_URL}/checkout/OpcConfirmOrder/`,
    '',
    {
      headers: {
        Referer: `${BASE_URL}/onepagecheckout`,
        'User-Agent': 'k6-validation-v21',
      },
      redirects: 0,
    }
  );

  check(confirmOrderRes, {
    'Confirm order status 200': (r) => r.status === 200,
  });

  const completedRes = http.get(`${BASE_URL}/checkout/completed/`);

  check(completedRes, {
    'Checkout completed page loaded': (r) => r.status === 200,
    'Thank you message present': (r) =>
      r.body.includes('Your order has been successfully processed!'),
  });

  const orderId = extractOrderIdFromCompletedPage(completedRes.body);
  if (!orderId) {
    return;
  }

  saveToCSV({
    userId: userId,
    orderId: orderId,
    status: 'SUCCESS',
    responseTimeMs: completedRes.timings.duration,
  });

  const orderDetailsRes = http.get(`${BASE_URL}/orderdetails/${orderId}`);
  check(orderDetailsRes, {
    'Order details loaded': (r) => r.status === 200,
    'Order ID matches': (r) => r.body.includes(`Order #${orderId}`),
    'Product name present': (r) => r.body.includes('14.1-inch Laptop'),
  });

  sleep(2);
};

export const saveToCSV = (data) => {
  const csvLine = `${new Date().toISOString()},${data.userId},${data.orderId},${
    data.status
  },${data.responseTimeMs}\n`;
  console.log(csvLine);
};

export function handleSummary(data) {
  return {
    '/home/k6/results/report.html': htmlReport(data),
  };
}
