const translate = require('translate-google');
translate({
  XY1_1: {
    NAME: 'Poison Powder',
    TEXT: 'Your opponent is poisoned'
  }
}, {to: 'es'}).then(console.log).catch(console.error);
