const fs = require('fs');
const es = JSON.parse(fs.readFileSync('FE/public/i18n/es.json', 'utf8'));
delete es.CARD_TEXT;
fs.writeFileSync('FE/public/i18n/es.json', JSON.stringify(es, null, 2));
