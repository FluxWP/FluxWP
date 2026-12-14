const expo = require('@expo/metro-config/babel-transformer');
const path = require('node:path');
const vendor = path.resolve(__dirname, '../../../plugins/flx-certificates/assets/vendor');

module.exports = {
  ...expo,
  transform(args) {
    if (path.dirname(path.resolve(args.options.projectRoot, args.filename)) === vendor && /^pdf(?:\.worker)?\.min\.js$/.test(path.basename(args.filename))) {
      return expo.transform({ ...args, src: 'module.exports = ' + JSON.stringify(args.src) + ';' });
    }
    return expo.transform(args);
  },
};
