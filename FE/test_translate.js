const translate = require('translate-google');

const text = {
    a: 'Hello world',
    b: 'I am a translated text'
};

translate(text, {to: 'es'}).then(res => {
    console.log(res);
}).catch(err => {
    console.error(err);
});
