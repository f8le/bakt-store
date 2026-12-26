/**
 * إعداد نموذج ميسر. أبل باي يظهر فقط حين يكون APPLE_PAY_ENABLED=on في متغيرات Cloudflare،
 * ويُفعَّل بعد توثيق الدومين في لوحة ميسر، وإلا ظهر للعميل زر لا يعمل.
 */
export const applePayEnabled = (v: string | undefined) => v?.trim().toLowerCase() === 'on';

export const formMethods = (applePay: boolean, label: string) => (applePay
  ? { methods: ['applepay', 'creditcard'], apple_pay: { country: 'SA', label, validate_merchant_url: 'https://api.moyasar.com/v1/applepay/initiate' } }
  : { methods: ['creditcard'] });
