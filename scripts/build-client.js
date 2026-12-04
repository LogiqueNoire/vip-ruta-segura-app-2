const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'src', 'app');
const files = [
  'core/runtime.js',
  'components/ui.js',
  'views/landing.js',
  'views/auth.js',
  'views/verification.js',
  'views/passenger.js',
  'views/driver.js',
  'views/admin.js',
  'core/rendering.js',
  'actions/navigation.js',
  'components/text-editor.js',
  'core/events.js',
];

const output = files.map(file => fs.readFileSync(path.join(source, file), 'utf8')).join('');
fs.writeFileSync(path.join(root, 'public', 'app.js'), output);
console.log('Cliente generado: public/app.js');
