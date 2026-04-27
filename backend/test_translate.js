const { translate } = require('@vitalets/google-translate-api');

async function test() {
  try {
    console.log('Testing translation...');
    const res = await translate('Hello world', { to: 'hi' });
    console.log('Success:', res.text);
  } catch (err) {
    console.error('Error:', err);
  }
}

test();
