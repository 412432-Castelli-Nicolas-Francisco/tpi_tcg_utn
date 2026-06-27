const translate = require('translate-google');
translate(['Hello world', 'Goodbye'], {to: 'es'}).then(res => {
    console.log(res);
}).catch(console.error);
